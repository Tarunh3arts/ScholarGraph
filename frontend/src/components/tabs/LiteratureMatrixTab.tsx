"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowUpDown,
  Code2,
  ExternalLink,
  BookOpen,
  FileText,
  Quote,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { PaperRecord } from "@/types/research";
import { cn } from "@/lib/utils";

interface LiteratureMatrixTabProps {
  papers: PaperRecord[];
}

type SortField = "pass1_score" | "pass2_score" | "year";

function getPaperUrl(p: PaperRecord): string {
  if (p.url) return p.url;
  if (p.doi) return `https://doi.org/${p.doi}`;
  if (p.arxiv_id) return `https://arxiv.org/abs/${p.arxiv_id}`;
  return `https://scholar.google.com/scholar?q=${encodeURIComponent(p.title)}`;
}

export function LiteratureMatrixTab({ papers }: LiteratureMatrixTabProps) {
  const [sortBy, setSortBy] = useState<SortField>("pass2_score");
  const [sortAsc, setSortAsc] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const sortedPapers = useMemo(() => {
    return [...papers].sort((a, b) => {
      const aUp = a.source === "uploaded_pdf" ? 1 : 0;
      const bUp = b.source === "uploaded_pdf" ? 1 : 0;
      if (aUp !== bUp) return bUp - aUp;

      const va = a[sortBy] ?? 0;
      const vb = b[sortBy] ?? 0;
      return sortAsc ? va - vb : vb - va;
    });
  }, [papers, sortBy, sortAsc]);

  const toggleSort = (field: SortField) => {
    if (sortBy === field) setSortAsc(!sortAsc);
    else {
      setSortBy(field);
      setSortAsc(false);
    }
  };

  if (papers.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center">
        <div className="w-12 h-12 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center mb-3 shadow-sm">
          <BookOpen className="w-5 h-5 text-[#6B7280]" />
        </div>
        <h3 className="text-sm font-semibold text-[#111827]">
          Evidence Matrix Empty
        </h3>
        <p className="text-xs text-[#6B7280] max-w-sm mt-1">
          Uploaded documents and retrieved comparative literature will appear
          here with extracted problems, methods, metrics, and verifiable
          links.
        </p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-6 bg-[#FAFAFA]">
      <div className="w-full bg-white border border-[#E5E7EB] rounded-lg shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E5E7EB] flex items-center justify-between bg-[#FAFAFA]">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
            Structured Research Evidence Matrix ({papers.length} papers)
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] bg-[#FAFAFA]">
                <th className="py-2.5 px-4 w-[24%]">Paper & Verification Link</th>
                <th className="py-2.5 px-3 w-[22%]">Core Research Problem</th>
                <th className="py-2.5 px-3 w-[20%]">Methods & Components</th>
                <th className="py-2.5 px-3 w-[18%]">Benchmarks & Results</th>
                <th className="py-2.5 px-3 w-[16%]">
                  <button
                    onClick={() => toggleSort("pass2_score")}
                    className="inline-flex items-center gap-1 hover:text-[#111827]"
                  >
                    Relevance <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-xs align-top">
              {sortedPapers.map((p) => {
                const isExpanded = expandedId === p.id;
                const isUploaded = p.source === "uploaded_pdf";
                const paperUrl = getPaperUrl(p);
                return (
                  <React.Fragment key={p.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : p.id)}
                      className={cn(
                        "hover:bg-[#F9FAFB] cursor-pointer transition-colors",
                        isUploaded && "bg-indigo-50/20"
                      )}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-start gap-1.5">
                          {isExpanded ? (
                            <ChevronDown className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                          )}
                          <div>
                            <div className="font-semibold text-[#111827] leading-snug">
                              {p.title}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B7280]">
                              {isUploaded && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-medium">
                                  <FileText className="w-2.5 h-2.5" />
                                  Uploaded PDF
                                </span>
                              )}
                              <span>{p.venue}</span>
                              <span>•</span>
                              <span>{p.year}</span>
                            </div>
                            <a
                              href={paperUrl}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:underline"
                            >
                              Verify Source <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-xs text-[#374151] leading-relaxed">
                        {p.core_problem ? (
                          <span className="line-clamp-3">{p.core_problem}</span>
                        ) : (
                          <span className="text-[#9CA3AF] line-clamp-3">
                            {p.abstract}
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-3 space-y-1">
                        {(p.extracted_methods || []).map((m, i) => (
                          <div
                            key={i}
                            className="inline-block mr-1 mb-1 px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-medium"
                          >
                            {m}
                          </div>
                        ))}
                        {(p.extracted_modules || []).map((mod, i) => (
                          <div
                            key={i}
                            className="inline-block mr-1 mb-1 px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[11px]"
                          >
                            {mod}
                          </div>
                        ))}
                      </td>

                      <td className="py-3 px-3 space-y-1">
                        <div className="flex flex-wrap gap-1">
                          {(p.extracted_benchmarks || []).map((b, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-medium"
                            >
                              {b}
                            </span>
                          ))}
                        </div>
                        {p.metric_vectors &&
                          Object.entries(p.metric_vectors).map(([k, v]) => (
                            <div
                              key={k}
                              className="text-[11px] text-[#374151]"
                            >
                              <span className="text-[#6B7280]">{k}:</span>{" "}
                              <span className="font-medium">{v}</span>
                            </div>
                          ))}
                      </td>

                      <td className="py-3 px-3 space-y-1.5">
                        <div
                          className={cn(
                            "inline-flex items-baseline gap-0.5 px-2 py-0.5 rounded text-xs font-bold border",
                            (p.pass2_score ?? 0) >= 75
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : (p.pass2_score ?? 0) >= 55
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          )}
                        >
                          {p.pass2_score?.toFixed(1)}
                          <span className="text-[10px] font-normal opacity-80">
                            / 100
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded text-[11px] font-medium",
                              p.shortlisted
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-slate-100 text-slate-600"
                            )}
                          >
                            {p.shortlisted ? "Included" : "Filtered"}
                          </span>
                          {p.has_code && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] text-emerald-700 font-medium">
                              <Code2 className="w-3 h-3" /> Code
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-[#FAFAFA]">
                        <td colSpan={5} className="px-6 py-4 space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-2">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                                Abstract & Authors
                              </div>
                              <div className="text-xs font-medium text-[#111827]">
                                {p.authors?.join(", ") || "Unknown authors"}
                              </div>
                              <p className="text-xs text-[#4B5563] leading-relaxed text-justify">
                                {p.abstract}
                              </p>
                              <a
                                href={paperUrl}
                                target="_blank"
                                rel="noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline pt-1"
                              >
                                Open & Verify Source <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>

                            <div className="space-y-2">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                                Verbatim Evidence & Limitations
                              </div>
                              {(p.evidence_spans || []).length > 0 ? (
                                <div className="space-y-1.5">
                                  {(p.evidence_spans || []).map((sp, idx) => (
                                    <div
                                      key={idx}
                                      className="p-2.5 rounded bg-white border border-[#E5E7EB] text-xs text-[#374151]"
                                    >
                                      <span className="text-[11px] font-medium text-indigo-700 mr-1.5 capitalize">
                                        Page {sp.page || 1} ({sp.section || "excerpt"}):
                                      </span>
                                      <Quote className="w-3 h-3 inline text-[#9CA3AF] mr-1" />
                                      <span className="italic">{sp.quote}</span>
                                    </div>
                                  ))}
                                </div>
                              ) : (
                                (p.evidence_quotes || []).map((q, idx) => (
                                  <div
                                    key={idx}
                                    className="p-2.5 rounded bg-white border border-[#E5E7EB] text-xs italic text-[#374151]"
                                  >
                                    {q}
                                  </div>
                                ))
                              )}
                              {(p.strengths || []).length > 0 && (
                                <div className="pt-2 space-y-1">
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                                    Key Strengths
                                  </div>
                                  {(p.strengths || []).map((st, i) => (
                                    <div
                                      key={i}
                                      className="text-xs text-emerald-900 bg-emerald-50/70 border border-emerald-200 rounded px-2.5 py-1.5"
                                    >
                                      + {st}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {((p.weaknesses || []).length > 0 || (p.extracted_limitations || []).length > 0) && (
                                <div className="pt-1.5 space-y-1">
                                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                                    Identified Weaknesses & Limitations
                                  </div>
                                  {(p.weaknesses || p.extracted_limitations || []).map(
                                    (wk, i) => (
                                      <div
                                        key={i}
                                        className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded px-2.5 py-1.5"
                                      >
                                        − {wk}
                                      </div>
                                    )
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
