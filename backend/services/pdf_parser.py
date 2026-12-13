import re
import uuid
from typing import Any, Dict, List, Tuple
import pymupdf


SECTION_PATTERNS = [
    ("abstract", r"^(?:abstract|summary)\b"),
    ("introduction", r"^(?:\d+\.?\s*)?(?:introduction|background|motivation)\b"),
    ("related_work", r"^(?:\d+\.?\s*)?(?:related\s+work|literature\s+review|prior\s+work)\b"),
    ("methodology", r"^(?:\d+\.?\s*)?(?:method(?:ology|s)?|approach|framework|architecture|system\s+design|proposed\s+\w+|model)\b"),
    ("experiments", r"^(?:\d+\.?\s*)?(?:experiment(?:s|al)?|evaluation|setup|implementation|benchmark(?:s|ing)?)\b"),
    ("results", r"^(?:\d+\.?\s*)?(?:results?(?:\s+and\s+discussion)?|analysis|findings|ablation)\b"),
    ("limitations", r"^(?:\d+\.?\s*)?(?:limitation(?:s)?|threats\s+to\s+validity|discussion|future\s+work|broader\s+impact)\b"),
    ("conclusion", r"^(?:\d+\.?\s*)?(?:conclusion(?:s)?|summary\s+and\s+future\s+work)\b"),
    ("references", r"^(?:references|bibliography|works\s+cited)\b"),
]


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def _extract_title_by_font(page: pymupdf.Page, fallback_name: str) -> str:
    """Use largest font span on page 1 to reliably detect the paper title."""
    try:
        blocks = page.get_text("dict").get("blocks", [])
        candidates: List[Tuple[float, str]] = []
        for b in blocks:
            if b.get("type") != 0:
                continue
            for line in b.get("lines", []):
                spans = line.get("spans", [])
                if not spans:
                    continue
                max_size = max(s.get("size", 0.0) for s in spans)
                line_text = _clean("".join(s.get("text", "") for s in spans))
                if not line_text or len(line_text) < 5:
                    continue
                if re.match(r"^(arxiv:|preprint|published\s+as|proceedings\s+of|\d+$)", line_text, re.I):
                    continue
                candidates.append((max_size, line_text))

        if candidates:
            top_size = max(c[0] for c in candidates)
            title_lines = [t for sz, t in candidates if sz >= top_size - 0.8]
            joined = _clean(" ".join(title_lines[:3]))
            if len(joined) >= 8:
                return joined[:240]
    except Exception:
        pass
    return fallback_name.replace(".pdf", "")


def _segment_sections(pages_text: List[Tuple[int, str]]) -> Tuple[Dict[str, str], List[Tuple[int, str, str]]]:
    """
    Segment full PDF text into named sections and collect sentence-level records:
    returns (sections_dict, [(page_num, section_name, sentence), ...]).
    """
    sections: Dict[str, List[str]] = {k: [] for k, _ in SECTION_PATTERNS}
    sections["body"] = []
    sentences: List[Tuple[int, str, str]] = []

    current_section = "body"
    for page_num, text in pages_text:
        for raw_line in text.splitlines():
            line = raw_line.strip()
            if not line:
                continue

            if len(line) <= 85:
                matched_sec = None
                for sec_name, pat in SECTION_PATTERNS:
                    if re.match(pat, line, re.IGNORECASE):
                        matched_sec = sec_name
                        break
                if matched_sec:
                    current_section = matched_sec
                    continue

            sections.setdefault(current_section, []).append(line)

        joined_page = _clean(text)
        for sent in re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", joined_page):
            s = sent.strip()
            if 35 <= len(s) <= 360:
                sentences.append((page_num, current_section, s))

    return {k: _clean("\n".join(v)) for k, v in sections.items() if v}, sentences


def _extract_references_from_text(ref_text: str) -> List[Dict[str, Any]]:
    """Parse individual bibliographic entries from the References section."""
    if not ref_text:
        return []
    entries = re.split(r"(?:^|\s)\[\d{1,3}\]\s+", ref_text)
    if len(entries) < 3:
        entries = re.split(r"(?:^|\n)\d{1,3}\.\s+(?=[A-Z])", ref_text)

    parsed: List[Dict[str, Any]] = []
    for idx, raw in enumerate(entries):
        clean_entry = _clean(raw)
        if len(clean_entry) < 25 or len(clean_entry) > 500:
            continue
        arxiv_m = re.search(r"arXiv[:\s]*(\d{4}\.\d{4,5})", clean_entry, re.I)
        doi_m = re.search(r"(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)", clean_entry)
        year_m = re.search(r"\b(19\d{2}|20[0-2]\d)\b", clean_entry)

        title_guess = clean_entry
        quote_m = re.search(r'[“"]([^"”]{15,180})[”"]', clean_entry)
        if quote_m:
            title_guess = quote_m.group(1)
        else:
            parts = [p.strip() for p in clean_entry.split(".") if len(p.strip()) > 15]
            if len(parts) >= 2:
                title_guess = parts[1][:180]

        parsed.append(
            {
                "ref_id": f"cited:{idx + 1}",
                "title": title_guess.strip(" .,;"),
                "raw": clean_entry[:280],
                "arxiv_id": arxiv_m.group(1) if arxiv_m else None,
                "doi": doi_m.group(1).rstrip(".,;") if doi_m else None,
                "year": int(year_m.group(1)) if year_m else None,
                "source": "pdf_reference",
            }
        )
        if len(parsed) >= 8:
            break
    return parsed


def _extract_section_headings(full_text: str) -> List[str]:
    """Extract numbered methodology/architecture subsection headings."""
    headings: List[str] = []
    for line in full_text.splitlines():
        l = line.strip()
        m = re.match(r"^(?:3|4)(?:\.\d+)+\s+([A-Z][A-Za-z0-9\s\-:&/]{3,55})$", l)
        if m:
            headings.append(m.group(1).strip())
    return headings[:6]


def parse_uploaded_pdf(file_bytes: bytes, filename: str) -> Dict[str, Any]:
    """
    Full-document academic PDF parser using PyMuPDF:
    Reads ALL pages, segments into sections, extracts title, abstract, metrics,
    page-numbered evidence sentences, and bibliographic references.
    """
    doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    num_pages = len(doc)

    pages_text: List[Tuple[int, str]] = []
    for i in range(num_pages):
        pages_text.append((i + 1, doc[i].get_text("text")))

    full_text = "\n".join(t for _, t in pages_text)
    first_page_obj = doc[0] if num_pages > 0 else None

    meta = doc.metadata or {}
    meta_title = _clean(meta.get("title") or "")
    if (
        len(meta_title) >= 12
        and not meta_title.lower().endswith(".pdf")
        and "microsoft word" not in meta_title.lower()
        and "latex" not in meta_title.lower()
    ):
        title = meta_title[:240]
    elif first_page_obj is not None:
        title = _extract_title_by_font(first_page_obj, filename)
    else:
        title = filename.replace(".pdf", "")

    sections, page_sentences = _segment_sections(pages_text)

    abstract = sections.get("abstract", "")
    if not abstract:
        abs_match = re.search(
            r"(?:abstract|summary)[:\s\n]+([\s\S]{80,1800}?)(?:\n\s*(?:1\.?\s*introduction|keywords|index terms))",
            full_text,
            re.IGNORECASE,
        )
        if abs_match:
            abstract = _clean(abs_match.group(1))
        else:
            abstract = _clean(pages_text[0][1][:1400]) if pages_text else ""

    arxiv_match = re.search(r"arXiv:(\d{4}\.\d{4,5})", full_text)
    doi_match = re.search(r"(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)", full_text)
    year_match = re.search(r"\b(201\d|202[0-6])\b", (pages_text[0][1][:800] if pages_text else ""))

    authors_raw = _clean(meta.get("author") or "")
    authors = [a.strip() for a in re.split(r",|;", authors_raw) if a.strip()][:6] if authors_raw else ["Uploaded Paper Author(s)"]

    extracted_refs = _extract_references_from_text(sections.get("references", ""))
    sub_headings = _extract_section_headings(full_text)

    digest_parts = []
    for sec in ("abstract", "introduction", "methodology", "experiments", "results", "limitations", "conclusion"):
        if sections.get(sec):
            digest_parts.append(f"## {sec.upper()}\n{sections[sec][:2600]}")
    if not digest_parts and full_text:
        digest_parts.append(f"## FULL_TEXT\n{_clean(full_text[:10000])}")

    paper_id = f"pdf:{uuid.uuid4().hex[:8]}"
    return {
        "id": paper_id,
        "filename": filename,
        "num_pages": num_pages,
        "arxiv_id": arxiv_match.group(1) if arxiv_match else None,
        "doi": doi_match.group(1).rstrip(".,;") if doi_match else None,
        "title": title,
        "authors": authors,
        "year": int(year_match.group(1)) if year_match else 2025,
        "venue": f"Uploaded PDF ({num_pages} pp.)",
        "abstract": abstract[:1800],
        "sections": sections,
        "section_digest": "\n\n".join(digest_parts),
        "subsection_headings": sub_headings,
        "page_sentences": page_sentences[:250],
        "extracted_references": extracted_refs,
        "url": "",
        "citations": 0,
        "has_code": "github.com" in full_text.lower() or "huggingface.co" in full_text.lower(),
        "source": "uploaded_pdf",
    }
