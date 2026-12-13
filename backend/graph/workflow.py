from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph

from graph.nodes import (
    compress_and_audit_node,
    epistemic_debate_node,
    extract_world_model_node,
    hitl_checkpoint_node,
    retrieve_and_score_node,
    synthesize_and_verify_node,
)
from graph.state import ResearchState


def _route_after_audit(state: ResearchState) -> str:
    rs = state.get("research_state") or {}
    conf = rs.get("confidence_score", 85)
    iteration = rs.get("iteration", 1)

    if conf < 80 and iteration < 2:
        return "refine"
    if state.get("mode") == "copilot":
        return "copilot_gate"
    return "synthesize"


def build_research_graph():
    builder = StateGraph(ResearchState)

    builder.add_node("retrieve_and_score", retrieve_and_score_node)
    builder.add_node("extract_world_model", extract_world_model_node)
    builder.add_node("epistemic_debate", epistemic_debate_node)
    builder.add_node("compress_and_audit", compress_and_audit_node)
    builder.add_node("hitl_checkpoint", hitl_checkpoint_node)
    builder.add_node("synthesize_and_verify", synthesize_and_verify_node)

    builder.add_edge(START, "retrieve_and_score")
    builder.add_edge("retrieve_and_score", "extract_world_model")
    builder.add_edge("extract_world_model", "epistemic_debate")
    builder.add_edge("epistemic_debate", "compress_and_audit")

    builder.add_conditional_edges(
        "compress_and_audit",
        _route_after_audit,
        {
            "refine": "retrieve_and_score",
            "copilot_gate": "hitl_checkpoint",
            "synthesize": "synthesize_and_verify",
        },
    )

    builder.add_edge("hitl_checkpoint", "synthesize_and_verify")
    builder.add_edge("synthesize_and_verify", END)

    memory = MemorySaver()
    return builder.compile(
        checkpointer=memory,
        interrupt_before=["hitl_checkpoint"],
    )


research_graph = build_research_graph()
