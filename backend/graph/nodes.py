import asyncio
import logging
import re
from collections import defaultdict
from difflib import SequenceMatcher
from typing import Any, Dict, List, Set, Tuple

from core.llm import call_llm, call_llm_json
from graph.state import (
    CompressedState,
    DebateTurn,
    EvidenceSpan,
    FieldGap,
    GraphEdge,
    GraphNode,
    PaperRecord,
    ResearchState,
)
from services.arxiv_client import search_arxiv
from services.openalex_client import search_openalex
from services.semantic_scholar_client import search_semantic_scholar
from services.citation_verifier import verify_citations_batch

logger = logging.getLogger("scholargraph.nodes")


def _slugify(text: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return slug[:42] or "item"


def _compute_pass1_score(paper: Dict[str, Any], query: str) -> float:
    """
    Strict initial relevance & scholarly signal scoring (0-100).
    Uploaded PDFs are always shortlisted for reading, but their score reflects
    actual observable empirical, citation, and reproducibility signals.
    """
    q_tokens = set(re.findall(r"[a-z0-9]{3,}", query.lower()))
    abstract = paper.get("abstract", "")
    text = f"{paper.get('title', '')} {abstract}".lower()
    t_tokens = set(re.findall(r"[a-z0-9]{3,}", text))

    overlap = len(q_tokens & t_tokens) / max(len(q_tokens), 1)
    if paper.get("source") == "uploaded_pdf":
        overlap = max(overlap, 0.72)

    year = paper.get("year") or 2023
    recency = max(0.0, min(1.0, (year - 2019) / 7.0))

    cit = paper.get("citations") or 0
    if cit >= 200:
        cit_score = 1.0
    elif cit >= 40:
        cit_score = 0.72
    elif cit >= 5:
        cit_score = 0.48
    else:
        cit_score = 0.20

    code_bonus = 0.14 if paper.get("has_code") else 0.0
    has_numbers = bool(re.search(r"\b\d+(?:\.\d+)?%", abstract))
    empirical_bonus = 0.10 if has_numbers else 0.0

    score = (0.36 * overlap) + (0.16 * recency) + (0.24 * cit_score) + code_bonus + empirical_bonus
    return round(min(88.0, max(28.0, score * 100.0)), 1)


def _deduplicate_papers(papers: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    seen_titles: List[str] = []
    unique: List[Dict[str, Any]] = []
    for p in papers:
        t = (p.get("title") or "").lower().strip()
        if not t:
            continue
        is_dup = any(SequenceMatcher(None, t, prev).ratio() > 0.88 for prev in seen_titles)
        if not is_dup:
            seen_titles.append(t)
            unique.append(p)
    return unique


async def retrieve_and_score_node(state: ResearchState) -> Dict[str, Any]:
    """
    Node 1: Prioritizes uploaded PDFs, derives comparative query from uploaded paper titles if needed,
    searches arXiv & OpenAlex concurrently, and shortlists focused high-signal corpus.
    """
    uploaded = list(state.get("uploaded_papers") or [])
    existing_papers = list(state.get("papers") or [])

    raw_query = (state.get("refine_query") or state.get("query") or "").strip()
    if (not raw_query or raw_query.lower().startswith("analyze uploaded")) and uploaded:
        # Derive targeted comparative search from the primary uploaded PDF's title
        title_words = re.findall(r"[A-Za-z0-9\-]{3,}", uploaded[0].get("title", ""))
        search_query = " ".join(title_words[:8]) or "artificial intelligence research"
    else:
        search_query = raw_query or "agentic AI reasoning"

    arxiv_res, openalex_res, s2_res = await asyncio.gather(
        search_arxiv(search_query, max_results=5),
        search_openalex(search_query, max_results=5),
        search_semantic_scholar(search_query, limit=4),
    )

    combined = existing_papers + uploaded + arxiv_res + openalex_res + s2_res
    deduped = _deduplicate_papers(combined)

    for p in deduped:
        if "pass1_score" not in p:
            p["pass1_score"] = _compute_pass1_score(p, search_query)
        if "pass2_score" not in p:
            p["pass2_score"] = round(min(85.0, p["pass1_score"] * 0.90), 1)

    deduped.sort(key=lambda x: (1 if x.get("source") == "uploaded_pdf" else 0, x.get("pass1_score", 0.0)), reverse=True)

    # Keep all uploaded PDFs + top comparative papers (total <= 5 shortlisted for crisp graph readability)
    shortlist_count = 0
    for p in deduped:
        if p.get("source") == "uploaded_pdf":
            p["shortlisted"] = True
            shortlist_count += 1
        elif shortlist_count < 5:
            p["shortlisted"] = True
            shortlist_count += 1
        else:
            p["shortlisted"] = False

    return {
        "papers": deduped[:10],
        "status": "retrieved",
    }


def _deep_extract_from_text(paper: PaperRecord) -> Dict[str, Any]:
    """
    Content-grounded academic extractor that reads full PDF sections and page_sentences
    when no external LLM key is configured. Produces real quotes, metrics, methods, and limitations.
    """
    title = paper.get("title", "")
    abstract = paper.get("abstract", "")
    sections: Dict[str, str] = paper.get("sections") or {}
    page_sentences: List[Tuple[int, str, str]] = paper.get("page_sentences") or []
    sub_headings: List[str] = paper.get("subsection_headings") or []

    combined_text = "\n".join(
        [
            title,
            abstract,
            sections.get("introduction", ""),
            sections.get("methodology", ""),
            sections.get("experiments", ""),
            sections.get("results", ""),
            sections.get("limitations", ""),
            sections.get("conclusion", ""),
        ]
    )

    # Fallback sentence segmentation if paper came from arXiv/OpenAlex (abstract only)
    if not page_sentences and abstract:
        for sent in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", abstract):
            s = sent.strip()
            if len(s) >= 30:
                page_sentences.append((1, "abstract", s))

    # 1. Core Problem extraction
    core_problem = ""
    for _, sec, sent in page_sentences:
        low = sent.lower()
        if sec in ("abstract", "introduction", "body") and any(
            kw in low for kw in ("we address", "challenge", "problem", "existing", "suffer from", "fail to", "bottleneck", "we study", "we investigate")
        ):
            core_problem = sent[:220]
            break
    if not core_problem and page_sentences:
        core_problem = page_sentences[0][2][:220]

    # 2. Methods extraction (from subsection headings, acronym definitions, and method phrases)
    methods: List[str] = []
    for h in sub_headings:
        if len(h) >= 4 and h.lower() not in ("introduction", "overview", "notation", "setup"):
            methods.append(h)

    # Look for "we propose/introduce X" or "Acronym (Full Name)"
    for m in re.finditer(
        r"(?:we\s+(?:propose|introduce|present|develop|design)\s+(?:a\s+novel\s+)?)([A-Z][A-Za-z0-9\-]{2,}(?:\s+[A-Z]?[A-Za-z0-9\-]{2,}){0,3})",
        combined_text,
    ):
        cand = m.group(1).strip(" .,;:")
        if 3 <= len(cand) <= 44 and cand.lower() not in ("the", "this", "our", "novel", "new", "method"):
            if cand not in methods:
                methods.append(cand)

    # Defined acronyms e.g. "Retrieval-Augmented Generation (RAG)"
    for m in re.finditer(r"([A-Z][a-z]+(?:[\s\-][A-Z][a-z]+){1,3})\s*\(([A-Z]{2,8})\)", combined_text):
        phrase = f"{m.group(2)} ({m.group(1)})"
        if len(phrase) <= 46 and phrase not in methods:
            methods.append(phrase)

    if not methods:
        short_title = title.split(":")[0].strip()
        methods = [short_title[:40] if short_title else "Proposed Framework"]

    # 3. Architectural Modules
    modules: List[str] = []
    module_patterns = [
        r"([A-Z][A-Za-z0-9\-]+(?:\s+[A-Z]?[A-Za-z0-9\-]+){0,2}\s+(?:Module|Encoder|Decoder|Retriever|Verifier|Critic|Planner|Router|Buffer|Layer|Head|Network|Agent|Mechanism|Pipeline))",
    ]
    for pat in module_patterns:
        for m in re.finditer(pat, combined_text):
            mod = m.group(1).strip()
            if 6 <= len(mod) <= 40 and mod not in modules:
                modules.append(mod)
    if not modules:
        for kw in ["Attention", "Encoder", "Decoder", "Memory", "Retriever", "Classifier", "Optimizer", "Policy"]:
            if kw.lower() in combined_text.lower():
                modules.append(f"{kw} Component")
    if not modules:
        modules = ["Core Processing Pipeline"]

    # 4. Benchmarks & Real Quantitative Metrics
    benchmarks: List[str] = []
    known_benchmarks = [
        "ImageNet", "CIFAR-10", "CIFAR-100", "COCO", "MMLU", "GSM8K", "MATH",
        "HumanEval", "MBPP", "SWE-bench", "HotpotQA", "Natural Questions", "TriviaQA",
        "SQuAD", "GLUE", "SuperGLUE", "WMT", "ALFWorld", "WebArena", "GAIA",
        "BoolQ", "HellaSwag", "ARC", "TruthfulQA", "GPQA", "FEVER", "MS MARCO",
        "BEIR", "WikiText", "LAMBADA", "MNIST", "KITTI", "nuScenes",
    ]
    for bm in known_benchmarks:
        if re.search(rf"\b{re.escape(bm)}\b", combined_text, re.I):
            benchmarks.append(bm)
    if not benchmarks:
        # Look for capitalized dataset mentions in experiments section
        exp_text = sections.get("experiments", "") + " " + sections.get("results", "")
        for m in re.finditer(r"(?:on|using|evaluate[d]?\s+on)\s+(?:the\s+)?([A-Z][A-Za-z0-9\-]{2,20}(?:\s+dataset|\s+benchmark)?)", exp_text):
            cand = m.group(1).strip()
            if cand not in benchmarks and len(cand) >= 3:
                benchmarks.append(cand)
    if not benchmarks:
        benchmarks = ["Empirical Benchmark Suite"]

    metric_vectors: Dict[str, str] = {}
    results_pool = [
        (pg, sec, s)
        for pg, sec, s in page_sentences
        if sec in ("results", "experiments", "abstract", "body")
    ]
    for pg, _, sent in results_pool:
        num_m = re.search(
            r"((?:accuracy|f1|bleu|rouge|precision|recall|auc|pass@1|em|success\s+rate|latency|speedup|improvement|score)\s*(?:of|=|:|reaches|achieves)?\s*\d+(?:\.\d+)?\s*%?|\d+(?:\.\d+)?%\s*(?:higher|better|accuracy|improvement|reduction|gain))",
            sent,
            re.I,
        )
        if num_m and len(metric_vectors) < 3:
            key = f"Result (p.{pg})"
            metric_vectors[key] = num_m.group(1).strip()

    if not metric_vectors:
        metric_vectors["Pages Analyzed"] = str(paper.get("num_pages") or 1)
        metric_vectors["Year"] = str(paper.get("year") or 2024)

    # 5. Limitations grounded in actual paper text
    limitations: List[str] = []
    evidence_spans: List[EvidenceSpan] = []

    lim_pool = [
        (pg, sec, s)
        for pg, sec, s in page_sentences
        if sec in ("limitations", "conclusion", "results", "abstract", "body")
    ]
    lim_cues = (
        "limitation", "drawback", "however", "bottleneck", "overhead", "struggle",
        "fail", "cost", "latency", "future work", "remain", "challenge", "assume",
        "restrict", "sensitive to", "degrade",
    )
    for pg, sec, sent in lim_pool:
        if any(cue in sent.lower() for cue in lim_cues):
            short_lim = sent[:90].rstrip(" .,;") + ("..." if len(sent) > 90 else "")
            if short_lim not in limitations:
                limitations.append(short_lim)
                evidence_spans.append({"quote": sent, "page": pg, "section": sec})
            if len(limitations) >= 2:
                break

    if not limitations:
        limitations = ["Requires broader cross-domain empirical validation"]

    # Collect top evidence spans (method, result, limitation)
    for pg, sec, sent in page_sentences:
        if len(evidence_spans) >= 4:
            break
        if sec in ("methodology", "results", "abstract") and any(
            k in sent.lower() for k in ("propose", "achieve", "outperform", "show", "demonstrate", "%")
        ):
            if not any(es["quote"] == sent for es in evidence_spans):
                evidence_spans.append({"quote": sent, "page": pg, "section": sec})

    if not evidence_spans and abstract:
        evidence_spans.append({"quote": abstract[:240], "page": 1, "section": "abstract"})

    # Strict multi-criteria scientific rigor scoring & strength/weakness audit
    low_text = combined_text.lower()
    real_benchmarks = [b for b in benchmarks if b != "Empirical Benchmark Suite"]
    concrete_metrics = [
        (k, v) for k, v in metric_vectors.items() if k not in ("Pages Analyzed", "Year")
    ]
    has_stats = any(
        kw in low_text
        for kw in ("p <", "p=", "std", "confidence interval", "variance", "±", "statistically significant")
    )
    has_ablation = "ablation" in low_text
    has_baseline_comp = any(kw in low_text for kw in ("baseline", "outperform", "state-of-the-art", "sota"))

    emp_pts = 5.0
    if len(concrete_metrics) >= 2:
        emp_pts = 18.0 + (6.0 if has_stats else 0.0)
    elif len(concrete_metrics) == 1:
        emp_pts = 12.0 + (4.0 if has_stats else 0.0)

    bm_pts = 21.0 if len(real_benchmarks) >= 2 else (13.0 if len(real_benchmarks) == 1 else 4.0)
    abl_pts = (11.0 if has_ablation else 3.0) + (8.0 if has_baseline_comp else 2.0)
    rep_pts = (9.0 if paper.get("has_code") else 2.0) + (4.0 if (paper.get("doi") or paper.get("arxiv_id")) else 1.0) + (5.0 if len(sections) >= 4 else 2.0)
    crit_pts = 13.0 if (sections.get("limitations") or len(limitations) >= 2) else 5.0

    rigor_score = round(min(92.0, max(28.0, emp_pts + bm_pts + abl_pts + rep_pts + crit_pts)), 1)

    strengths: List[str] = []
    if len(concrete_metrics) >= 1:
        strengths.append(f"Reports concrete quantitative measurements ({', '.join(f'{k}: {v}' for k, v in concrete_metrics[:2])}).")
    if len(real_benchmarks) >= 2:
        strengths.append(f"Evaluated across multiple established benchmarks ({', '.join(real_benchmarks[:3])}).")
    elif len(real_benchmarks) == 1:
        strengths.append(f"Provides grounded evaluation on {real_benchmarks[0]}.")
    if has_ablation:
        strengths.append("Includes ablation analysis isolating architectural component contributions.")
    if paper.get("has_code"):
        strengths.append("Links public code/artifact repository supporting reproducibility.")
    if not strengths:
        strengths.append(f"Addresses a clearly scoped domain problem via {methods[0]}.")

    weaknesses: List[str] = []
    if not real_benchmarks:
        weaknesses.append("Lacks evaluation on standard named external benchmarks.")
    elif len(real_benchmarks) == 1:
        weaknesses.append(f"Evaluated on a single benchmark ({real_benchmarks[0]}), limiting cross-domain generality.")
    if not has_ablation:
        weaknesses.append("No explicit ablation study reported to verify individual module gains.")
    if not has_stats:
        weaknesses.append("Missing statistical significance tests, confidence intervals, or variance bars.")
    if not paper.get("has_code"):
        weaknesses.append("No public code or artifact repository linked for independent reproduction.")
    if limitations:
        weaknesses.append(limitations[0])

    return {
        "core_problem": core_problem,
        "methods": methods[:2],
        "modules": modules[:2],
        "benchmarks": benchmarks[:2],
        "limitations": limitations[:2],
        "strengths": strengths[:3],
        "weaknesses": weaknesses[:3],
        "rigor_breakdown": {
            "empirical_depth": emp_pts,
            "benchmark_rigor": bm_pts,
            "ablation_baselines": abl_pts,
            "reproducibility": rep_pts,
            "self_critique": crit_pts,
        },
        "key_claims": [es["quote"] for es in evidence_spans[:2]],
        "metric_vectors": metric_vectors,
        "evidence_spans": evidence_spans,
        "quotes": [f"[p.{es.get('page', 1)} | {es.get('section', 'text')}] {es['quote']}" for es in evidence_spans],
        "pass2_score": rigor_score,
    }


def _cluster_limitations_to_field_gaps(
    limitation_to_papers: Dict[str, Set[str]],
    limitation_labels: Dict[str, str],
) -> List[FieldGap]:
    """
    Deterministic semantic clustering over extracted limitations.
    Whenever >= 3 papers share a limitation cluster, promote it to a FieldGap.
    """
    clusters: List[Dict[str, Any]] = []

    for norm_key, paper_ids in limitation_to_papers.items():
        label = limitation_labels[norm_key]
        placed = False
        for cluster in clusters:
            sim = SequenceMatcher(None, label.lower(), cluster["label"].lower()).ratio()
            words_a = set(re.findall(r"[a-z]{4,}", label.lower()))
            words_b = set(re.findall(r"[a-z]{4,}", cluster["label"].lower()))
            jaccard = len(words_a & words_b) / max(len(words_a | words_b), 1)
            if sim >= 0.45 or jaccard >= 0.30:
                cluster["paper_ids"].update(paper_ids)
                cluster["lim_keys"].append(norm_key)
                placed = True
                break
        if not placed:
            clusters.append(
                {
                    "label": label,
                    "paper_ids": set(paper_ids),
                    "lim_keys": [norm_key],
                }
            )

    gaps: List[FieldGap] = []
    for idx, cl in enumerate(clusters):
        if len(cl["paper_ids"]) >= 3:
            gaps.append(
                {
                    "id": f"gap:{idx + 1}",
                    "title": cl["label"],
                    "description": f"Field-Level Research Gap synthesized across {len(cl['paper_ids'])} independent papers.",
                    "paper_ids": sorted(list(cl["paper_ids"])),
                    "frequency": len(cl["paper_ids"]),
                    "severity": "high" if len(cl["paper_ids"]) >= 4 else "medium",
                }
            )
    return gaps


async def extract_world_model_node(state: ResearchState) -> Dict[str, Any]:
    """Node 2: Deeply reads full paper sections (or abstracts) to build an evidence-grounded Knowledge Graph."""
    papers = list(state.get("papers") or [])
    shortlisted = [p for p in papers if p.get("shortlisted")]

    async def extract_one(p: PaperRecord) -> Tuple[PaperRecord, Dict[str, Any]]:
        reading_material = p.get("section_digest") or f"Title: {p.get('title')}\nAbstract: {p.get('abstract')}"
        prompt = (
            f"Perform a strict, senior peer-review analysis of this paper.\n"
            f"Title: {p.get('title')}\n"
            f"Content:\n{reading_material[:10000]}\n\n"
            "Scoring Calibration (DO NOT INFLATE SCORES):\n"
            "- 30-50: Major methodological gaps, no baselines/metrics, or abstract-only unverified claims.\n"
            "- 51-69: Incremental or narrow study; missing ablations, code, or statistical rigor.\n"
            "- 70-82: Solid peer-reviewed work with real benchmarks, metrics, and clear limitations.\n"
            "- 83-92: Exceptional rigor (multiple benchmarks, ablations, statistical tests, and open code).\n\n"
            "Return strictly valid JSON with keys:\n"
            '{"core_problem": str, "methods": [str], "modules": [str], "benchmarks": [str], '
            '"limitations": [str], "strengths": [str], "weaknesses": [str], '
            '"key_claims": [str], "metric_vectors": {str: str}, '
            '"evidence_spans": [{"quote": str, "page": int, "section": str}], "pass2_score": float}\n'
            "Limit methods/modules/benchmarks/limitations to top 2 concise, specific phrases each; provide 2-3 critical strengths and weaknesses."
        )
        res = await call_llm_json(
            messages=[
                {
                    "role": "system",
                    "content": "You are a strict NeurIPS/ICLR Area Chair and Research Scientist. Critically evaluate strengths, methodological weaknesses, missing baselines, and evidence quality without score inflation. Output JSON only.",
                },
                {"role": "user", "content": prompt},
            ],
            use_fast=False,
            max_tokens=2000,
        )
        if not isinstance(res, dict) or not res.get("methods"):
            res = _deep_extract_from_text(p)
        else:
            # Calibrate LLM score strictly against objective reproducibility & artifact presence
            raw_s = float(res.get("pass2_score", 62.0))
            if not p.get("has_code") and raw_s > 82.0:
                raw_s -= 7.0
            if not p.get("section_digest") and raw_s > 78.0:
                # Abstract-only comparative papers cannot be scored like full-text verified studies
                raw_s = min(raw_s, 76.0)
            res["pass2_score"] = round(min(92.0, max(28.0, raw_s)), 1)
        return p, res

    extracted_pairs = await asyncio.gather(*(extract_one(p) for p in shortlisted))

    nodes_map: Dict[str, GraphNode] = {}
    edges_map: Dict[str, GraphEdge] = {}
    lim_to_papers: Dict[str, Set[str]] = defaultdict(set)
    lim_labels: Dict[str, str] = {}
    numeric_registry: List[Dict[str, str]] = []

    def add_node(node: GraphNode) -> None:
        nid = node["id"]
        if nid in nodes_map:
            existing = nodes_map[nid]
            merged_sources = sorted(list(set(existing.get("source_papers", []) + node.get("source_papers", []))))
            existing["source_papers"] = merged_sources
            existing["quotes"] = list(dict.fromkeys(existing.get("quotes", []) + node.get("quotes", [])))[:4]
            existing["evidence_spans"] = (existing.get("evidence_spans", []) + node.get("evidence_spans", []))[:4]
            if len(merged_sources) >= 2:
                existing["uncertainty"] = 0
        else:
            nodes_map[nid] = node

    def add_edge(source: str, target: str, relation: str, uncertainty: int = 1) -> None:
        eid = f"{source}--{relation}-->{target}"
        if eid not in edges_map:
            edges_map[eid] = {
                "id": eid,
                "source": source,
                "target": target,
                "relation": relation,  # type: ignore
                "uncertainty": uncertainty,  # type: ignore
            }

    for p, ext in extracted_pairs:
        pid = p["id"]
        p["core_problem"] = ext.get("core_problem", "")
        p["extracted_methods"] = [str(x) for x in ext.get("methods", [])][:2]
        p["extracted_modules"] = [str(x) for x in ext.get("modules", [])][:2]
        p["extracted_benchmarks"] = [str(x) for x in ext.get("benchmarks", [])][:2]
        p["extracted_limitations"] = [str(x) for x in ext.get("limitations", [])][:2]
        p["strengths"] = [str(x) for x in ext.get("strengths", [])][:3]
        p["weaknesses"] = [str(x) for x in ext.get("weaknesses", [])][:3]
        if isinstance(ext.get("rigor_breakdown"), dict):
            p["rigor_breakdown"] = ext["rigor_breakdown"]
        p["key_claims"] = [str(x) for x in ext.get("key_claims", [])][:3]
        p["metric_vectors"] = ext.get("metric_vectors", {})
        spans = ext.get("evidence_spans", [])
        p["evidence_spans"] = spans
        p["evidence_quotes"] = ext.get("quotes") or [
            f"[p.{s.get('page', 1)} | {s.get('section', 'text')}] {s.get('quote', '')}"
            for s in spans
            if isinstance(s, dict) and s.get("quote")
        ]
        if isinstance(ext.get("pass2_score"), (int, float)):
            p["pass2_score"] = round(float(ext["pass2_score"]), 1)

        for k, v in p["metric_vectors"].items():
            numeric_registry.append({"paper_id": pid, "metric": str(k), "value": str(v)})

        add_node(
            {
                "id": pid,
                "type": "Paper",
                "label": p.get("title", pid)[:60] + ("..." if len(p.get("title", "")) > 60 else ""),
                "uncertainty": 0 if p.get("source") == "uploaded_pdf" else 1,
                "source_papers": [pid],
                "metadata": {
                    "title": p.get("title"),
                    "authors": p.get("authors", []),
                    "year": p.get("year"),
                    "venue": p.get("venue"),
                    "url": p.get("url"),
                    "arxiv_id": p.get("arxiv_id"),
                    "doi": p.get("doi"),
                    "core_problem": p.get("core_problem"),
                    "num_pages": p.get("num_pages"),
                    "is_uploaded": p.get("source") == "uploaded_pdf",
                },
                "quotes": p["evidence_quotes"],
                "evidence_spans": spans,
                "metric_vectors": p["metric_vectors"],
            }
        )

        for m in p["extracted_methods"]:
            mid = f"method:{_slugify(m)}"
            add_node(
                {
                    "id": mid,
                    "type": "Method",
                    "label": m,
                    "uncertainty": 1,
                    "source_papers": [pid],
                    "metadata": {"category": "Proposed Method", "core_problem": p.get("core_problem")},
                    "quotes": p["evidence_quotes"][:2],
                    "evidence_spans": spans[:2],
                    "metric_vectors": {},
                }
            )
            add_edge(pid, mid, "proposes", uncertainty=1)

        for mod in p["extracted_modules"]:
            mod_id = f"module:{_slugify(mod)}"
            add_node(
                {
                    "id": mod_id,
                    "type": "Module",
                    "label": mod,
                    "uncertainty": 1,
                    "source_papers": [pid],
                    "metadata": {"category": "Architecture Module"},
                    "quotes": p["evidence_quotes"][:1],
                    "evidence_spans": spans[:1],
                    "metric_vectors": {},
                }
            )
            add_edge(pid, mod_id, "uses", uncertainty=1)

        for bm in p["extracted_benchmarks"]:
            bmid = f"bench:{_slugify(bm)}"
            add_node(
                {
                    "id": bmid,
                    "type": "Benchmark",
                    "label": bm,
                    "uncertainty": 1,
                    "source_papers": [pid],
                    "metadata": {"category": "Evaluation Benchmark"},
                    "quotes": p["evidence_quotes"][:1],
                    "evidence_spans": spans[:1],
                    "metric_vectors": p["metric_vectors"],
                }
            )
            add_edge(pid, bmid, "evaluated_on", uncertainty=1)

        for lim in p["extracted_limitations"]:
            lid = f"lim:{_slugify(lim)}"
            lim_to_papers[lid].add(pid)
            lim_labels[lid] = lim
            add_node(
                {
                    "id": lid,
                    "type": "Limitation",
                    "label": lim,
                    "uncertainty": 1,
                    "source_papers": [pid],
                    "metadata": {"category": "Stated Limitation"},
                    "quotes": p["evidence_quotes"][:1],
                    "evidence_spans": spans[:1],
                    "metric_vectors": {},
                }
            )
            add_edge(pid, lid, "has_limitation", uncertainty=1)

    field_gaps = _cluster_limitations_to_field_gaps(lim_to_papers, lim_labels)
    for gap in field_gaps:
        gid = gap["id"]
        add_node(
            {
                "id": gid,
                "type": "FieldGap",
                "label": gap["title"],
                "uncertainty": 0,
                "source_papers": gap["paper_ids"],
                "metadata": {
                    "frequency": gap["frequency"],
                    "severity": gap["severity"],
                    "description": gap["description"],
                },
                "quotes": [],
                "evidence_spans": [],
                "metric_vectors": {"Supporting Papers": str(gap["frequency"])},
            }
        )
        for pid in gap["paper_ids"]:
            add_edge(pid, gid, "causes", uncertainty=0)

    # Strip heavy raw fields from stored paper state to keep SSE payloads fast
    slim_papers: List[PaperRecord] = []
    for p in papers:
        slim = {k: v for k, v in p.items() if k not in ("page_sentences", "sections", "section_digest")}
        slim_papers.append(slim)  # type: ignore

    return {
        "papers": slim_papers,
        "graph_nodes": list(nodes_map.values()),
        "graph_edges": list(edges_map.values()),
        "field_gaps": field_gaps,
        "numeric_registry": numeric_registry,
        "status": "extracted",
    }


async def epistemic_debate_node(state: ResearchState) -> Dict[str, Any]:
    """Node 3: K=3 Epistemic Debate grounded in extracted paper claims, metrics, and limitations."""
    papers = [p for p in (state.get("papers") or []) if p.get("shortlisted")]
    nodes = list(state.get("graph_nodes") or [])
    edges = list(state.get("graph_edges") or [])
    iteration = (state.get("research_state") or {}).get("iteration", 0) + 1

    paper_summary = "\n".join(
        f"- [{p['id']}] {p.get('title')} ({p.get('year')}): Problem={p.get('core_problem', '')[:120]} | "
        f"Methods={p.get('extracted_methods')} | Metrics={p.get('metric_vectors')} | Limitations={p.get('extracted_limitations')}"
        for p in papers
    )

    personas = [
        (
            "Innovator",
            "Highlight novel mechanisms, architectural breakthroughs, and cross-domain synthesis opportunities grounded in the extracted methods.",
        ),
        (
            "Pragmatist",
            "Evaluate compute cost, token/latency overhead, dataset scope, and production reproducibility using the extracted metrics.",
        ),
        (
            "Contrarian",
            "Hunt for methodological flaws, missing baselines, benchmark biases, and unverified claims across the cited limitations.",
        ),
    ]

    uploaded_papers = [p for p in papers if p.get("source") == "uploaded_pdf"]
    anchor = uploaded_papers[0] if uploaded_papers else (papers[0] if papers else {})
    anchor_title = anchor.get("title", "the primary study")
    anchor_methods = ", ".join(anchor.get("extracted_methods") or ["the proposed architecture"])
    anchor_bms = ", ".join(anchor.get("extracted_benchmarks") or ["evaluated benchmarks"])
    anchor_lims = "; ".join(anchor.get("extracted_limitations") or ["empirical scope limitations"])
    anchor_metrics = ", ".join(f"{k}: {v}" for k, v in (anchor.get("metric_vectors") or {}).items()) or "reported metrics"

    async def run_persona(role: str, directive: str) -> DebateTurn:
        prompt = (
            f"Query: {state.get('query') or anchor_title}\n"
            f"Shortlisted Papers:\n{paper_summary}\n\n"
            f"Role: {role}. {directive}\n"
            "Respond strictly in JSON: "
            '{"headline": str, "argument": str, "referenced_papers": [str], "flagged_risks": [str]}'
        )
        res = await call_llm_json(
            messages=[
                {"role": "system", "content": f"You are the {role} agent in an academic peer-review debate. Ground every point in the specific papers above. Output JSON only."},
                {"role": "user", "content": prompt},
            ],
            use_fast=False,
        )
        if not isinstance(res, dict) or "argument" not in res:
            p_ids = [p["id"] for p in papers[:3]]
            if role == "Innovator":
                res = {
                    "headline": f"{anchor_methods} Advances Beyond Existing Baselines",
                    "argument": (
                        f"'{anchor_title[:70]}' introduces {anchor_methods}, evaluated on {anchor_bms} "
                        f"with {anchor_metrics}. Cross-referencing {len(papers)} corpus papers reveals strong synergy "
                        f"with {', '.join(papers[1].get('extracted_methods', ['comparative approaches'])) if len(papers) > 1 else 'related architectures'}."
                    ),
                    "referenced_papers": p_ids,
                    "flagged_risks": [],
                }
            elif role == "Pragmatist":
                res = {
                    "headline": f"Operational Feasibility & Trade-Offs on {anchor_bms}",
                    "argument": (
                        f"While {anchor_methods} demonstrates measurable gains ({anchor_metrics}), deployment must account for "
                        f"extracted constraints: {anchor_lims}. Code availability across shortlisted works: "
                        f"{sum(1 for p in papers if p.get('has_code'))}/{len(papers)} papers."
                    ),
                    "referenced_papers": p_ids,
                    "flagged_risks": list(anchor.get("extracted_limitations") or ["Resource overhead"])[:2],
                }
            else:
                res = {
                    "headline": f"Methodological Risks & Evidentiary Gaps in {anchor_title[:45]}",
                    "argument": (
                        f"Critical examination highlights key vulnerabilities: {anchor_lims}. "
                        f"Claims on {anchor_bms} require external verification against independent baselines before generalizing across domains."
                    ),
                    "referenced_papers": p_ids,
                    "flagged_risks": [
                        f"Requires ablation beyond {anchor_bms}",
                        "Verify cited references independently",
                    ],
                }

        return {
            "agent": role,  # type: ignore
            "iteration": iteration,
            "headline": res.get("headline", f"{role} Analysis"),
            "argument": res.get("argument", ""),
            "referenced_papers": res.get("referenced_papers", [p["id"] for p in papers[:2]]),
            "corroborated_node_ids": [],
            "flagged_risks": res.get("flagged_risks", []),
        }

    turns = await asyncio.gather(*(run_persona(r, d) for r, d in personas))

    corroborated_ids: Set[str] = set()
    for n in nodes:
        if len(n.get("source_papers", [])) >= 2 or n["type"] in ("Paper", "FieldGap"):
            n["uncertainty"] = 0
            corroborated_ids.add(n["id"])
        elif n["type"] in ("Method", "Benchmark") and any(
            pid.startswith("pdf:") for pid in n.get("source_papers", [])
        ):
            # Directly evidenced with page quotes from uploaded PDF
            if n.get("evidence_spans") or n.get("quotes"):
                n["uncertainty"] = 0
                corroborated_ids.add(n["id"])

    for e in edges:
        if e["source"] in corroborated_ids and e["target"] in corroborated_ids:
            e["uncertainty"] = 0

    for t in turns:
        t["corroborated_node_ids"] = list(corroborated_ids)[:6]

    transcript = list(state.get("debate_transcript") or []) + list(turns)
    return {
        "debate_transcript": transcript,
        "graph_nodes": nodes,
        "graph_edges": edges,
        "status": "debated",
    }


async def compress_and_audit_node(state: ResearchState) -> Dict[str, Any]:
    """Node 4: AREX-style update_context compression & confidence scoring."""
    prev = state.get("research_state") or {}
    iteration = prev.get("iteration", 0) + 1
    papers = state.get("papers") or []
    shortlisted = [p for p in papers if p.get("shortlisted")]
    rejected = [p for p in papers if not p.get("shortlisted")]
    gaps = state.get("field_gaps") or []
    nodes = state.get("graph_nodes") or []

    verified_count = sum(1 for n in nodes if n.get("uncertainty") == 0)
    total_nodes = max(len(nodes), 1)
    coverage_ratio = verified_count / total_nodes

    base_conf = int(min(96, 48 + (len(shortlisted) * 6) + (coverage_ratio * 24) + (len(gaps) * 4)))
    if iteration == 1 and len(shortlisted) < 3:
        base_conf = min(base_conf, 74)

    verified_findings = [
        {
            "finding": f"{p.get('title', '')[:65]} — {', '.join(p.get('extracted_methods', ['core approach']))} ({', '.join(p.get('extracted_benchmarks', ['eval']))})",
            "paper_id": p["id"],
        }
        for p in shortlisted[:5]
    ]

    unresolved = []
    if base_conf < 80:
        unresolved.append("Retrieve additional comparative benchmarks and ablation studies")
    if not gaps:
        unresolved.append("Verify whether stated limitations generalize across 3 or more independent studies")

    rejected_candidates = [
        {
            "paper_id": p["id"],
            "title": p.get("title", "")[:55],
            "reason": f"Initial relevance score ({p.get('pass1_score', 0)}) outside top shortlist",
        }
        for p in rejected[:4]
    ]

    refine_query = None
    next_plan = "Verify citations and synthesize grounded research report"
    if base_conf < 80 and iteration < 2:
        base_q = state.get("query") or (shortlisted[0].get("title", "")[:60] if shortlisted else "AI research")
        refine_query = f"{base_q} benchmark evaluation ablation"
        next_plan = f"REFINE Loop: Fetch targeted comparative evidence for '{refine_query}'"

    compressed: CompressedState = {
        "verified_findings": verified_findings,
        "unresolved_constraints": unresolved,
        "rejected_candidates": rejected_candidates,
        "next_step_plan": next_plan,
        "confidence_score": base_conf,
        "iteration": iteration,
    }

    return {
        "research_state": compressed,
        "refine_query": refine_query,
        "status": "audited",
    }


async def hitl_checkpoint_node(state: ResearchState) -> Dict[str, Any]:
    """Node 5: Applies CoPilot human approvals before synthesis."""
    approved_pids = state.get("approved_paper_ids")
    approved_gids = state.get("approved_gap_ids")
    papers = list(state.get("papers") or [])
    gaps = list(state.get("field_gaps") or [])

    if approved_pids is not None:
        approved_set = set(approved_pids)
        for p in papers:
            p["shortlisted"] = p["id"] in approved_set

    if approved_gids is not None:
        gap_set = set(approved_gids)
        gaps = [g for g in gaps if g["id"] in gap_set]

    return {
        "papers": papers,
        "field_gaps": gaps,
        "status": "approved",
    }


_BUILTIN_GLOSSARY: Dict[str, str] = {
    "Transformer": "A neural network architecture built on self-attention mechanisms that processes sequence tokens in parallel rather than recurrently.",
    "Self-Attention": "A mechanism allowing each token in a sequence to weigh the relevance of every other token when computing contextual representations.",
    "GraphRAG": "Retrieval-Augmented Generation enhanced with structured knowledge graphs to ground reasoning across multi-hop entity relationships.",
    "Chain-of-Thought": "A prompting technique that encourages language models to generate explicit intermediate reasoning steps before producing a final answer.",
    "Zero-Shot": "Evaluating a model on a task or domain without any task-specific labeled training examples.",
    "Fine-Tuning": "Adapting a pre-trained model's weights on a specialized dataset to improve performance on a target domain or task.",
    "Reinforcement Learning": "A learning paradigm where an agent improves its policy through trial-and-error feedback signals (rewards) from an environment.",
    "Ablation": "An experimental study that systematically removes or modifies individual system components to measure each component's isolated contribution.",
    "Hallucination": "Model output that states plausible-sounding claims, facts, or citations not grounded in input evidence or verified external sources.",
    "Out-of-Distribution": "Input data whose statistical distribution differs from the dataset on which a model was trained or validated.",
    "Attention": "A weighted aggregation operation that dynamically focuses computation on the most informative parts of an input context.",
    "Embedding": "A dense vector representation mapping discrete entities (words, passages, or graph nodes) into a continuous geometric space.",
    "Latency": "The elapsed wall-clock time between submitting a query or input and receiving a completed system response.",
    "Token": "The fundamental subword or character unit processed by a language model during encoding and generation.",
    "Baseline": "An established reference model or method used as a benchmark to evaluate whether a newly proposed technique delivers real improvement.",
    "Benchmark": "A standardized dataset and evaluation protocol used to compare competing models consistently across a task.",
}


async def _build_key_terms(
    papers: List[PaperRecord],
    report: str,
) -> List[Dict[str, str]]:
    """Extract and define technical key terms appearing in the papers and synthesis report."""
    # Try LLM extraction first if configured
    if papers:
        sample_methods = ", ".join(
            sorted({m for p in papers for m in (p.get("extracted_methods") or [])})
        )
        llm_terms = await call_llm_json(
            messages=[
                {
                    "role": "system",
                    "content": "Extract 8 to 12 important technical terms or acronyms used in this research report and provide concise, Wikipedia-style definitions (1-2 sentences each). Output JSON array only: [{\"term\": str, \"definition\": str, \"source\": str}].",
                },
                {
                    "role": "user",
                    "content": f"Methods: {sample_methods}\n\nReport:\n{report[:4500]}",
                },
            ],
            use_fast=True,
            max_tokens=1200,
        )
        if isinstance(llm_terms, list) and len(llm_terms) >= 3:
            cleaned = []
            seen = set()
            for item in llm_terms:
                if isinstance(item, dict) and item.get("term") and item.get("definition"):
                    t = str(item["term"]).strip()
                    if t.lower() not in seen and len(t) >= 3:
                        seen.add(t.lower())
                        cleaned.append(
                            {
                                "term": t,
                                "definition": str(item["definition"]).strip(),
                                "source": str(item.get("source") or "Synthesized from analyzed papers"),
                            }
                        )
            if cleaned:
                return cleaned[:12]

    # Deterministic grounded extraction from paper text + acronym definitions + glossary
    terms_map: Dict[str, Dict[str, str]] = {}
    corpus_text = "\n".join(
        [report] + [f"{p.get('title', '')} {p.get('abstract', '')} {p.get('core_problem', '')}" for p in papers]
    )

    # 1. Extract explicit "Full Name (ACRONYM)" definitions from papers
    for m in re.finditer(r"\b([A-Z][a-z]+(?:[\s\-][A-Z]?[a-z]+){1,4})\s*\(([A-Z]{2,8})\)", corpus_text):
        full_name, acronym = m.group(1).strip(), m.group(2).strip()
        if acronym.lower() not in terms_map and len(full_name) >= 6:
            terms_map[acronym.lower()] = {
                "term": acronym,
                "definition": f"{full_name} — a domain technique or system component introduced in the analyzed literature.",
                "source": "Defined in analyzed paper",
            }
        if full_name.lower() not in terms_map:
            terms_map[full_name.lower()] = {
                "term": full_name,
                "definition": f"Abbreviated as {acronym}; a primary method or architectural concept examined in this research study.",
                "source": "Defined in analyzed paper",
            }

    # 2. Add paper-specific extracted methods/modules if present in report
    for p in papers:
        for method in (p.get("extracted_methods") or []):
            clean_m = method.strip()
            if len(clean_m) >= 4 and clean_m.lower() not in terms_map and clean_m.lower() in report.lower():
                prob = (p.get("core_problem") or "").strip()
                defn = (
                    f"Method proposed in \"{p.get('title', '')[:60]}\""
                    + (f" to address: {prob[:130]}." if prob else ".")
                )
                terms_map[clean_m.lower()] = {
                    "term": clean_m,
                    "definition": defn,
                    "source": p.get("title", "Source Paper")[:45],
                }

    # 3. Match established research glossary terms that actually appear in the report
    for term, defn in _BUILTIN_GLOSSARY.items():
        if term.lower() not in terms_map and re.search(rf"\b{re.escape(term)}\b", report, re.IGNORECASE):
            terms_map[term.lower()] = {
                "term": term,
                "definition": defn,
                "source": "Research Glossary",
            }

    return list(terms_map.values())[:14]


async def synthesize_and_verify_node(state: ResearchState) -> Dict[str, Any]:
    """Node 6: Verifies shortlisted papers AND PDF internal citations via 4-Layer Pipeline, then synthesizes report."""
    papers = [p for p in (state.get("papers") or []) if p.get("shortlisted")]
    gaps = state.get("field_gaps") or []
    debate = state.get("debate_transcript") or []

    # Verify both primary/comparative papers AND references extracted from inside uploaded PDFs
    citation_inputs: List[Dict[str, Any]] = [
        {
            "ref_id": p["id"],
            "title": p.get("title", ""),
            "doi": p.get("doi"),
            "arxiv_id": p.get("arxiv_id"),
            "url": p.get("url"),
            "source": p.get("source", ""),
        }
        for p in papers
    ]
    for p in papers:
        for ref in (p.get("extracted_references") or [])[:4]:
            citation_inputs.append(ref)

    citation_audit = await verify_citations_batch(citation_inputs)
    verified_refs = {c["ref_id"]: c for c in citation_audit if not c["stripped"]}

    context_block = "\n".join(
        f"[{p['id']}] {p.get('title')} ({p.get('year')}, {p.get('venue')}): "
        f"Problem={p.get('core_problem', '')} | Methods={p.get('extracted_methods')} | "
        f"Benchmarks={p.get('extracted_benchmarks')} | Metrics={p.get('metric_vectors')} | "
        f"Limitations={p.get('extracted_limitations')} | Quotes={p.get('evidence_quotes', [])[:2]}"
        for p in papers
        if p["id"] in verified_refs
    )
    gaps_block = "\n".join(
        f"- **{g['title']}** (Supported by {g['frequency']} papers: {', '.join(g['paper_ids'])})"
        for g in gaps
    )
    debate_block = "\n".join(
        f"- **{d['agent']} — {d['headline']}:** {d['argument']}" for d in debate[-3:]
    )

    topic = state.get("query") or (papers[0].get("title") if papers else "Research Synthesis")
    prompt = (
        f"Write a publication-grade academic research synthesis on: '{topic}'.\n"
        f"Cite sources strictly as `[ref:PAPER_ID]` using ONLY verified entries:\n{context_block}\n\n"
        f"Field-Level Gaps:\n{gaps_block or 'Synthesize individual paper limitations.'}\n\n"
        f"Epistemic Critique:\n{debate_block}\n\n"
        "Structure: 1. Executive Synthesis & Problem Framing, 2. Comparative Methodological & Empirical Matrix (Markdown table), "
        "3. Evidence-Backed Findings & Quantitative Support, 4. Epistemic Critique & Trade-offs, 5. Limitations & Future Research Directions."
    )

    report = await call_llm(
        messages=[
            {
                "role": "system",
                "content": "You are a Principal AI Research Scientist writing a rigorous, evidence-grounded literature synthesis with inline citations.",
            },
            {"role": "user", "content": prompt},
        ],
        use_fast=False,
        max_tokens=2400,
    )

    if not report:
        rows = "\n".join(
            f"| **{p.get('title', '')[:42]}** ({p.get('year')}) | {', '.join(p.get('extracted_methods', []))} | {', '.join(p.get('extracted_benchmarks', []))} | {', '.join(f'{k}: {v}' for k, v in (p.get('metric_vectors') or {}).items()) or '—'} | `[ref:{p['id']}]` |"
            for p in papers
            if p["id"] in verified_refs
        )
        evidence_bullets = []
        for p in papers:
            if p["id"] not in verified_refs:
                continue
            quotes = p.get("evidence_quotes") or []
            q_line = f' — *"{quotes[0][:180]}"*' if quotes else ""
            evidence_bullets.append(
                f"- **`[ref:{p['id']}]` {p.get('title')}:** Addresses *{p.get('core_problem', 'core domain task')[:140]}* via {', '.join(p.get('extracted_methods', []))}." + q_line
            )

        gap_lines = "\n".join(
            f"- **{g['title']}** — Corroborated across {g['frequency']} papers ({', '.join(f'`[ref:{pid}]`' for pid in g['paper_ids'])})."
            for g in gaps
        ) or "\n".join(
            f"- **{p.get('title', '')[:45]}** `[ref:{p['id']}]`: {'; '.join(p.get('extracted_limitations', []))}"
            for p in papers
            if p.get("extracted_limitations")
        )

        report = (
            f"# Research Synthesis: {topic}\n\n"
            f"## 1. Executive Synthesis & Scope\n"
            f"This study synthesizes **{len([p for p in papers if p['id'] in verified_refs])} primary and comparative works** "
            f"({sum(1 for p in papers if p.get('source') == 'uploaded_pdf')} uploaded PDF(s) + comparative peer-reviewed literature) "
            f"and audited **{len(citation_audit)} bibliographic references** through the 4-layer deterministic verifier (`CrossRef → OpenAlex → arXiv → Semantic Scholar`).\n\n"
            f"## 2. Comparative Methodological & Empirical Matrix\n"
            f"| Paper | Core Methods | Benchmarks | Quantitative Metrics | Citation |\n"
            f"| :--- | :--- | :--- | :--- | :--- |\n"
            f"{rows}\n\n"
            f"## 3. Source-Backed Evidence & Verbatim Grounding\n"
            f"{chr(10).join(evidence_bullets)}\n\n"
            f"## 4. Epistemic Critique & Trade-offs\n"
            f"{debate_block}\n\n"
            f"## 5. Limitations & Field-Level Research Gaps\n"
            f"{gap_lines}\n"
        )

    key_terms = await _build_key_terms(papers, report)

    verified_ratio = len(verified_refs) / max(len(citation_audit), 1)
    avg_rigor = sum(float(p.get("pass2_score", 55.0)) for p in papers) / max(len(papers), 1)
    code_ratio = sum(1 for p in papers if p.get("has_code")) / max(len(papers), 1)
    multi_bm_ratio = sum(
        1
        for p in papers
        if any(bm != "Empirical Benchmark Suite" for bm in (p.get("extracted_benchmarks") or []))
    ) / max(len(papers), 1)
    has_uploaded_evidence = any(bool(p.get("evidence_spans")) for p in papers)

    rubric_scores = {
        "originality": round(min(9.2, max(4.5, 5.2 + (avg_rigor / 100.0) * 2.4 + 0.35 * len(gaps) + (0.4 if has_uploaded_evidence else 0.0))), 1),
        "rigor": round(min(9.4, max(3.8, (avg_rigor / 100.0) * 6.2 + verified_ratio * 2.1 + code_ratio * 1.1)), 1),
        "clarity": round(min(9.1, max(5.5, 5.8 + (len(key_terms) / 12.0) * 1.6 + (0.8 if has_uploaded_evidence else 0.2))), 1),
        "significance": round(min(9.3, max(4.2, 4.6 + multi_bm_ratio * 2.2 + (avg_rigor / 100.0) * 1.8 + 0.2 * len(gaps))), 1),
    }

    return {
        "citation_audit": citation_audit,
        "key_terms": key_terms,
        "final_report": report,
        "rubric_scores": rubric_scores,
        "status": "completed",
    }
