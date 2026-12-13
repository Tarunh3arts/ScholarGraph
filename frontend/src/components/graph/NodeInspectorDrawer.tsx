"use client";

import React from "react";
import {
  X,
  CheckCircle2,
  Clock,
  Quote,
  ExternalLink,
  FileText,
  BookOpen,
} from "lucide-react";
import { GraphNodeData } from "@/types/research";
import { cn } from "@/lib/utils";

interface NodeInspectorDrawerProps {
  node: GraphNodeData | null;
  onClose: () => void;
}

const FRIENDLY_TYPES: Record<string, string> = {
  Paper: "Source Paper",
  Method: "Proposed Method",
  Module: "System Component",
  Benchmark: "Evaluation Benchmark",
  Limitation: "Stated Limitation",
  FieldGap: "Recurring Research Gap",
};

export function NodeInspectorDrawer({ node, onClose }: NodeInspectorDrawerProps) {
  if (!node) return null;

  const isUnverified = node.uncertainty === 1;
  const meta = node.metadata || {};
  const spans = node.evidence_spans || [];

  const titleStr = String(meta.title || node.label);
  const directUrl =
    (typeof meta.url === "string" && meta.url) ||
    (meta.doi ? `https://doi.org/${String(meta.doi)}` : "") ||
    (meta.arxiv_id ? `https://arxiv.org/abs/${String(meta.arxiv_id)}` : "") ||
    (node.type === "Paper"
      ? `https://scholar.google.com/scholar?q=${encodeURIComponent(titleStr)}`
      : "");

  return (
    <div className="absolute top-3 right-3 bottom-3 w-80 md:w-96 bg-white border border-[#E5E7EB] rounded-lg shadow-xl z-30 flex flex-col overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between bg-[#FAFAFA]">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
            {FRIENDLY_TYPES[node.type] || node.type}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border",
              isUnverified
                ? "bg-amber-50 text-amber-700 border-amber-300"
                : "bg-emerald-50 text-emerald-700 border-emerald-300"
            )}
          >
            {isUnverified ? (
              <Clock className="w-3 h-3" />
            ) : (
              <CheckCircle2 className="w-3 h-3" />
            )}
            {isUnverified ? "Single Source" : "Corroborated"}
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-slate-200/70 text-[#6B7280] transition-colors"
          aria-label="Close inspector"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-4 overflow-y-auto space-y-4 text-sm">
        <div>
          <h3 className="font-semibold text-[#111827] leading-snug">
            {titleStr}
          </h3>
          {directUrl && (
            <a
              href={directUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline"
            >
              Verify Source Online <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        {typeof meta.core_problem === "string" && meta.core_problem && (
          <div className="p-3 rounded-md bg-slate-50 border border-[#E5E7EB] space-y-1">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] flex items-center gap-1">
              <BookOpen className="w-3 h-3" /> Research Problem Addressed
            </div>
            <p className="text-xs text-[#374151] leading-relaxed">
              {meta.core_problem}
            </p>
          </div>
        )}

        {typeof meta.description === "string" && (
          <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-900 leading-relaxed">
            {meta.description}
          </div>
        )}

        {(Boolean(meta.venue) ||
          Boolean(meta.year) ||
          Boolean(meta.arxiv_id) ||
          Boolean(meta.doi)) && (
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Publication Details
            </h4>
            <div className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-md p-2.5 space-y-1.5 text-xs">
              {Boolean(meta.venue) && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#6B7280]">Origin</span>
                  <span className="font-medium text-[#111827] text-right">
                    {String(meta.venue)}
                  </span>
                </div>
              )}
              {Boolean(meta.year) && (
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">Year</span>
                  <span className="text-[#111827]">{String(meta.year)}</span>
                </div>
              )}
              {Boolean(meta.arxiv_id) && (
                <div className="flex justify-between">
                  <span className="text-[#6B7280]">arXiv</span>
                  <a
                    href={`https://arxiv.org/abs/${String(meta.arxiv_id)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 hover:underline font-mono text-[11px]"
                  >
                    {String(meta.arxiv_id)}
                  </a>
                </div>
              )}
              {Boolean(meta.doi) && (
                <div className="flex justify-between gap-2">
                  <span className="text-[#6B7280]">DOI</span>
                  <a
                    href={`https://doi.org/${String(meta.doi)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-indigo-600 hover:underline font-mono text-[11px] truncate"
                  >
                    {String(meta.doi)}
                  </a>
                </div>
              )}
            </div>
          </div>
        )}

        {node.metric_vectors && Object.keys(node.metric_vectors).length > 0 && (
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Extracted Measurements
            </h4>
            <div className="grid grid-cols-1 gap-1.5">
              {Object.entries(node.metric_vectors).map(([k, v]) => (
                <div
                  key={k}
                  className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#FAFAFA] border border-[#E5E7EB] text-xs"
                >
                  <span className="text-[#6B7280]">{k}</span>
                  <span className="font-semibold text-[#111827]">{v}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {(spans.length > 0 || (node.quotes && node.quotes.length > 0)) && (
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Verbatim Supporting Quotes
            </h4>
            {spans.length > 0
              ? spans.map((sp, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded bg-[#FAFAFA] border border-[#E5E7EB] text-xs text-[#374151] space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] font-medium text-[#6B7280]">
                      <span className="capitalize">{sp.section || "Excerpt"}</span>
                      {sp.page && <span>Page {sp.page}</span>}
                    </div>
                    <div className="italic flex gap-2">
                      <Quote className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0 mt-0.5" />
                      <span>&ldquo;{sp.quote}&rdquo;</span>
                    </div>
                  </div>
                ))
              : node.quotes.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded bg-[#FAFAFA] border border-[#E5E7EB] text-xs text-[#374151] italic flex gap-2"
                  >
                    <Quote className="w-3.5 h-3.5 text-[#9CA3AF] shrink-0 mt-0.5" />
                    <span>&ldquo;{q}&rdquo;</span>
                  </div>
                ))}
          </div>
        )}

        <div className="space-y-1.5">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Supported By ({node.source_papers?.length || 0} Sources)
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {(node.source_papers || []).map((pid) => (
              <span
                key={pid}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[11px] text-slate-700"
              >
                <FileText className="w-3 h-3" />
                {pid}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
