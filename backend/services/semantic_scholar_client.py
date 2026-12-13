import logging
from difflib import SequenceMatcher
from typing import Any, Dict, List, Optional
import httpx
from core.config import settings

logger = logging.getLogger("scholargraph.s2")

S2_SEARCH_URL = "https://api.semanticscholar.org/graph/v1/paper/search"


def _s2_headers() -> Dict[str, str]:
    headers = {"User-Agent": "ScholarGraph/1.0"}
    if settings.SEMANTIC_SCHOLAR_API_KEY:
        headers["x-api-key"] = settings.SEMANTIC_SCHOLAR_API_KEY
    return headers


async def search_semantic_scholar(query: str, limit: int = 5) -> List[Dict[str, Any]]:
    """Search Semantic Scholar Graph API."""
    params = {
        "query": query,
        "limit": limit,
        "fields": "paperId,externalIds,title,abstract,year,venue,citationCount,authors",
    }
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.get(S2_SEARCH_URL, params=params, headers=_s2_headers())
            if resp.status_code != 200:
                return []
            data = resp.json().get("data", [])
            papers = []
            for item in data:
                ext = item.get("externalIds") or {}
                papers.append(
                    {
                        "id": f"s2:{item.get('paperId')}",
                        "arxiv_id": ext.get("ArXiv"),
                        "doi": ext.get("DOI"),
                        "title": item.get("title") or "",
                        "authors": [a.get("name", "") for a in (item.get("authors") or [])[:6]],
                        "year": item.get("year") or 2024,
                        "venue": item.get("venue") or "Semantic Scholar",
                        "abstract": item.get("abstract") or "",
                        "url": f"https://www.semanticscholar.org/paper/{item.get('paperId')}",
                        "citations": item.get("citationCount") or 0,
                        "has_code": False,
                        "source": "semantic_scholar",
                    }
                )
            return papers
    except Exception as exc:
        logger.debug("Semantic Scholar search failed: %s", exc)
        return []


async def verify_semantic_scholar_title(title: str) -> Optional[Dict[str, Any]]:
    """Layer 4 deterministic check against Semantic Scholar."""
    params = {
        "query": title,
        "limit": 3,
        "fields": "paperId,externalIds,title,year,citationCount",
    }
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(S2_SEARCH_URL, params=params, headers=_s2_headers())
            if resp.status_code != 200:
                return None
            items = resp.json().get("data", [])
            norm_target = title.lower().strip()
            for item in items:
                cand = (item.get("title") or "").lower().strip()
                ratio = SequenceMatcher(None, norm_target, cand).ratio()
                if ratio >= 0.80:
                    return {
                        "paperId": item.get("paperId"),
                        "matched_title": item.get("title"),
                        "similarity": round(ratio, 3),
                        "citations": item.get("citationCount") or 0,
                    }
    except Exception as exc:
        logger.debug("Semantic Scholar verify failed for %s: %s", title, exc)
    return None
