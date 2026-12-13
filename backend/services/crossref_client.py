import logging
from difflib import SequenceMatcher
from typing import Any, Dict, Optional
import httpx

logger = logging.getLogger("scholargraph.crossref")

CROSSREF_WORKS_URL = "https://api.crossref.org/works"


async def verify_crossref_doi(doi: str) -> Optional[Dict[str, Any]]:
    """Layer 1 deterministic check: verify DOI against CrossRef API."""
    clean_doi = doi.replace("https://doi.org/", "").strip()
    if not clean_doi:
        return None
    headers = {"User-Agent": "ScholarGraph/1.0 (mailto:research@scholargraph.local)"}
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(f"{CROSSREF_WORKS_URL}/{clean_doi}", headers=headers)
            if resp.status_code != 200:
                return None
            msg = resp.json().get("message", {})
            titles = msg.get("title") or []
            return {
                "doi": clean_doi,
                "matched_title": titles[0] if titles else None,
                "publisher": msg.get("publisher"),
                "type": msg.get("type"),
            }
    except Exception as exc:
        logger.debug("CrossRef verify failed for %s: %s", doi, exc)
        return None


async def search_crossref_title(title: str) -> Optional[Dict[str, Any]]:
    """Fallback CrossRef query by title."""
    params = {"query.title": title, "rows": 2}
    headers = {"User-Agent": "ScholarGraph/1.0 (mailto:research@scholargraph.local)"}
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(CROSSREF_WORKS_URL, params=params, headers=headers)
            if resp.status_code != 200:
                return None
            items = resp.json().get("message", {}).get("items", [])
            norm_target = title.lower().strip()
            for item in items:
                titles = item.get("title") or []
                if not titles:
                    continue
                ratio = SequenceMatcher(None, norm_target, titles[0].lower().strip()).ratio()
                if ratio >= 0.85:
                    return {
                        "doi": item.get("DOI"),
                        "matched_title": titles[0],
                        "similarity": round(ratio, 3),
                    }
    except Exception as exc:
        logger.debug("CrossRef title search failed for %s: %s", title, exc)
    return None
