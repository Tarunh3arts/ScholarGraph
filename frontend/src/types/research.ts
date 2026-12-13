export type NodeType =
  | "Paper"
  | "Method"
  | "Module"
  | "Benchmark"
  | "Limitation"
  | "FieldGap";

export type EdgeRelation =
  | "proposes"
  | "uses"
  | "evaluated_on"
  | "has_limitation"
  | "causes";

export interface EvidenceSpan {
  quote: string;
  page?: number;
  section?: string;
}

export interface PaperRecord {
  id: string;
  filename?: string;
  num_pages?: number;
  arxiv_id?: string | null;
  doi?: string | null;
  title: string;
  authors: string[];
  year: number;
  venue: string;
  abstract: string;
  url: string;
  citations: number;
  has_code: boolean;
  source: string;
  pass1_score: number;
  pass2_score: number;
  shortlisted: boolean;
  core_problem?: string;
  extracted_methods?: string[];
  extracted_modules?: string[];
  extracted_benchmarks?: string[];
  extracted_limitations?: string[];
  strengths?: string[];
  weaknesses?: string[];
  rigor_breakdown?: Record<string, number>;
  key_claims?: string[];
  metric_vectors?: Record<string, string>;
  evidence_quotes?: string[];
  evidence_spans?: EvidenceSpan[];
  extracted_references?: Array<{
    ref_id: string;
    title: string;
    arxiv_id?: string | null;
    doi?: string | null;
  }>;
}

export interface GraphNodeData {
  id: string;
  type: NodeType;
  label: string;
  uncertainty: 0 | 1;
  source_papers: string[];
  metadata: Record<string, unknown>;
  quotes: string[];
  evidence_spans?: EvidenceSpan[];
  metric_vectors: Record<string, string>;
}

export interface GraphEdgeData {
  id: string;
  source: string;
  target: string;
  relation: EdgeRelation;
  uncertainty: 0 | 1;
}

export interface FieldGap {
  id: string;
  title: string;
  description: string;
  paper_ids: string[];
  frequency: number;
  severity: "high" | "medium";
}

export interface DebateTurn {
  agent: "Innovator" | "Pragmatist" | "Contrarian";
  iteration: number;
  headline: string;
  argument: string;
  referenced_papers: string[];
  corroborated_node_ids: string[];
  flagged_risks: string[];
}

export interface CompressedState {
  verified_findings: { finding: string; paper_id: string }[];
  unresolved_constraints: string[];
  rejected_candidates: { paper_id: string; title: string; reason: string }[];
  next_step_plan: string;
  confidence_score: number;
  iteration: number;
}

export interface KeyTerm {
  term: string;
  definition: string;
  source: string;
}

export interface CitationCheck {
  ref_id: string;
  title: string;
  doi?: string | null;
  arxiv_id?: string | null;
  url?: string | null;
  status: "VERIFIED" | "SUSPICIOUS" | "HALLUCINATED";
  matched_layer?: string | null;
  layers_checked: string[];
  evidence: Record<string, unknown>;
  stripped: boolean;
}

export interface SessionSummary {
  session_id: string;
  query: string;
  mode: "copilot" | "full_auto";
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ResearchSessionState {
  session_id: string;
  query: string;
  mode: "copilot" | "full_auto";
  status: "idle" | "running" | "paused_copilot" | "completed" | "error";
  papers: PaperRecord[];
  graph_nodes: GraphNodeData[];
  graph_edges: GraphEdgeData[];
  field_gaps: FieldGap[];
  debate_transcript: DebateTurn[];
  research_state: CompressedState;
  citation_audit: CitationCheck[];
  key_terms: KeyTerm[];
  final_report: string;
  rubric_scores: Record<string, number>;
}
