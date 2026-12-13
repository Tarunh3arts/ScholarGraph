import asyncio
import logging
from difflib import SequenceMatcher
from typing import Any, Dict, List, Optional
import httpx

logger = logging.getLogger("scholargraph.openalex")

OPENALEX_WORKS_URL = "https://api.openalex.org/works"


def _reconstruct_abstract(inverted_index: Optional[Dict[str, List[int]]]) -> str:
    if not inverted_index:
        return ""
    words: Dict[int, str] = {}
    for word, positions in inverted_index.items():
        for pos in positions:
            words[pos] = word
    return " ".join(words[i] for i in sorted(words.keys()))


async def search_openalex(query: str, max_results: int = 8) -> List[Dict[str, Any]]:
    """Search OpenAlex works API asynchronously."""
    params = {
        "search": query,
        "per-page": max_results,
        "sort": "relevance_score:desc",
        "select": "id,doi,title,publication_year,cited_by_count,authorships,primary_location,abstract_inverted_index",
    }
    headers = {"User-Agent": "ScholarGraph/1.0 (mailto:research@scholargraph.local)"}

    for attempt in range(2):
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(OPENALEX_WORKS_URL, params=params, headers=headers)
                if resp.status_code == 429:
                    await asyncio.sleep(1.5 * (attempt + 1))
                    continue
                resp.raise_for_status()
                data = resp.json()
                return _parse_openalex_results(data.get("results", []))
        except Exception as exc:
            logger.warning("OpenAlex search attempt %d failed: %s", attempt + 1, exc)
            await asyncio.sleep(0.8)
    return []


async def verify_openalex_title(title: str) -> Optional[Dict[str, Any]]:
    """Layer 2 deterministic check: fuzzy title match against OpenAlex."""
    params = {
        "search": title,
        "per-page": 3,
        "select": "id,doi,title,publication_year,cited_by_count,authorships",
    }
    headers = {"User-Agent": "ScholarGraph/1.0"}
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(OPENALEX_WORKS_URL, params=params, headers=headers)
            if resp.status_code != 200:
                return None
            results = resp.json().get("results", [])
            norm_target = title.lower().strip()
            for item in results:
                cand_title = (item.get("title") or "").lower().strip()
                ratio = SequenceMatcher(None, norm_target, cand_title).ratio()
                if ratio >= 0.82:
                    return {
                        "matched_title": item.get("title"),
                        "doi": (item.get("doi") or "").replace("https://doi.org/", "") or None,
                        "year": item.get("publication_year"),
                        "similarity": round(ratio, 3),
                        "openalex_id": item.get("id"),
                    }
    except Exception as exc:
        logger.debug("OpenAlex verify failed for %s: %s", title, exc)
    return None


def _parse_openalex_results(results: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    papers: List[Dict[str, Any]] = []
    for item in results:
        title = (item.get("title") or "").strip()
        if not title:
            continue
        abstract = _reconstruct_abstract(item.get("abstract_inverted_index"))
        doi_raw = item.get("doi") or ""
        doi = doi_raw.replace("https://doi.org/", "") if doi_raw else None

        loc = item.get("primary_location") or {}
        source_obj = loc.get("source") or {}
        venue = source_obj.get("display_name") or "OpenAlex"

        authors = []
        for auth in (item.get("authorships") or [])[:6]:
            name = (auth.get("author") or {}).get("display_name")
            if name:
                authors.append(name)

        oa_id = (item.get("id") or "").split("/")[-1]
        has_code = any(
            kw in abstract.lower()
            for kw in ("github.com", "code is available", "open-source", "repository")
        )

        papers.append(
            {
                "id": f"oa:{oa_id}" if oa_id else f"doi:{doi}",
                "arxiv_id": None,
                "doi": doi,
                "title": title,
                "authors": authors,
                "year": item.get("publication_year") or 2024,
                "venue": venue,
                "abstract": abstract or "Abstract unavailable in OpenAlex index.",
                "url": doi_raw or item.get("id") or "",
                "citations": item.get("cited_by_count") or 0,
                "has_code": has_code,
                "source": "openalex",
            }
        )
    return papers
