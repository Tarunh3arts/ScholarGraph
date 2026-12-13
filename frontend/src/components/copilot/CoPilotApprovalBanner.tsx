"use client";

import React, { useState } from "react";
import { CheckSquare, Square, Sparkles, Play, ShieldCheck } from "lucide-react";
import { FieldGap, PaperRecord } from "@/types/research";

interface CoPilotApprovalBannerProps {
  papers: PaperRecord[];
  fieldGaps: FieldGap[];
  onApprove: (approvedPaperIds: string[], approvedGapIds: string[]) => void;
}

export function CoPilotApprovalBanner({
  papers,
  fieldGaps,
  onApprove,
}: CoPilotApprovalBannerProps) {
  const [selectedPapers, setSelectedPapers] = useState<Set<string>>(
    () => new Set(papers.filter((p) => p.shortlisted).map((p) => p.id))
  );
  const [selectedGaps, setSelectedGaps] = useState<Set<string>>(
    () => new Set(fieldGaps.map((g) => g.id))
  );

  const togglePaper = (id: string) => {
    const next = new Set(selectedPapers);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedPapers(next);
  };

  const toggleGap = (id: string) => {
    const next = new Set(selectedGaps);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedGaps(next);
  };

  return (
    <div className="mx-4 mt-3 bg-white border-2 border-[#111827] rounded-lg shadow-md overflow-hidden">
      <div className="px-4 py-2.5 bg-[#111827] text-white flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          CoPilot Human-in-the-Loop Gate — Approve Shortlist & Target Gaps
        </div>
        <span className="font-mono text-[10px] text-slate-300">
          LangGraph Checkpointed
        </span>
      </div>

      <div className="p-4 grid grid-cols-1 md:grid-cols-2 gap-4 max-h-60 overflow-y-auto">
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Shortlisted Papers ({selectedPapers.size} selected)
          </div>
          {papers.map((p) => {
            const checked = selectedPapers.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => togglePaper(p.id)}
                className="w-full flex items-start gap-2 text-left p-2 rounded border border-[#E5E7EB] hover:bg-[#FAFAFA] text-xs"
              >
                {checked ? (
                  <CheckSquare className="w-4 h-4 text-[#111827] shrink-0 mt-0.5" />
                ) : (
                  <Square className="w-4 h-4 text-[#9CA3AF] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="font-medium text-[#111827] truncate">
                    {p.title}
                  </div>
                  <div className="font-mono text-[10px] text-[#6B7280]">
                    {p.id} • Pass-1: {p.pass1_score}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Target Field-Level Gaps ({selectedGaps.size})
          </div>
          {fieldGaps.length === 0 ? (
            <p className="text-xs text-[#6B7280]">
              No ≥3-paper FieldGaps detected; synthesis will cover individual
              limitations.
            </p>
          ) : (
            fieldGaps.map((g) => {
              const checked = selectedGaps.has(g.id);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => toggleGap(g.id)}
                  className="w-full flex items-start gap-2 text-left p-2 rounded border border-rose-200 bg-rose-50/40 hover:bg-rose-50 text-xs"
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-rose-700 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <div className="font-medium text-[#111827] flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-rose-600" />
                      {g.title}
                    </div>
                    <div className="text-[11px] text-[#6B7280]">
                      Supported by {g.frequency} papers
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="px-4 py-2.5 bg-[#FAFAFA] border-t border-[#E5E7EB] flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() =>
            onApprove(Array.from(selectedPapers), Array.from(selectedGaps))
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#111827] text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
        >
          <Play className="w-3.5 h-3.5" />
          Approve & Synthesize Report
        </button>
      </div>
    </div>
  );
}
