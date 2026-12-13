"use client";

import React, { useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  FileCheck2,
  ExternalLink,
  X,
} from "lucide-react";
import { CitationCheck, KeyTerm, PaperRecord } from "@/types/research";
import { RubricScoreChart } from "../charts/RubricScoreChart";
import { KeyTermText } from "./KeyTermText";
import { cn } from "@/lib/utils";

interface SynthesisReportTabProps {
  report: string;
  citationAudit: CitationCheck[];
  rubricScores: Record<string, number>;
  keyTerms: KeyTerm[];
  papers: PaperRecord[];
}

export function SynthesisReportTab({
  report,
  citationAudit,
  rubricScores,
  keyTerms,
  papers,
}: SynthesisReportTabProps) {
  const [selectedCitation, setSelectedCitation] = useState<CitationCheck | null>(
    null
  );

  const auditMap = useMemo(() => {
    const m = new Map<string, CitationCheck>();
    citationAudit.forEach((c) => m.set(c.ref_id, c));
    return m;
  }, [citationAudit]);

  const citationIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    citationAudit.forEach((c, idx) => m.set(c.ref_id, idx + 1));
    return m;
  }, [citationAudit]);

  const resolveCitationUrl = (c: CitationCheck) => {
    if (c.url) return c.url;
    if (c.doi) return `https://doi.org/${c.doi}`;
    if (c.arxiv_id) return `https://arxiv.org/abs/${c.arxiv_id}`;
    return `https://scholar.google.com/scholar?q=${encodeURIComponent(c.title)}`;
  };

  const renderCitationBadge = (refId: string) => {
    const check = auditMap.get(refId);
    const status = check?.status || "VERIFIED";
    const num = citationIndexMap.get(refId);

    return (
      <button
        type="button"
        onClick={() => check && setSelectedCitation(check)}
        className={cn(
          "inline-flex items-center gap-1 px-2 py-0.5 mx-0.5 rounded-full text-[11px] font-medium border align-baseline transition-colors cursor-pointer",
          status === "VERIFIED" &&
            "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100",
          status === "SUSPICIOUS" &&
            "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100",
          status === "HALLUCINATED" &&
            "bg-rose-50 text-rose-800 border-rose-200 line-through"
        )}
        title={check?.title || refId}
      >
        {status === "VERIFIED" && <CheckCircle2 className="w-2.5 h-2.5" />}
        {status === "SUSPICIOUS" && <AlertTriangle className="w-2.5 h-2.5" />}
        {status === "HALLUCINATED" && <ShieldAlert className="w-2.5 h-2.5" />}
        <span>{num ? `Source ${num}` : refId}</span>
      </button>
    );
  };

  if (!report) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center mb-3 shadow-sm">
          <FileCheck2 className="w-5 h-5 text-[#6B7280]" />
        </div>
        <h3 className="text-sm font-semibold text-[#111827]">
          Synthesis Report Ready
        </h3>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto px-6 py-6 bg-[#FAFAFA]">
      <div className="w-full space-y-6">
        {/* Top Full-Width Rectangular Analytics & Comparison Strip */}
        {(Object.keys(rubricScores).length > 0 || papers.length > 0) && (
          <RubricScoreChart
            scores={rubricScores}
            papers={papers}
            citationAudit={citationAudit}
            keyTerms={keyTerms}
          />
        )}

        {/* Selected Citation Proof Banner (when a citation badge is clicked) */}
        {selectedCitation && (
          <div className="w-full bg-white border border-emerald-200 rounded-lg p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#111827]">
                  {selectedCitation.title}
                </span>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded text-[11px] font-semibold border",
                    selectedCitation.status === "VERIFIED"
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : selectedCitation.status === "SUSPICIOUS"
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : "bg-rose-50 text-rose-700 border-rose-200"
                  )}
                >
                  {selectedCitation.status === "VERIFIED"
                    ? "Verified"
                    : selectedCitation.status === "SUSPICIOUS"
                    ? "Needs Review"
                    : "Removed"}
                </span>
                {selectedCitation.matched_layer && (
                  <span className="text-xs text-[#6B7280]">
                    via {selectedCitation.matched_layer}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <a
                href={resolveCitationUrl(selectedCitation)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-medium hover:bg-indigo-100"
              >
                Verify Source Online <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={() => setSelectedCitation(null)}
                className="p-1 rounded hover:bg-slate-100 text-[#6B7280]"
                aria-label="Close source verification"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Full-Width Well-Formatted & Justified Synthesis Report */}
        <article className="w-full bg-white border border-[#E5E7EB] rounded-lg px-8 py-8 md:px-12 md:py-10 shadow-sm">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1({ children }) {
                return (
                  <h1 className="text-2xl font-bold tracking-tight text-[#111827] pb-4 mb-6 border-b border-[#E5E7EB]">
                    {children}
                  </h1>
                );
              },
              h2({ children }) {
                return (
                  <h2 className="text-lg font-semibold text-[#111827] mt-9 mb-3.5 pt-2">
                    {children}
                  </h2>
                );
              },
              h3({ children }) {
                return (
                  <h3 className="text-base font-semibold text-[#1F2937] mt-6 mb-2.5">
                    {children}
                  </h3>
                );
              },
              p({ children }) {
                return (
                  <p className="text-[15px] leading-[1.8] text-[#374151] text-justify mb-4">
                    <KeyTermText keyTerms={keyTerms}>{children}</KeyTermText>
                  </p>
                );
              },
              ul({ children }) {
                return (
                  <ul className="list-disc pl-6 space-y-3 mb-6">{children}</ul>
                );
              },
              ol({ children }) {
                return (
                  <ol className="list-decimal pl-6 space-y-3 mb-6">
                    {children}
                  </ol>
                );
              },
              li({ children }) {
                return (
                  <li className="text-[15px] leading-[1.75] text-[#374151] text-justify">
                    <KeyTermText keyTerms={keyTerms}>{children}</KeyTermText>
                  </li>
                );
              },
              table({ children }) {
                return (
                  <div className="overflow-x-auto my-6 rounded-lg border border-[#E5E7EB]">
                    <table className="w-full text-left border-collapse">
                      {children}
                    </table>
                  </div>
                );
              },
              thead({ children }) {
                return (
                  <thead className="bg-[#FAFAFA] border-b border-[#E5E7EB]">
                    {children}
                  </thead>
                );
              },
              th({ children }) {
                return (
                  <th className="py-3 px-4 text-xs font-semibold uppercase tracking-wider text-[#4B5563]">
                    {children}
                  </th>
                );
              },
              tbody({ children }) {
                return (
                  <tbody className="divide-y divide-[#E5E7EB]">
                    {children}
                  </tbody>
                );
              },
              tr({ children }) {
                return (
                  <tr className="hover:bg-[#FAFAFA]/80 transition-colors">
                    {children}
                  </tr>
                );
              },
              td({ children }) {
                return (
                  <td className="py-3.5 px-4 text-sm text-[#374151] align-top leading-relaxed">
                    <KeyTermText keyTerms={keyTerms}>{children}</KeyTermText>
                  </td>
                );
              },
              blockquote({ children }) {
                return (
                  <blockquote className="border-l-4 border-indigo-300 pl-4 py-1 my-4 italic text-[#4B5563] bg-slate-50/60 rounded-r">
                    {children}
                  </blockquote>
                );
              },
              strong({ children }) {
                return (
                  <strong className="font-semibold text-[#111827]">
                    {children}
                  </strong>
                );
              },
              code({ children, className }) {
                const text = String(children).trim();
                if (text.startsWith("ref:")) {
                  const refId = text.replace(/^ref:/, "");
                  return renderCitationBadge(refId);
                }
                return (
                  <code
                    className={cn(
                      "px-1.5 py-0.5 rounded bg-slate-100 font-mono text-xs text-slate-800",
                      className
                    )}
                  >
                    {children}
                  </code>
                );
              },
            }}
          >
            {report}
          </ReactMarkdown>
        </article>
      </div>
    </div>
  );
}
