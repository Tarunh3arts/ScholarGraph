"use client";

import React from "react";
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { CitationCheck, KeyTerm, PaperRecord } from "@/types/research";

interface RubricScoreChartProps {
  scores: Record<string, number>;
  papers: PaperRecord[];
  citationAudit: CitationCheck[];
  keyTerms: KeyTerm[];
}

export function RubricScoreChart({
  scores,
  papers,
  citationAudit,
  keyTerms,
}: RubricScoreChartProps) {
  const radarData = [
    { dimension: "Originality", score: scores.originality ?? 0, fullMark: 10 },
    { dimension: "Rigor", score: scores.rigor ?? 0, fullMark: 10 },
    { dimension: "Clarity", score: scores.clarity ?? 0, fullMark: 10 },
    { dimension: "Significance", score: scores.significance ?? 0, fullMark: 10 },
  ];

  const avg = (
    radarData.reduce((acc, d) => acc + d.score, 0) /
    Math.max(radarData.length, 1)
  ).toFixed(1);

  const paperComparisonData = papers
    .filter((p) => p.shortlisted)
    .slice(0, 5)
    .map((p, idx) => ({
      name:
        p.source === "uploaded_pdf"
          ? `PDF ${idx + 1}`
          : p.title.split(/\s+/).slice(0, 2).join(" ").slice(0, 14),
      fullTitle: p.title,
      "Initial Score": Math.round(p.pass1_score ?? 0),
      "Evidence Depth": Math.round(p.pass2_score ?? 0),
    }));

  const verifiedCount = citationAudit.filter(
    (c) => c.status === "VERIFIED"
  ).length;
  const suspiciousCount = citationAudit.filter(
    (c) => c.status === "SUSPICIOUS"
  ).length;
  const strippedCount = citationAudit.filter(
    (c) => c.status === "HALLUCINATED"
  ).length;
  const uploadedCount = papers.filter(
    (p) => p.source === "uploaded_pdf"
  ).length;
  const externalCount = papers.filter(
    (p) => p.source !== "uploaded_pdf" && p.shortlisted
  ).length;
  const verificationPct =
    citationAudit.length > 0
      ? Math.round((verifiedCount / citationAudit.length) * 100)
      : 100;

  return (
    <div className="w-full bg-white border border-[#E5E7EB] rounded-lg p-5 shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        {/* Column 1: 4-Dimension Rubric Radar + Bars */}
        <div className="lg:col-span-4 lg:border-r lg:border-[#E5E7EB] lg:pr-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
              Quality Rubric
            </h3>
            <div>
              <span className="text-lg font-bold text-[#111827]">{avg}</span>
              <span className="text-xs text-[#6B7280]"> / 10</span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-3 items-center">
            <div className="col-span-6 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart
                  cx="50%"
                  cy="50%"
                  outerRadius="68%"
                  data={radarData}
                >
                  <PolarGrid stroke="#E5E7EB" />
                  <PolarAngleAxis
                    dataKey="dimension"
                    tick={{ fill: "#4B5563", fontSize: 10, fontWeight: 500 }}
                  />
                  <PolarRadiusAxis
                    angle={30}
                    domain={[0, 10]}
                    tick={false}
                    axisLine={false}
                  />
                  <Radar
                    name="Score"
                    dataKey="score"
                    stroke="#111827"
                    fill="#111827"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E5E7EB",
                      borderRadius: "6px",
                      fontSize: "12px",
                    }}
                  />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="col-span-6 space-y-2">
              {radarData.map((item) => (
                <div key={item.dimension} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#4B5563]">{item.dimension}</span>
                    <span className="font-semibold text-[#111827]">
                      {item.score.toFixed(1)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-[#F3F4F6] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#111827] rounded-full"
                      style={{ width: `${(item.score / 10) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Column 2: Comparative Paper Relevance & Evidence Depth */}
        <div className="lg:col-span-5 lg:border-r lg:border-[#E5E7EB] lg:pr-6 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
              Corpus Score Comparison
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-[#6B7280]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-[#94A3B8]" />
                Initial
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-[#111827]" />
                Evidence Depth
              </span>
            </div>
          </div>

          <div className="h-40 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={paperComparisonData}
                margin={{ top: 6, right: 8, left: -22, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#F3F4F6"
                />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#6B7280", fontSize: 10 }}
                  axisLine={{ stroke: "#E5E7EB" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fill: "#6B7280", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#E5E7EB",
                    borderRadius: "6px",
                    fontSize: "12px",
                  }}
                />
                <Bar
                  dataKey="Initial Score"
                  fill="#CBD5E1"
                  radius={[3, 3, 0, 0]}
                  barSize={14}
                />
                <Bar
                  dataKey="Evidence Depth"
                  fill="#111827"
                  radius={[3, 3, 0, 0]}
                  barSize={14}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Column 3: Verification & Corpus Coverage Summary */}
        <div className="lg:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#374151]">
            Verification & Coverage
          </h3>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E7EB]">
              <div className="text-[11px] text-[#6B7280]">Uploaded PDFs</div>
              <div className="text-base font-bold text-[#111827]">
                {uploadedCount}
              </div>
            </div>
            <div className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E7EB]">
              <div className="text-[11px] text-[#6B7280]">Comparative Works</div>
              <div className="text-base font-bold text-[#111827]">
                {externalCount}
              </div>
            </div>
            <div className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E7EB]">
              <div className="text-[11px] text-[#6B7280]">Verified Sources</div>
              <div className="text-base font-bold text-emerald-700">
                {verifiedCount} / {citationAudit.length}
              </div>
            </div>
            <div className="p-2.5 rounded-md bg-[#FAFAFA] border border-[#E5E7EB]">
              <div className="text-[11px] text-[#6B7280]">Key Terms</div>
              <div className="text-base font-bold text-indigo-700">
                {keyTerms.length}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-[#6B7280]">
              <span>Citation Verification Rate</span>
              <span className="font-semibold text-[#111827]">
                {verificationPct}%
              </span>
            </div>
            <div className="h-2 w-full bg-[#F3F4F6] rounded-full overflow-hidden flex">
              {verifiedCount > 0 && (
                <div
                  className="bg-emerald-500 h-full"
                  style={{
                    width: `${(verifiedCount / Math.max(citationAudit.length, 1)) * 100}%`,
                  }}
                />
              )}
              {suspiciousCount > 0 && (
                <div
                  className="bg-amber-400 h-full"
                  style={{
                    width: `${(suspiciousCount / Math.max(citationAudit.length, 1)) * 100}%`,
                  }}
                />
              )}
              {strippedCount > 0 && (
                <div
                  className="bg-rose-500 h-full"
                  style={{
                    width: `${(strippedCount / Math.max(citationAudit.length, 1)) * 100}%`,
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
