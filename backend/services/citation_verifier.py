import asyncio
import logging
from urllib.parse import quote_plus
from typing import Any, Dict, List, Optional
from services.crossref_client import verify_crossref_doi, search_crossref_title
from services.openalex_client import verify_openalex_title
from services.arxiv_client import verify_arxiv_id
from services.semantic_scholar_client import verify_semantic_scholar_title

logger = logging.getLogger("scholargraph.verifier")


async def verify_single_citation(citation: Dict[str, Any]) -> Dict[str, Any]:
    """
    Deterministic 4-Layer Citation Verification Pipeline:
      Layer 1: CrossRef (DOI or exact title)
      Layer 2: OpenAlex (Fuzzy Title Match)
      Layer 3: arXiv ID lookup
      Layer 4: Semantic Scholar Graph API
    """
    ref_id = citation.get("ref_id") or citation.get("id") or "ref-unknown"
    title = (citation.get("title") or "").strip()
    doi = citation.get("doi")
    arxiv_id = citation.get("arxiv_id")
    source_type = citation.get("source", "")

    layers_checked: List[str] = []
    matched_layer: Optional[str] = None
    evidence: Dict[str, Any] = {}

    # Layer 1: CrossRef (DOI)
    if doi:
        layers_checked.append("CrossRef (DOI)")
        cr_res = await verify_crossref_doi(doi)
        if cr_res:
            matched_layer = "CrossRef (DOI)"
            evidence = cr_res
    elif title:
        layers_checked.append("CrossRef (Title)")
        cr_res = await search_crossref_title(title)
        if cr_res:
            matched_layer = "CrossRef (Title)"
            evidence = cr_res

    # Layer 2: OpenAlex (Fuzzy Title Match)
    if not matched_layer and title:
        layers_checked.append("OpenAlex (Title)")
        oa_res = await verify_openalex_title(title)
        if oa_res:
            matched_layer = "OpenAlex (Title)"
            evidence = oa_res

    # Layer 3: arXiv ID
    if not matched_layer and arxiv_id:
        layers_checked.append("arXiv ID")
        ax_res = await verify_arxiv_id(arxiv_id)
        if ax_res:
            matched_layer = "arXiv ID"
            evidence = {"arxiv_id": ax_res.get("arxiv_id"), "matched_title": ax_res.get("title")}

    # Layer 4: Semantic Scholar
    if not matched_layer and title:
        layers_checked.append("Semantic Scholar")
        s2_res = await verify_semantic_scholar_title(title)
        if s2_res:
            matched_layer = "Semantic Scholar"
            evidence = s2_res

    # Uploaded PDFs are locally verified
    if not matched_layer and source_type == "uploaded_pdf":
        matched_layer = "Local PDF Upload"
        layers_checked.append("Local PDF")
        evidence = {"note": "Extracted directly from user-uploaded PDF"}

    if matched_layer:
        status = "VERIFIED"
    elif len(layers_checked) == 0:
        status = "HALLUCINATED"
    elif arxiv_id or doi:
        # Had an identifier that failed all 4 deterministic APIs
        status = "HALLUCINATED"
    else:
        status = "SUSPICIOUS"

    resolved_doi = doi or evidence.get("doi")
    resolved_arxiv = arxiv_id or evidence.get("arxiv_id")

    resolved_url = citation.get("url") or ""
    if not resolved_url:
        if resolved_doi:
            resolved_url = f"https://doi.org/{resolved_doi}"
        elif resolved_arxiv:
            resolved_url = f"https://arxiv.org/abs/{resolved_arxiv}"
        elif isinstance(evidence.get("openalex_id"), str) and evidence["openalex_id"].startswith("http"):
            resolved_url = evidence["openalex_id"]
        elif evidence.get("paperId"):
            resolved_url = f"https://www.semanticscholar.org/paper/{evidence['paperId']}"
        elif title:
            resolved_url = f"https://scholar.google.com/scholar?q={quote_plus(title)}"

    return {
        "ref_id": ref_id,
        "title": title,
        "doi": resolved_doi,
        "arxiv_id": resolved_arxiv,
        "url": resolved_url,
        "status": status,
        "matched_layer": matched_layer,
        "layers_checked": layers_checked,
        "evidence": evidence,
        "stripped": status == "HALLUCINATED",
    }


async def verify_citations_batch(citations: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Run deterministic 4-layer verification across all citations concurrently."""
    if not citations:
        return []
    tasks = [verify_single_citation(c) for c in citations]
    return await asyncio.gather(*tasks)
