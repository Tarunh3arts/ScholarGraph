import json
import uuid
import logging
from typing import Any, AsyncGenerator, Dict, List, Optional
from fastapi import APIRouter, File, HTTPException, Query, UploadFile
from pydantic import BaseModel
from sse_starlette.sse import EventSourceResponse

from core.config import settings
from core.database import get_session, list_sessions, save_session
from graph.workflow import research_graph
from services.pdf_parser import parse_uploaded_pdf

logger = logging.getLogger("scholargraph.api")

router = APIRouter(prefix="/api")

# In-memory store for uploaded PDFs attached to a session before stream starts
_UPLOADED_PAPERS_STORE: Dict[str, List[Dict[str, Any]]] = {}


class ResumeRequest(BaseModel):
    approved_paper_ids: Optional[List[str]] = None
    approved_gap_ids: Optional[List[str]] = None


def _sse_event(event_type: str, data: Any) -> Dict[str, str]:
    return {"event": event_type, "data": json.dumps(data, default=str)}


async def _stream_graph_events(
    input_state: Optional[Dict[str, Any]],
    config: Dict[str, Any],
    session_id: str,
    query: str,
    mode: str,
) -> AsyncGenerator[Dict[str, str], None]:
    """Execute LangGraph and emit granular SSE events for each node update."""
    yield _sse_event("session_init", {"session_id": session_id, "query": query, "mode": mode})

    try:
        async for event in research_graph.astream(input_state, config=config, stream_mode="updates"):
            for node_name, node_output in event.items():
                if not isinstance(node_output, dict):
                    continue
                yield _sse_event("node_complete", {"node": node_name})

                if node_name == "retrieve_and_score":
                    yield _sse_event(
                        "papers_retrieved",
                        {"papers": node_output.get("papers", [])},
                    )
                elif node_name == "extract_world_model":
                    yield _sse_event(
                        "graph_update",
                        {
                            "graph_nodes": node_output.get("graph_nodes", []),
                            "graph_edges": node_output.get("graph_edges", []),
                            "field_gaps": node_output.get("field_gaps", []),
                            "papers": node_output.get("papers", []),
                        },
                    )
                elif node_name == "epistemic_debate":
                    yield _sse_event(
                        "debate_update",
                        {
                            "debate_transcript": node_output.get("debate_transcript", []),
                            "graph_nodes": node_output.get("graph_nodes", []),
                            "graph_edges": node_output.get("graph_edges", []),
                        },
                    )
                elif node_name == "compress_and_audit":
                    rs = node_output.get("research_state", {})
                    yield _sse_event(
                        "arex_update",
                        {
                            "research_state": rs,
                            "refine_triggered": bool(node_output.get("refine_query")),
                            "refine_query": node_output.get("refine_query"),
                        },
                    )
                elif node_name == "synthesize_and_verify":
                    yield _sse_event(
                        "citation_audit",
                        {"citation_audit": node_output.get("citation_audit", [])},
                    )
                    yield _sse_event(
                        "final_report",
                        {
                            "final_report": node_output.get("final_report", ""),
                            "rubric_scores": node_output.get("rubric_scores", {}),
                            "key_terms": node_output.get("key_terms", []),
                        },
                    )

        snapshot = await research_graph.aget_state(config)
        full_state = dict(snapshot.values) if snapshot and snapshot.values else {}
        next_nodes = list(snapshot.next) if snapshot and snapshot.next else []

        if "hitl_checkpoint" in next_nodes:
            await save_session(session_id, query, mode, "paused_copilot", full_state)
            yield _sse_event(
                "copilot_pause",
                {
                    "session_id": session_id,
                    "papers": full_state.get("papers", []),
                    "field_gaps": full_state.get("field_gaps", []),
                },
            )
        else:
            await save_session(session_id, query, mode, "completed", full_state)
            yield _sse_event("done", {"session_id": session_id, "status": "completed"})

    except Exception as exc:
        logger.exception("Error during LangGraph SSE execution")
        yield _sse_event("error", {"message": str(exc)})


@router.get("/health")
async def health_check() -> Dict[str, Any]:
    return {
        "status": "ok",
        "has_live_llm": settings.has_live_llm,
        "primary_model": settings.PRIMARY_MODEL,
        "fast_model": settings.FAST_MODEL,
    }


@router.get("/sessions")
async def list_sessions_endpoint() -> List[Dict[str, Any]]:
    return await list_sessions()


@router.get("/sessions/{session_id}")
async def get_session_endpoint(session_id: str) -> Dict[str, Any]:
    data = await get_session(session_id)
    if not data:
        raise HTTPException(status_code=404, detail="Session not found")
    return data


@router.post("/upload-pdf")
async def upload_pdf_endpoint(
    file: UploadFile = File(...),
    session_id: Optional[str] = Query(None),
) -> Dict[str, Any]:
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    content = await file.read()
    paper_record = parse_uploaded_pdf(content, file.filename)

    sid = session_id or uuid.uuid4().hex[:10]
    _UPLOADED_PAPERS_STORE.setdefault(sid, []).append(paper_record)
    return {
        "session_id": sid,
        "paper": {
            "id": paper_record["id"],
            "title": paper_record["title"],
            "filename": paper_record["filename"],
            "num_pages": paper_record["num_pages"],
            "sections_found": list((paper_record.get("sections") or {}).keys()),
            "references_found": len(paper_record.get("extracted_references") or []),
            "arxiv_id": paper_record.get("arxiv_id"),
            "doi": paper_record.get("doi"),
        },
    }


@router.get("/research/stream")
async def stream_research(
    query: str = Query(""),
    mode: str = Query("full_auto"),
    session_id: Optional[str] = Query(None),
) -> EventSourceResponse:
    sid = session_id or uuid.uuid4().hex[:10]
    normalized_mode = "copilot" if mode == "copilot" else "full_auto"
    uploaded = _UPLOADED_PAPERS_STORE.pop(sid, [])

    effective_query = query.strip()
    if not effective_query:
        if uploaded:
            effective_query = uploaded[0].get("title") or "Uploaded Document Analysis"
        else:
            raise HTTPException(
                status_code=400,
                detail="Please upload at least one PDF document or enter a research topic.",
            )

    initial_state: Dict[str, Any] = {
        "session_id": sid,
        "query": effective_query,
        "mode": normalized_mode,
        "papers": [],
        "uploaded_papers": uploaded,
        "graph_nodes": [],
        "graph_edges": [],
        "field_gaps": [],
        "debate_transcript": [],
        "research_state": {
            "verified_findings": [],
            "unresolved_constraints": [],
            "rejected_candidates": [],
            "next_step_plan": "Read uploaded papers and retrieve comparative literature",
            "confidence_score": 0,
            "iteration": 0,
        },
        "citation_audit": [],
        "final_report": "",
        "rubric_scores": {},
        "status": "running",
    }

    config = {"configurable": {"thread_id": sid}}
    return EventSourceResponse(
        _stream_graph_events(initial_state, config, sid, effective_query, normalized_mode)
    )


@router.post("/research/{session_id}/resume")
async def resume_research(session_id: str, body: ResumeRequest) -> EventSourceResponse:
    config = {"configurable": {"thread_id": session_id}}
    snapshot = await research_graph.aget_state(config)
    if not snapshot or not snapshot.values:
        raise HTTPException(status_code=404, detail="Checkpoint not found for session")

    update_payload: Dict[str, Any] = {}
    if body.approved_paper_ids is not None:
        update_payload["approved_paper_ids"] = body.approved_paper_ids
    if body.approved_gap_ids is not None:
        update_payload["approved_gap_ids"] = body.approved_gap_ids

    if update_payload:
        await research_graph.aupdate_state(config, update_payload)

    query = snapshot.values.get("query", "Research Synthesis")
    mode = snapshot.values.get("mode", "copilot")
    return EventSourceResponse(
        _stream_graph_events(None, config, session_id, query, mode)
    )
