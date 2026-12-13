"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Search, Check, ArrowUpRight, FileText } from "lucide-react";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function HeroEditorialPlate() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
      className="relative w-full max-w-[440px] mx-auto lg:ml-auto"
    >
      {/* Tall Vertical Monochrome Plate echoing editorial portrait */}
      <div className="relative h-[470px] w-full bg-[#F5F5F5] border border-[#D4D4D4] overflow-hidden p-6 flex flex-col justify-between shadow-sm">
        {/* Subtle retro architectural grid */}
        <div
          className="absolute inset-0 pointer-events-none opacity-45"
          style={{
            backgroundImage:
              "linear-gradient(to right, #E5E5E5 1px, transparent 1px), linear-gradient(to bottom, #E5E5E5 1px, transparent 1px)",
            backgroundSize: "36px 36px",
          }}
        />

        {/* Animated scanning hairline */}
        <motion.div
          animate={{ y: ["-10%", "110%"] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: "linear" }}
          className="absolute left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#111111]/40 to-transparent pointer-events-none z-10"
        />

        {/* Top Plate Header */}
        <div className="relative z-10 flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-[#525252] font-editorial border-b border-[#D4D4D4] pb-3">
          <span>FIG. 01 — WORLD MODEL</span>
          <span>LIVE SYNTHESIS</span>
        </div>

        {/* Animated Monochrome Graph Preview */}
        <div className="relative z-10 flex-1 flex flex-col justify-center py-4">
          <svg
            viewBox="0 0 360 250"
            className="w-full h-full overflow-visible"
            aria-label="Knowledge graph animation"
          >
            {/* Animated Bezier Paths */}
            <motion.path
              d="M 110 55 C 165 55, 175 45, 225 45"
              fill="none"
              stroke="#111111"
              strokeWidth="1.25"
              strokeDasharray="220"
              initial={{ strokeDashoffset: 220, opacity: 0 }}
              animate={{ strokeDashoffset: 0, opacity: 1 }}
              transition={{ duration: 1.1, delay: 0.4, ease: EASE }}
            />
            <motion.path
              d="M 110 55 C 165 55, 175 125, 225 125"
              fill="none"
              stroke="#737373"
              strokeWidth="1.1"
              strokeDasharray="4 4"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.9, delay: 0.65, ease: EASE }}
            />
            <motion.path
              d="M 110 185 C 165 185, 175 125, 225 125"
              fill="none"
              stroke="#111111"
              strokeWidth="1.25"
              strokeDasharray="220"
              initial={{ strokeDashoffset: 220, opacity: 0 }}
              animate={{ strokeDashoffset: 0, opacity: 1 }}
              transition={{ duration: 1.1, delay: 0.75, ease: EASE }}
            />
            <motion.path
              d="M 110 185 C 165 185, 175 205, 225 205"
              fill="none"
              stroke="#404040"
              strokeWidth="1.25"
              strokeDasharray="220"
              initial={{ strokeDashoffset: 220, opacity: 0 }}
              animate={{ strokeDashoffset: 0, opacity: 1 }}
              transition={{ duration: 1.1, delay: 0.9, ease: EASE }}
            />

            {/* Left Column Nodes: Papers */}
            <motion.g
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.25, ease: EASE }}
            >
              <rect
                x="6"
                y="26"
                width="104"
                height="56"
                rx="4"
                fill="#FFFFFF"
                stroke="#111111"
                strokeWidth="1.2"
              />
              <text x="16" y="46" fontSize="8" fill="#737373" letterSpacing="1">
                UPLOADED PDF
              </text>
              <text x="16" y="62" fontSize="10" fill="#0A0A0A" fontWeight="500">
                Primary Study
              </text>
              <text x="16" y="74" fontSize="8" fill="#525252">
                14 pages read
              </text>
            </motion.g>

            <motion.g
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.45, ease: EASE }}
            >
              <rect
                x="6"
                y="156"
                width="104"
                height="56"
                rx="4"
                fill="#FFFFFF"
                stroke="#A3A3A3"
                strokeWidth="1"
              />
              <text x="16" y="176" fontSize="8" fill="#737373" letterSpacing="1">
                COMPARATIVE
              </text>
              <text x="16" y="192" fontSize="10" fill="#0A0A0A" fontWeight="500">
                Prior Baseline
              </text>
              <text x="16" y="204" fontSize="8" fill="#525252">
                DOI Verified
              </text>
            </motion.g>

            {/* Right Column Nodes: Method, Benchmark, Recurring Gap */}
            <motion.g
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.65, ease: EASE }}
            >
              <rect
                x="225"
                y="18"
                width="126"
                height="52"
                rx="4"
                fill="#FFFFFF"
                stroke="#111111"
                strokeWidth="1.2"
              />
              <text x="235" y="36" fontSize="8" fill="#737373" letterSpacing="1">
                METHOD
              </text>
              <text x="235" y="52" fontSize="10" fill="#0A0A0A" fontWeight="500">
                Sparse Attention
              </text>
            </motion.g>

            <motion.g
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 0.85, ease: EASE }}
            >
              <rect
                x="225"
                y="98"
                width="126"
                height="52"
                rx="4"
                fill="#FFFFFF"
                stroke="#111111"
                strokeWidth="1.2"
              />
              <text x="235" y="116" fontSize="8" fill="#737373" letterSpacing="1">
                BENCHMARK
              </text>
              <text x="235" y="132" fontSize="10" fill="#0A0A0A" fontWeight="500">
                88.4% Accuracy
              </text>
            </motion.g>

            <motion.g
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.6, delay: 1.05, ease: EASE }}
            >
              <rect
                x="225"
                y="178"
                width="126"
                height="54"
                rx="4"
                fill="#111111"
                stroke="#111111"
                strokeWidth="1.2"
              />
              <text x="235" y="196" fontSize="8" fill="#A3A3A3" letterSpacing="1">
                RECURRING GAP
              </text>
              <text x="235" y="213" fontSize="10" fill="#FFFFFF" fontWeight="500">
                Latency Overhead
              </text>
            </motion.g>
          </svg>
        </div>

        {/* Bottom Plate Caption */}
        <div className="relative z-10 flex items-center justify-between pt-3 border-t border-[#D4D4D4] text-[10px] tracking-[0.18em] uppercase text-[#525252] font-editorial">
          <span>CORROBORATED CLAIMS</span>
          <span className="text-[#0A0A0A]">4-LAYER AUDIT</span>
        </div>
      </div>
    </motion.div>
  );
}

export function FeatureShowcase() {
  const [termHovered, setTermHovered] = useState(false);

  return (
    <section id="features" className="border-t border-[#E5E5E5] bg-white">
      <div className="max-w-7xl mx-auto px-6 md:px-10 py-24 space-y-24">
        {/* Section Heading */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.7, ease: EASE }}
          className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#E5E7EB] pb-8"
        >
          <div className="space-y-2">
            <div className="text-[11px] tracking-[0.22em] uppercase text-[#737373] font-editorial">
              ARCHITECTURE & CAPABILITIES
            </div>
            <h2 className="font-runiga text-3xl md:text-4xl text-[#0A0A0A] tracking-tight">
              Built for Rigorous Scholarship.
            </h2>
          </div>
          <p className="font-editorial text-sm text-[#525252] max-w-md leading-relaxed">
            Every claim, metric, and limitation is traced back to the exact
            page of your uploaded manuscript and cross-checked against external
            literature.
          </p>
        </motion.div>

        {/* Feature 01 & 02 Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          {/* 01: Full-Document PDF Reader */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="border border-[#E5E5E5] bg-[#FAFAFA] p-8 flex flex-col justify-between space-y-8"
          >
            <div className="space-y-2">
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#737373] font-editorial">
                01 / FULL-PAGE DOCUMENT PARSING
              </div>
              <h3 className="font-runiga text-2xl text-[#0A0A0A]">
                Reads Every Page, Section & Quote
              </h3>
              <p className="font-editorial text-sm text-[#525252] leading-relaxed">
                Segments manuscripts into Abstract, Methodology, Results, and
                Limitations while extracting verbatim page-numbered evidence and
                quantitative numbers.
              </p>
            </div>

            {/* Animated Document Scanning Visual */}
            <div className="relative bg-white border border-[#D4D4D4] p-5 space-y-3 overflow-hidden">
              <motion.div
                animate={{ y: ["-10%", "120%"] }}
                transition={{ duration: 3.8, repeat: Infinity, ease: "linear" }}
                className="absolute left-0 right-0 h-6 bg-gradient-to-b from-transparent via-[#111111]/5 to-transparent pointer-events-none"
              />
              <div className="flex items-center justify-between text-[11px] font-editorial text-[#525252] border-b border-[#E5E5E5] pb-2">
                <span className="inline-flex items-center gap-1.5 text-[#0A0A0A]">
                  <FileText className="w-3.5 h-3.5" />
                  manuscript.pdf
                </span>
                <span>14 Pages Segmented</span>
              </div>

              {[
                { sec: "METHODOLOGY", pg: "p. 04", txt: "Hierarchical Memory Router prunes low-salience tokens" },
                { sec: "RESULTS", pg: "p. 08", txt: "Achieves 88.4% accuracy with 42.0% latency reduction" },
                { sec: "LIMITATIONS", pg: "p. 11", txt: "Degrades when domain shift exceeds 30% unseen terms" },
              ].map((row, idx) => (
                <motion.div
                  key={row.sec}
                  initial={{ opacity: 0.45, x: -6 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.2 + idx * 0.2, duration: 0.5 }}
                  className="flex items-start justify-between gap-3 p-2.5 bg-[#FAFAFA] border border-[#E5E5E5] text-xs font-editorial"
                >
                  <div>
                    <div className="text-[10px] tracking-[0.15em] text-[#737373]">
                      {row.sec}
                    </div>
                    <div className="text-[#111111] mt-0.5">{row.txt}</div>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.5 border border-[#D4D4D4] bg-white text-[#525252] shrink-0">
                    {row.pg}
                  </span>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* 02: Swimlane Knowledge Graph + Spotlight Zoom */}
          <motion.div
            id="pipeline"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
            className="border border-[#E5E5E5] bg-[#FAFAFA] p-8 flex flex-col justify-between space-y-8"
          >
            <div className="space-y-2">
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#737373] font-editorial">
                02 / SEMANTIC SWIMLANE GRAPH
              </div>
              <h3 className="font-runiga text-2xl text-[#0A0A0A]">
                Structured Maps with Spotlight Zoom
              </h3>
              <p className="font-editorial text-sm text-[#525252] leading-relaxed">
                Organizes Papers, Methods, Benchmarks, and Recurring Gaps into
                four readable lanes. Click the magnifying glass on any block to
                isolate and zoom into its connected evidence path.
              </p>
            </div>

            {/* Animated Spotlight Zoom Visual */}
            <div className="relative bg-white border border-[#D4D4D4] p-5 h-56 flex items-center justify-between gap-4 overflow-hidden">
              <div className="space-y-3 w-2/5">
                <div className="p-2.5 border border-[#111111] bg-[#FAFAFA] text-xs font-editorial relative">
                  <div className="text-[9px] tracking-[0.15em] text-[#737373]">
                    PAPER 01
                  </div>
                  <div className="text-[#0A0A0A]">Adaptive Sparse Graph</div>
                </div>
                <motion.div
                  animate={{ opacity: [0.35, 0.2, 0.35] }}
                  transition={{ duration: 3.2, repeat: Infinity }}
                  className="p-2.5 border border-dashed border-[#D4D4D4] text-xs font-editorial"
                >
                  <div className="text-[9px] tracking-[0.15em] text-[#A3A3A3]">
                    PAPER 02
                  </div>
                  <div className="text-[#737373]">Unrelated Node</div>
                </motion.div>
              </div>

              <div className="flex-1 flex flex-col items-center">
                <div className="w-full h-px bg-[#111111]" />
                <span className="text-[10px] font-editorial px-2 py-0.5 border border-[#D4D4D4] bg-white text-[#525252] -mt-2.5">
                  evaluated on
                </span>
              </div>

              <motion.div
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
                className="relative w-2/5 p-3 border-2 border-[#111111] bg-white shadow-sm text-xs font-editorial"
              >
                <motion.div
                  animate={{ scale: [0.95, 1.15, 0.95] }}
                  transition={{ duration: 2.2, repeat: Infinity }}
                  className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-[#0A0A0A] text-white flex items-center justify-center"
                >
                  <Search className="w-3 h-3" />
                </motion.div>
                <div className="text-[9px] tracking-[0.15em] text-[#737373]">
                  BENCHMARK
                </div>
                <div className="text-[#0A0A0A] mt-0.5">HotpotQA & GSM8K</div>
                <div className="text-[10px] text-[#525252] mt-1">
                  Spotlight Isolated
                </div>
              </motion.div>
            </div>
          </motion.div>

          {/* 03: Strict Peer-Review Scoring & Multi-Perspective Critique */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, ease: EASE }}
            className="border border-[#E5E5E5] bg-[#FAFAFA] p-8 flex flex-col justify-between space-y-8"
          >
            <div className="space-y-2">
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#737373] font-editorial">
                03 / STRICT PEER REVIEW & CRITIQUE
              </div>
              <h3 className="font-runiga text-2xl text-[#0A0A0A]">
                Uncovers Real Strengths & Flaws
              </h3>
              <p className="font-editorial text-sm text-[#525252] leading-relaxed">
                Three critical lenses—Innovator, Pragmatist, and
                Contrarian—audit ablations, missing baselines, statistical
                rigor, and reproducibility without score inflation.
              </p>
            </div>

            <div className="bg-white border border-[#D4D4D4] p-5 space-y-4">
              {[
                {
                  title: "Multi-Benchmark + Ablation Study",
                  score: 86,
                  tag: "Strong Evidence",
                },
                {
                  title: "Abstract-Only Preprint (No Code)",
                  score: 38,
                  tag: "Missing Baselines",
                },
              ].map((item, idx) => (
                <div key={item.title} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-editorial">
                    <span className="text-[#0A0A0A]">{item.title}</span>
                    <span className="text-[#525252]">
                      {item.tag} ·{" "}
                      <strong className="text-[#0A0A0A] font-normal">
                        {item.score}/100
                      </strong>
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#F4F4F5] overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${item.score}%` }}
                      viewport={{ once: true }}
                      transition={{
                        duration: 1.0,
                        delay: 0.2 + idx * 0.2,
                        ease: EASE,
                      }}
                      className={
                        idx === 0 ? "h-full bg-[#0A0A0A]" : "h-full bg-[#A3A3A3]"
                      }
                    />
                  </div>
                </div>
              ))}

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E5E5E5] text-[11px] font-editorial">
                <div className="p-2 bg-[#FAFAFA] border border-[#E5E5E5]">
                  <div className="text-[#737373] text-[9px] tracking-[0.14em]">
                    INNOVATOR
                  </div>
                  <div className="text-[#111111] mt-0.5">Novel Routing</div>
                </div>
                <div className="p-2 bg-[#FAFAFA] border border-[#E5E5E5]">
                  <div className="text-[#737373] text-[9px] tracking-[0.14em]">
                    PRAGMATIST
                  </div>
                  <div className="text-[#111111] mt-0.5">Compute Cost</div>
                </div>
                <div className="p-2 bg-[#FAFAFA] border border-[#E5E5E5]">
                  <div className="text-[#737373] text-[9px] tracking-[0.14em]">
                    CONTRARIAN
                  </div>
                  <div className="text-[#111111] mt-0.5">Domain Shift</div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* 04: 4-Layer Citation Audit & Wikipedia-Style Key Terms */}
          <motion.div
            id="verification"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.7, delay: 0.1, ease: EASE }}
            className="border border-[#E5E5E5] bg-[#FAFAFA] p-8 flex flex-col justify-between space-y-8"
          >
            <div className="space-y-2">
              <div className="text-[11px] tracking-[0.2em] uppercase text-[#737373] font-editorial">
                04 / SOURCE AUDIT & TERM DEFINITIONS
              </div>
              <h3 className="font-runiga text-2xl text-[#0A0A0A]">
                Verified Citations & Instant Glossary
              </h3>
              <p className="font-editorial text-sm text-[#525252] leading-relaxed">
                Cross-examines every reference across four academic indexes with
                direct verification links, while defining key technical terms on
                hover inside the final report.
              </p>
            </div>

            <div className="bg-white border border-[#D4D4D4] p-5 space-y-4">
              {/* 4-Layer Check Strip */}
              <div className="grid grid-cols-4 gap-2 text-[10px] font-editorial">
                {["CrossRef", "OpenAlex", "arXiv", "Semantic S2"].map(
                  (layer, i) => (
                    <motion.div
                      key={layer}
                      initial={{ opacity: 0.35 }}
                      whileInView={{ opacity: 1 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.25 + i * 0.15, duration: 0.4 }}
                      className="p-2 border border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-between"
                    >
                      <span className="text-[#262626] truncate">{layer}</span>
                      <Check className="w-3 h-3 text-[#0A0A0A] shrink-0" />
                    </motion.div>
                  )
                )}
              </div>

              {/* Interactive Monochrome Hover Definition Preview */}
              <div className="p-3.5 border border-[#E5E5E5] bg-[#FAFAFA] text-xs font-editorial text-[#404040] leading-relaxed relative">
                <span>Models incorporating </span>
                <span
                  onMouseEnter={() => setTermHovered(true)}
                  onMouseLeave={() => setTermHovered(false)}
                  className="relative inline-block text-[#0A0A0A] border-b border-dotted border-[#111111] cursor-help"
                >
                  Self-Attention
                  {termHovered && (
                    <span className="absolute left-0 bottom-full mb-2 w-64 bg-[#0A0A0A] text-white p-3 shadow-xl z-20 block text-[11px] leading-relaxed">
                      <span className="block text-[9px] tracking-[0.16em] uppercase text-[#A3A3A3] mb-1">
                        KEY TERM DEFINITION
                      </span>
                      Computes pairwise relevance weights across every token in
                      a sequence to capture long-range context.
                    </span>
                  )}
                </span>
                <span>
                  {" "}
                  demonstrate stronger multi-hop recall across verified primary
                  benchmarks{" "}
                </span>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full border border-[#111111] bg-white text-[10px] text-[#0A0A0A]">
                  Source 1 <ArrowUpRight className="w-2.5 h-2.5" />
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
