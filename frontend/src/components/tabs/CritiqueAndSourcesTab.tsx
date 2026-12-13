"use client";

import React from "react";
import {
  Lightbulb,
  Wrench,
  ShieldAlert,
  CheckCircle2,
  AlertCircle,
  XCircle,
  RefreshCw,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import {
  CitationCheck,
  CompressedState,
  DebateTurn,
} from "@/types/research";
import { cn } from "@/lib/utils";

interface CritiqueAndSourcesTabProps {
  debateTranscript: DebateTurn[];
  researchState: CompressedState;
  citationAudit: CitationCheck[];
  refineQuery?: string | null;
}

const AGENT_STYLES: Record<
  DebateTurn["agent"],
  {
    border: string;
    bg: string;
    badge: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  Innovator: {
    border: "border-t-indigo-500",
    bg: "bg-indigo-50/25",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    subtitle: "Novelty & Synthesis",
    icon: Lightbulb,
  },
  Pragmatist: {
    border: "border-t-emerald-500",
    bg: "bg-emerald-50/25",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    subtitle: "Feasibility & Cost",
    icon: Wrench,
  },
  Contrarian: {
    border: "border-t-rose-500",
    bg: "bg-rose-50/25",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    subtitle: "Risks & Gaps",
    icon: ShieldAlert,
  },
};

function getCitationLink(c: CitationCheck): string {
  if (c.url) return c.url;
  if (c.doi) return `https://doi.org/${c.doi}`;
  if (c.arxiv_id) return `https://arxiv.org/abs/${c.arxiv_id}`;
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(c.title)}`;
}

export function CritiqueAndSourcesTab({
  debateTranscript,
  researchState,
  citationAudit,
  refineQuery,
}: CritiqueAndSourcesTabProps) {
  const conf = researchState?.confidence_score ?? 0;
  const isRefine = conf > 0 && conf < 80;
  const verifiedCount = citationAudit.filter(
    (c) => c.status === "VERIFIED"
  ).length;

  return (
    <div className="h-full overflow-y-auto px-6 py-6 bg-[#FAFAFA]">
      <div className="w-full space-y-6">
        {/* 1. Multi-Perspective Peer Critique — Full-Width Horizontal Rectangle */}
        <section className="w-full bg-white border border-[#E5E7EB] rounded-lg p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111827]">
              Multi-Perspective Peer Critique
            </h3>
            {debateTranscript.length > 0 && (
              <span className="text-xs text-[#6B7280]">
                {debateTranscript.length} evaluations
              </span>
            )}
          </div>

          {debateTranscript.length === 0 ? (
            <p className="text-xs text-[#9CA3AF]">
              No critique data generated yet.
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {debateTranscript.map((turn, idx) => {
                const style =
                  AGENT_STYLES[turn.agent] || AGENT_STYLES.Innovator;
                const Icon = style.icon;
                return (
                  <div
                    key={idx}
                    className={cn(
                      "rounded-lg border border-[#E5E7EB] border-t-4 p-4 flex flex-col justify-between space-y-3",
                      style.border,
                      style.bg
                    )}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold border",
                            style.badge
                          )}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {turn.agent}
                        </span>
                        <span className="text-[11px] text-[#6B7280]">
                          {style.subtitle}
                        </span>
                      </div>
                      <div className="text-sm font-semibold text-[#111827] leading-snug">
                        {turn.headline}
                      </div>
                      <p className="text-xs text-[#374151] leading-relaxed text-justify">
                        {turn.argument}
                      </p>
                    </div>

                    {turn.flagged_risks?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#E5E7EB]/70">
                        {turn.flagged_risks.map((risk, rIdx) => (
                          <span
                            key={rIdx}
                            className="text-[11px] px-2 py-0.5 rounded bg-white border border-[#E5E7EB] text-[#4B5563]"
                          >
                            {risk}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. Research Confidence & Evidence Checklist — Full-Width Horizontal Rectangle */}
        <section className="w-full bg-white border border-[#E5E7EB] rounded-lg p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111827]">
              Research Confidence & Evidence Checklist
            </h3>
            <span className="text-lg font-bold text-[#111827]">{conf}%</span>
          </div>

          <div className="space-y-2">
            <div className="h-2 w-full bg-[#F3F4F6] rounded-full overflow-hidden">
              <div
                className={cn(
                  "h-full transition-all duration-500 rounded-full",
                  conf >= 80
                    ? "bg-emerald-500"
                    : conf > 0
                    ? "bg-amber-500"
                    : "bg-slate-300"
                )}
                style={{ width: `${conf}%` }}
              />
            </div>
            {(isRefine || refineQuery) && (
              <div className="flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded px-3 py-1.5">
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Follow-up search:{" "}
                  {refineQuery || "Gathering additional comparative studies"}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-1">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#374151]">
                Corroborated Findings (
                {researchState?.verified_findings?.length || 0})
              </div>
              {researchState?.verified_findings?.length ? (
                <ul className="space-y-1.5">
                  {researchState.verified_findings.map((vf, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs text-[#374151] p-2.5 rounded bg-[#FAFAFA] border border-[#E5E7EB]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{vf.finding}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#9CA3AF]">None recorded.</p>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#374151]">
                Open Questions (
                {researchState?.unresolved_constraints?.length || 0})
              </div>
              {researchState?.unresolved_constraints?.length > 0 ? (
                <ul className="space-y-1.5">
                  {researchState.unresolved_constraints.map((c, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50/60 border border-amber-200 rounded p-2.5"
                    >
                      <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>{c}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#9CA3AF]">
                  No unresolved questions flagged.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#374151]">
                Excluded Lower-Relevance Papers (
                {researchState?.rejected_candidates?.length || 0})
              </div>
              {researchState?.rejected_candidates?.length > 0 ? (
                <ul className="space-y-1.5">
                  {researchState.rejected_candidates.map((rc, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs text-[#6B7280] p-2.5 rounded bg-[#FAFAFA] border border-[#E5E7EB]"
                    >
                      <XCircle className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        <span className="font-medium text-[#374151]">
                          {rc.title}:
                        </span>{" "}
                        {rc.reason}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#9CA3AF]">No papers excluded.</p>
              )}
            </div>
          </div>
        </section>

        {/* 3. Verified Sources & Citation Ledger — Full-Width Horizontal Rectangle */}
        <section className="w-full bg-white border border-[#E5E7EB] rounded-lg p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#111827] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Verified Sources & Citation Ledger
            </h3>
            {citationAudit.length > 0 && (
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                {verifiedCount} / {citationAudit.length} Verified
              </span>
            )}
          </div>

          {citationAudit.length === 0 ? (
            <p className="text-xs text-[#9CA3AF]">No sources audited yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {citationAudit.map((c, idx) => {
                const link = getCitationLink(c);
                return (
                  <div
                    key={idx}
                    className="p-3.5 rounded-lg border border-[#E5E7EB] bg-[#FAFAFA] flex flex-col justify-between space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-[#111827] leading-snug">
                        {c.title}
                      </div>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded text-[10px] font-semibold border shrink-0",
                          c.status === "VERIFIED" &&
                            "bg-emerald-50 text-emerald-700 border-emerald-200",
                          c.status === "SUSPICIOUS" &&
                            "bg-amber-50 text-amber-700 border-amber-200",
                          c.status === "HALLUCINATED" &&
                            "bg-rose-50 text-rose-700 border-rose-200"
                        )}
                      >
                        {c.status === "VERIFIED"
                          ? "Verified"
                          : c.status === "SUSPICIOUS"
                          ? "Needs Review"
                          : "Removed"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B7280] pt-1 border-t border-[#E5E7EB]/70">
                      <span className="truncate">
                        {c.matched_layer
                          ? `Confirmed via ${c.matched_layer}`
                          : `Checked: ${c.layers_checked.join(", ")}`}
                      </span>

                      <a
                        href={link}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline shrink-0"
                      >
                        Verify Source <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
