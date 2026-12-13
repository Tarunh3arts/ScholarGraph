import asyncio
import logging
import re
import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Optional
import httpx

logger = logging.getLogger("scholargraph.arxiv")

ARXIV_API_URL = "https://export.arxiv.org/api/query"
ATOM_NS = "{http://www.w3.org/2005/Atom}"
ARXIV_NS = "{http://arxiv.org/schemas/atom}"


def _clean_text(text: Optional[str]) -> str:
    if not text:
        return ""
    return re.sub(r"\s+", " ", text).strip()


def _extract_arxiv_id(url_or_id: str) -> str:
    match = re.search(r"(\d{4}\.\d{4,5}(?:v\d+)?)", url_or_id)
    if match:
        return re.sub(r"v\d+$", "", match.group(1))
    return url_or_id.split("/")[-1]


async def search_arxiv(query: str, max_results: int = 8) -> List[Dict[str, Any]]:
    """Query arXiv Atom API asynchronously with retry handling."""
    params = {
        "search_query": f"all:{query}",
        "start": 0,
        "max_results": max_results,
        "sortBy": "relevance",
        "sortOrder": "descending",
    }
    headers = {"User-Agent": "ScholarGraph/1.0 (mailto:research@scholargraph.local)"}

    for attempt in range(2):
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(ARXIV_API_URL, params=params, headers=headers)
                if resp.status_code == 403:
                    logger.info("arXiv API returned 403; skipping retries.")
                    return []
                if resp.status_code == 429:
                    await asyncio.sleep(1.5 * (attempt + 1))
                    continue
                resp.raise_for_status()
                return _parse_arxiv_feed(resp.text)
        except Exception as exc:
            logger.warning("arXiv search attempt %d failed: %s", attempt + 1, exc)
            await asyncio.sleep(1.0)
    return []


async def verify_arxiv_id(arxiv_id: str) -> Optional[Dict[str, Any]]:
    """Verify a specific arXiv ID exists via arXiv Atom API."""
    clean_id = _extract_arxiv_id(arxiv_id)
    params = {"id_list": clean_id}
    headers = {"User-Agent": "ScholarGraph/1.0"}
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(ARXIV_API_URL, params=params, headers=headers)
            if resp.status_code != 200:
                return None
            results = _parse_arxiv_feed(resp.text)
            return results[0] if results else None
    except Exception as exc:
        logger.debug("arXiv verify failed for %s: %s", arxiv_id, exc)
        return None


def _parse_arxiv_feed(xml_text: str) -> List[Dict[str, Any]]:
    papers: List[Dict[str, Any]] = []
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return papers

    for entry in root.findall(f"{ATOM_NS}entry"):
        raw_id = _clean_text(entry.findtext(f"{ATOM_NS}id"))
        arxiv_id = _extract_arxiv_id(raw_id)
        title = _clean_text(entry.findtext(f"{ATOM_NS}title"))
        if not title or title == "Error":
            continue
        abstract = _clean_text(entry.findtext(f"{ATOM_NS}summary"))
        published = _clean_text(entry.findtext(f"{ATOM_NS}published"))
        year = int(published[:4]) if published and published[:4].isdigit() else 2024

        authors = [
            _clean_text(a.findtext(f"{ATOM_NS}name"))
            for a in entry.findall(f"{ATOM_NS}author")
        ]
        doi_elem = entry.find(f"{ARXIV_NS}doi")
        doi = _clean_text(doi_elem.text) if doi_elem is not None else None
        has_code = any(
            kw in abstract.lower()
            for kw in ("github.com", "code is available", "open-source", "huggingface.co")
        )

        papers.append(
            {
                "id": f"arxiv:{arxiv_id}",
                "arxiv_id": arxiv_id,
                "doi": doi,
                "title": title,
                "authors": authors[:6],
                "year": year,
                "venue": "arXiv",
                "abstract": abstract,
                "url": f"https://arxiv.org/abs/{arxiv_id}",
                "citations": 0,
                "has_code": has_code,
                "source": "arxiv",
            }
        )
    return papers
