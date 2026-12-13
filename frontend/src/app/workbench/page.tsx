"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Upload,
  Network,
  FileText,
  Table2,
  Loader2,
  X,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";
import { ResearchSessionState, PaperRecord, KeyTerm } from "@/types/research";
import { API_BASE, cn } from "@/lib/utils";
import { uploadPdfFile, UploadedPaperAck } from "@/lib/api";
import { KnowledgeGraph } from "@/components/graph/KnowledgeGraph";
import { SynthesisReportTab } from "@/components/tabs/SynthesisReportTab";
import { LiteratureMatrixTab } from "@/components/tabs/LiteratureMatrixTab";
import { CritiqueAndSourcesTab } from "@/components/tabs/CritiqueAndSourcesTab";

type CenterTab = "world_model" | "matrix" | "report" | "critique";

const EMPTY_STATE: ResearchSessionState = {
  session_id: "",
  query: "",
  mode: "full_auto",
  status: "idle",
  papers: [],
  graph_nodes: [],
  graph_edges: [],
  field_gaps: [],
  debate_transcript: [],
  research_state: {
    verified_findings: [],
    unresolved_constraints: [],
    rejected_candidates: [],
    next_step_plan: "",
    confidence_score: 0,
    iteration: 0,
  },
  citation_audit: [],
  key_terms: [],
  final_report: "",
  rubric_scores: {},
};

const NODE_LABELS: Record<string, string> = {
  retrieve_and_score: "Reading Papers & Literature",
  extract_world_model: "Mapping Knowledge Graph",
  epistemic_debate: "Peer Critique Analysis",
  compress_and_audit: "Evaluating Evidence Confidence",
  synthesize_and_verify: "Verifying Sources & Writing Report",
};

export default function ScholarGraphWorkbench() {
  const [state, setState] = useState<ResearchSessionState>(EMPTY_STATE);
  const [activeTab, setActiveTab] = useState<CenterTab>("world_model");
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const [refineQuery, setRefineQuery] = useState<string | null>(null);
  const [uploadedSessionId, setUploadedSessionId] = useState<string | undefined>(
    undefined
  );
  const [stagedPapers, setStagedPapers] = useState<
    UploadedPaperAck["paper"][]
  >([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    return () => {
      eventSourceRef.current?.close();
    };
  }, []);

  const handleSsePayload = useCallback(
    (eventType: string, payload: Record<string, unknown>) => {
      switch (eventType) {
        case "session_init":
          setState((prev) => ({
            ...prev,
            session_id: String(payload.session_id || prev.session_id),
            query: String(payload.query || prev.query),
            status: "running",
          }));
          break;
        case "node_complete":
          setActiveNode(String(payload.node || ""));
          break;
        case "papers_retrieved":
          setState((prev) => ({
            ...prev,
            papers: (payload.papers as PaperRecord[]) || prev.papers,
          }));
          break;
        case "graph_update":
          setState((prev) => ({
            ...prev,
            graph_nodes:
              (payload.graph_nodes as ResearchSessionState["graph_nodes"]) ||
              prev.graph_nodes,
            graph_edges:
              (payload.graph_edges as ResearchSessionState["graph_edges"]) ||
              prev.graph_edges,
            field_gaps:
              (payload.field_gaps as ResearchSessionState["field_gaps"]) ||
              prev.field_gaps,
            papers: (payload.papers as PaperRecord[]) || prev.papers,
          }));
          break;
        case "debate_update":
          setState((prev) => ({
            ...prev,
            debate_transcript:
              (payload.debate_transcript as ResearchSessionState["debate_transcript"]) ||
              prev.debate_transcript,
            graph_nodes:
              (payload.graph_nodes as ResearchSessionState["graph_nodes"]) ||
              prev.graph_nodes,
            graph_edges:
              (payload.graph_edges as ResearchSessionState["graph_edges"]) ||
              prev.graph_edges,
          }));
          break;
        case "arex_update":
          setRefineQuery(
            payload.refine_triggered
              ? String(payload.refine_query || "Follow-up literature search")
              : null
          );
          setState((prev) => ({
            ...prev,
            research_state:
              (payload.research_state as ResearchSessionState["research_state"]) ||
              prev.research_state,
          }));
          break;
        case "citation_audit":
          setState((prev) => ({
            ...prev,
            citation_audit:
              (payload.citation_audit as ResearchSessionState["citation_audit"]) ||
              prev.citation_audit,
          }));
          break;
        case "final_report":
          setState((prev) => ({
            ...prev,
            final_report: String(payload.final_report || ""),
            rubric_scores:
              (payload.rubric_scores as Record<string, number>) || {},
            key_terms: (payload.key_terms as KeyTerm[]) || prev.key_terms,
          }));
          break;
        case "done":
          setActiveNode(null);
          setState((prev) => ({ ...prev, status: "completed" }));
          break;
        case "error":
          setActiveNode(null);
          setErrorMsg(String(payload.message || "Analysis pipeline failed."));
          setState((prev) => ({ ...prev, status: "error" }));
          break;
      }
    },
    []
  );

  const startAnalysis = useCallback(
    (sessionIdOverride?: string) => {
      const sid = sessionIdOverride ?? uploadedSessionId;

      if (!sid) {
        fileInputRef.current?.click();
        return;
      }

      eventSourceRef.current?.close();
      setErrorMsg(null);
      setRefineQuery(null);
      setActiveNode("retrieve_and_score");
      setActiveTab("world_model");

      setState({
        ...EMPTY_STATE,
        query: "Uploaded Document Analysis",
        mode: "full_auto",
        status: "running",
      });

      const params = new URLSearchParams({
        query: "",
        mode: "full_auto",
        session_id: sid,
      });

      const es = new EventSource(
        `${API_BASE}/api/research/stream?${params.toString()}`
      );
      eventSourceRef.current = es;

      const eventNames = [
        "session_init",
        "node_complete",
        "papers_retrieved",
        "graph_update",
        "debate_update",
        "arex_update",
        "citation_audit",
        "final_report",
        "done",
        "error",
      ];

      eventNames.forEach((evtName) => {
        es.addEventListener(evtName, (evt: MessageEvent) => {
          try {
            const parsed = JSON.parse(evt.data);
            handleSsePayload(evtName, parsed);
            if (evtName === "done" || evtName === "error") {
              es.close();
            }
          } catch {
            // ignore malformed event chunk
          }
        });
      });

      es.onerror = () => {
        es.close();
        setActiveNode(null);
        setState((prev) => {
          if (prev.status === "running") {
            setErrorMsg(
              "Unable to connect to the ScholarGraph backend at http://localhost:8000."
            );
            return { ...prev, status: "error" };
          }
          return prev;
        });
      };

      setUploadedSessionId(undefined);
      setStagedPapers([]);
    },
    [uploadedSessionId, handleSsePayload]
  );

  const uploadFiles = async (files: FileList | File[], autoRun: boolean) => {
    const pdfs = Array.from(files).filter((f) =>
      f.name.toLowerCase().endsWith(".pdf")
    );
    if (pdfs.length === 0) {
      setErrorMsg("Please select valid PDF document(s).");
      return;
    }

    setErrorMsg(null);
    let currentSid = uploadedSessionId;
    const newlyStaged: UploadedPaperAck["paper"][] = [];

    try {
      for (const file of pdfs) {
        const res = await uploadPdfFile(file, currentSid);
        currentSid = res.session_id;
        newlyStaged.push(res.paper);
      }
      setUploadedSessionId(currentSid);
      setStagedPapers((prev) => [...prev, ...newlyStaged]);

      if (autoRun) {
        startAnalysis(currentSid);
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message === "Failed to fetch"
          ? "Backend offline (http://localhost:8000). Start FastAPI before uploading."
          : err instanceof Error
          ? err.message
          : "Failed to upload PDF.";
      setErrorMsg(msg);
    }
  };

  const handleFileInputChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    if (e.target.files && e.target.files.length > 0) {
      await uploadFiles(e.target.files, true);
      e.target.value = "";
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await uploadFiles(e.dataTransfer.files, false);
    }
  };

  const removeStagedPaper = (id: string) => {
    setStagedPapers((prev) => prev.filter((p) => p.id !== id));
  };

  return (
    <div
      className="h-screen w-screen flex flex-col bg-[#FAFAFA] text-[#111827] overflow-hidden"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        multiple
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* Top Bar: Brand Left, Single Upload & Analyze Button Centered */}
      <header className="border-b border-[#E5E7EB] bg-white px-5 py-2.5 shrink-0 z-20">
        <div className="grid grid-cols-3 items-center gap-4">
          {/* Left: Brand linking back to landing page */}
          <Link href="/" className="flex items-center gap-2.5 w-fit group">
            <div className="w-7 h-7 rounded-md bg-[#111827] text-white flex items-center justify-center font-mono text-xs font-bold group-hover:bg-neutral-800 transition-colors">
              SG
            </div>
            <span className="text-sm font-semibold tracking-tight text-[#111827]">
              ScholarGraph
            </span>
          </Link>

          {/* Center: Single Upload / Run Analysis Button + Staged Paper Chips */}
          <div className="flex items-center justify-center gap-2">
            {stagedPapers.map((sp) => (
              <span
                key={sp.id}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 text-indigo-800 border border-indigo-200 text-xs font-medium max-w-[170px]"
                title={sp.title}
              >
                <FileText className="w-3 h-3 shrink-0" />
                <span className="truncate">{sp.filename}</span>
                <button
                  type="button"
                  onClick={() => removeStagedPaper(sp.id)}
                  className="hover:text-rose-700"
                  aria-label="Remove paper"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            <button
              type="button"
              onClick={() => startAnalysis()}
              disabled={state.status === "running"}
              className="h-9 px-5 rounded-md bg-[#111827] text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-60 inline-flex items-center gap-2 transition-colors shadow-sm"
            >
              {state.status === "running" ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  {stagedPapers.length > 0
                    ? "Run Analysis"
                    : "Upload & Run Analysis"}
                </>
              )}
            </button>
          </div>

          {/* Right: Live Pipeline Status */}
          <div className="flex items-center justify-end">
            {activeNode && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-[#111827] text-xs font-medium border border-[#E5E7EB]">
                <Loader2 className="w-3 h-3 animate-spin" />
                {NODE_LABELS[activeNode] || activeNode}
              </span>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-2 max-w-2xl mx-auto flex items-center gap-2 px-3 py-1.5 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{errorMsg}</span>
            <button
              onClick={() => setErrorMsg(null)}
              className="ml-auto text-rose-700 hover:underline text-[11px]"
            >
              Dismiss
            </button>
          </div>
        )}
      </header>

      {/* Full-Width Research Workspace */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#FAFAFA] overflow-hidden">
        {/* View Switcher Bar */}
        <div className="px-5 bg-white border-b border-[#E5E7EB] flex items-center gap-2 shrink-0">
          <button
            onClick={() => setActiveTab("world_model")}
            className={cn(
              "px-3 py-2.5 text-xs font-medium border-b-2 inline-flex items-center gap-1.5 transition-colors",
              activeTab === "world_model"
                ? "border-[#111827] text-[#111827]"
                : "border-transparent text-[#6B7280] hover:text-[#111827]"
            )}
          >
            <Network className="w-3.5 h-3.5" />
            Knowledge Graph
            {state.graph_nodes.length > 0 && (
              <span className="text-[10px] px-1.5 rounded bg-[#F3F4F6] text-[#374151]">
                {state.graph_nodes.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("matrix")}
            className={cn(
              "px-3 py-2.5 text-xs font-medium border-b-2 inline-flex items-center gap-1.5 transition-colors",
              activeTab === "matrix"
                ? "border-[#111827] text-[#111827]"
                : "border-transparent text-[#6B7280] hover:text-[#111827]"
            )}
          >
            <Table2 className="w-3.5 h-3.5" />
            Evidence Matrix
            {state.papers.length > 0 && (
              <span className="text-[10px] px-1.5 rounded bg-[#F3F4F6] text-[#374151]">
                {state.papers.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("report")}
            className={cn(
              "px-3 py-2.5 text-xs font-medium border-b-2 inline-flex items-center gap-1.5 transition-colors",
              activeTab === "report"
                ? "border-[#111827] text-[#111827]"
                : "border-transparent text-[#6B7280] hover:text-[#111827]"
            )}
          >
            <FileText className="w-3.5 h-3.5" />
            Synthesis Report
          </button>

          <button
            onClick={() => setActiveTab("critique")}
            className={cn(
              "px-3 py-2.5 text-xs font-medium border-b-2 inline-flex items-center gap-1.5 transition-colors",
              activeTab === "critique"
                ? "border-[#111827] text-[#111827]"
                : "border-transparent text-[#6B7280] hover:text-[#111827]"
            )}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            Critique & Sources
            {state.citation_audit.length > 0 && (
              <span className="text-[10px] px-1.5 rounded bg-[#F3F4F6] text-[#374151]">
                {state.citation_audit.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden relative">
          {isDragging && (
            <div className="absolute inset-0 z-40 bg-white/85 backdrop-blur-sm border-2 border-dashed border-[#111827] m-3 rounded-xl flex flex-col items-center justify-center pointer-events-none">
              <Upload className="w-8 h-8 text-[#111827] mb-2" />
              <p className="text-sm font-semibold text-[#111827]">
                Drop PDF Research Paper(s)
              </p>
            </div>
          )}

          {activeTab === "world_model" && (
            <KnowledgeGraph
              graphNodes={state.graph_nodes}
              graphEdges={state.graph_edges}
              fieldGaps={state.field_gaps}
            />
          )}
          {activeTab === "matrix" && (
            <LiteratureMatrixTab papers={state.papers} />
          )}
          {activeTab === "report" && (
            <SynthesisReportTab
              report={state.final_report}
              citationAudit={state.citation_audit}
              rubricScores={state.rubric_scores}
              keyTerms={state.key_terms}
              papers={state.papers}
            />
          )}
          {activeTab === "critique" && (
            <CritiqueAndSourcesTab
              debateTranscript={state.debate_transcript}
              researchState={state.research_state}
              citationAudit={state.citation_audit}
              refineQuery={refineQuery}
            />
          )}
        </div>
      </main>
    </div>
  );
}
