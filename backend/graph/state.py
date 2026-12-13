from typing import Any, Dict, List, Literal, Optional, TypedDict


class EvidenceSpan(TypedDict, total=False):
    quote: str
    page: int
    section: str


class PaperRecord(TypedDict, total=False):
    id: str
    filename: Optional[str]
    num_pages: Optional[int]
    arxiv_id: Optional[str]
    doi: Optional[str]
    title: str
    authors: List[str]
    year: int
    venue: str
    abstract: str
    url: str
    citations: int
    has_code: bool
    source: str
    pass1_score: float
    pass2_score: float
    shortlisted: bool
    core_problem: str
    extracted_methods: List[str]
    extracted_modules: List[str]
    extracted_benchmarks: List[str]
    extracted_limitations: List[str]
    strengths: List[str]
    weaknesses: List[str]
    rigor_breakdown: Dict[str, float]
    key_claims: List[str]
    metric_vectors: Dict[str, str]
    evidence_quotes: List[str]
    evidence_spans: List[EvidenceSpan]
    sections: Dict[str, str]
    section_digest: str
    subsection_headings: List[str]
    page_sentences: List[Any]
    extracted_references: List[Dict[str, Any]]


class GraphNode(TypedDict, total=False):
    id: str
    type: Literal["Paper", "Method", "Module", "Benchmark", "Limitation", "FieldGap"]
    label: str
    uncertainty: Literal[0, 1]
    source_papers: List[str]
    metadata: Dict[str, Any]
    quotes: List[str]
    evidence_spans: List[EvidenceSpan]
    metric_vectors: Dict[str, str]


class GraphEdge(TypedDict, total=False):
    id: str
    source: str
    target: str
    relation: Literal["proposes", "uses", "evaluated_on", "has_limitation", "causes"]
    uncertainty: Literal[0, 1]


class FieldGap(TypedDict):
    id: str
    title: str
    description: str
    paper_ids: List[str]
    frequency: int
    severity: Literal["high", "medium"]


class DebateTurn(TypedDict):
    agent: Literal["Innovator", "Pragmatist", "Contrarian"]
    iteration: int
    headline: str
    argument: str
    referenced_papers: List[str]
    corroborated_node_ids: List[str]
    flagged_risks: List[str]


class CompressedState(TypedDict):
    verified_findings: List[Dict[str, Any]]
    unresolved_constraints: List[str]
    rejected_candidates: List[Dict[str, str]]
    next_step_plan: str
    confidence_score: int
    iteration: int


class KeyTerm(TypedDict):
    term: str
    definition: str
    source: str


class CitationCheck(TypedDict):
    ref_id: str
    title: str
    doi: Optional[str]
    arxiv_id: Optional[str]
    url: Optional[str]
    status: Literal["VERIFIED", "SUSPICIOUS", "HALLUCINATED"]
    matched_layer: Optional[str]
    layers_checked: List[str]
    evidence: Dict[str, Any]
    stripped: bool


class ResearchState(TypedDict, total=False):
    session_id: str
    query: str
    refine_query: Optional[str]
    mode: Literal["copilot", "full_auto"]
    papers: List[PaperRecord]
    uploaded_papers: List[PaperRecord]
    graph_nodes: List[GraphNode]
    graph_edges: List[GraphEdge]
    field_gaps: List[FieldGap]
    debate_transcript: List[DebateTurn]
    research_state: CompressedState
    citation_audit: List[CitationCheck]
    numeric_registry: List[Dict[str, str]]
    key_terms: List[KeyTerm]
    final_report: str
    rubric_scores: Dict[str, float]
    approved_paper_ids: Optional[List[str]]
    approved_gap_ids: Optional[List[str]]
    status: str
