import json
import os
import re
import logging
from typing import Any, Dict, List, Optional
import litellm
from core.config import settings

logger = logging.getLogger("scholargraph.llm")

if settings.GROQ_API_KEY and settings.GROQ_API_KEY != "your_groq_api_key_here":
    os.environ["GROQ_API_KEY"] = settings.GROQ_API_KEY

if settings.OLLAMA_BASE_URL:
    os.environ["OLLAMA_API_BASE"] = settings.OLLAMA_BASE_URL

litellm.drop_params = True


def _extract_json(text: str) -> Any:
    """Extract JSON object or array from an LLM response string."""
    text = text.strip()
    # Try direct parse
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass

    # Try fenced code block
    match = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if match:
        try:
            return json.loads(match.group(1).strip())
        except json.JSONDecodeError:
            pass

    # Try finding first { or [
    start_obj = text.find("{")
    start_arr = text.find("[")
    starts = [i for i in (start_obj, start_arr) if i != -1]
    if starts:
        start = min(starts)
        end_char = "}" if text[start] == "{" else "]"
        end = text.rfind(end_char)
        if end > start:
            try:
                return json.loads(text[start : end + 1])
            except json.JSONDecodeError:
                pass
    return None


async def call_llm(
    messages: List[Dict[str, str]],
    use_fast: bool = False,
    temperature: float = 0.2,
    max_tokens: int = 2048,
) -> Optional[str]:
    """Call LiteLLM async completion with configured primary or fast model."""
    if not settings.has_live_llm:
        return None

    model = settings.FAST_MODEL if use_fast else settings.PRIMARY_MODEL
    kwargs: Dict[str, Any] = {
        "model": model,
        "messages": messages,
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    if model.startswith("ollama/") and settings.OLLAMA_BASE_URL:
        kwargs["api_base"] = settings.OLLAMA_BASE_URL

    try:
        response = await litellm.acompletion(**kwargs)
        return response.choices[0].message.content
    except Exception as exc:
        logger.warning("LiteLLM call failed for %s: %s", model, exc)
        # Fallback to fast model if primary fails
        if not use_fast and settings.FAST_MODEL != model:
            try:
                kwargs["model"] = settings.FAST_MODEL
                response = await litellm.acompletion(**kwargs)
                return response.choices[0].message.content
            except Exception as exc2:
                logger.warning("LiteLLM fallback failed: %s", exc2)
        return None


async def call_llm_json(
    messages: List[Dict[str, str]],
    use_fast: bool = True,
    temperature: float = 0.1,
    max_tokens: int = 2048,
) -> Optional[Any]:
    """Call LiteLLM and parse the response as JSON."""
    raw = await call_llm(
        messages=messages,
        use_fast=use_fast,
        temperature=temperature,
        max_tokens=max_tokens,
    )
    if not raw:
        return None
    return _extract_json(raw)
