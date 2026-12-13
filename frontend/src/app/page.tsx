"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ArrowDown } from "lucide-react";
import {
  FeatureShowcase,
  HeroEditorialPlate,
} from "@/components/landing/FeatureShowcase";

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-[#0A0A0A] flex flex-col">
      {/* Top Monochrome Ticker Bar matching reference aesthetic */}
      <div className="bg-[#0A0A0A] text-[#D4D4D4] px-6 md:px-10 py-2 flex items-center justify-between text-[10px] sm:text-[11px] tracking-[0.18em] uppercase font-editorial">
        <span>SCHOLARGRAPH // AUTONOMOUS RESEARCH ENGINE</span>
        <span className="hidden sm:inline">
          FULL-PDF READING · KNOWLEDGE GRAPH · CITATION AUDIT
        </span>
      </div>

      {/* Minimalist Editorial Navigation */}
      <header className="border-b border-[#E5E5E5] bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 md:px-10 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="font-runiga text-xl tracking-tight text-[#0A0A0A]"
          >
            ScholarGraph
          </Link>

          <nav className="hidden md:flex items-center gap-8 text-xs tracking-[0.1em] uppercase font-editorial text-[#525252]">
            <a
              href="#features"
              className="hover:text-[#0A0A0A] transition-colors"
            >
              Capabilities
            </a>
            <a
              href="#pipeline"
              className="hover:text-[#0A0A0A] transition-colors"
            >
              Graph Engine
            </a>
            <a
              href="#verification"
              className="hover:text-[#0A0A0A] transition-colors"
            >
              Verification
            </a>
          </nav>

          <Link
            href="/workbench"
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[#111111] text-xs font-editorial tracking-wide text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors"
          >
            Try Now
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Editorial Hero Section — Left-Aligned Half-Scale Heading + Central/Right Monochrome Plate */}
      <section className="relative overflow-hidden bg-white">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Half-Size Left-Aligned Display Heading + Retro Circular CTA */}
          <div className="lg:col-span-6 space-y-8 text-left">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: EASE }}
              className="text-[11px] tracking-[0.24em] uppercase text-[#737373] font-editorial"
            >
              NO. 01 — MULTI-AGENT LITERATURE SYNTHESIS
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.08, ease: EASE }}
              className="font-runiga text-4xl sm:text-5xl lg:text-[54px] leading-[1.08] tracking-tight text-[#0A0A0A]"
            >
              Read Deeper.
              <br />
              Map Every Claim.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.16, ease: EASE }}
              className="font-editorial text-base text-[#525252] leading-relaxed max-w-lg"
            >
              Upload academic manuscripts and watch ScholarGraph dissect every
              page—extracting methods, quantitative metrics, and limitations
              into an interactive knowledge graph with multi-perspective peer
              critique and 4-layer source verification.
            </motion.p>

            {/* Circular Editorial CTA + Anchor */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.24, ease: EASE }}
              className="flex flex-wrap items-center gap-8 pt-2"
            >
              <Link
                href="/workbench"
                className="group w-28 h-28 rounded-full border border-[#111111] bg-white hover:bg-[#0A0A0A] hover:text-white text-[#0A0A0A] flex flex-col items-center justify-center gap-1 transition-all duration-300 shadow-sm"
              >
                <span className="font-editorial text-xs tracking-[0.12em] uppercase">
                  Try Now
                </span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>

              <a
                href="#features"
                className="inline-flex items-center gap-2 font-editorial text-xs tracking-[0.16em] uppercase text-[#525252] hover:text-[#0A0A0A] border-b border-transparent hover:border-[#0A0A0A] pb-1 transition-colors"
              >
                Explore Features
                <ArrowDown className="w-3.5 h-3.5" />
              </a>
            </motion.div>
          </div>

          {/* Right Column: Vertical Monochrome Architectural Plate */}
          <div className="lg:col-span-6">
            <HeroEditorialPlate />
          </div>
        </div>
      </section>

      {/* Monochrome Animated Features Showcase */}
      <FeatureShowcase />

      {/* Closing Retro Editorial Call-to-Action */}
      <section className="border-t border-[#E5E5E5] bg-[#FAFAFA]">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-20 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-2">
            <div className="text-[11px] tracking-[0.22em] uppercase text-[#737373] font-editorial">
              READY TO ANALYZE
            </div>
            <h2 className="font-runiga text-3xl md:text-4xl text-[#0A0A0A]">
              Turn Dense PDFs Into Verifiable Knowledge.
            </h2>
          </div>

          <Link
            href="/workbench"
            className="group w-28 h-28 rounded-full border border-[#111111] bg-white hover:bg-[#0A0A0A] hover:text-white text-[#0A0A0A] flex flex-col items-center justify-center gap-1 shrink-0 transition-all duration-300"
          >
            <span className="font-editorial text-xs tracking-[0.1em] uppercase">
              Launch
            </span>
            <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </section>

      {/* Minimal Monochrome Footer */}
      <footer className="border-t border-[#E5E5E5] bg-white px-6 md:px-10 py-6">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] font-editorial tracking-[0.14em] uppercase text-[#737373]">
          <span className="font-runiga text-sm normal-case tracking-normal text-[#0A0A0A]">
            ScholarGraph
          </span>
          <span>MONOCHROME EDITION · AUDITED RESEARCH INTELLIGENCE</span>
        </div>
      </footer>
    </div>
  );
}
