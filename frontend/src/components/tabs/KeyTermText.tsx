"use client";

import React, { useMemo, useState } from "react";
import { BookOpen } from "lucide-react";
import { KeyTerm } from "@/types/research";

interface TermHoverProps {
  matchedText: string;
  termInfo: KeyTerm;
}

function TermHover({ matchedText, termInfo }: TermHoverProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <span
        tabIndex={0}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="text-indigo-700 font-medium border-b-[1.5px] border-dotted border-indigo-400 hover:bg-indigo-50/90 rounded-sm px-0.5 cursor-help transition-colors"
      >
        {matchedText}
      </span>

      {open && (
        <span
          role="tooltip"
          className="absolute left-0 bottom-full mb-2 w-72 sm:w-80 bg-white border border-[#E5E7EB] rounded-lg shadow-xl p-3.5 z-50 text-left block pointer-events-none"
        >
          <span className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-xs font-bold text-[#111827] flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              {termInfo.term}
            </span>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 truncate max-w-[130px]">
              {termInfo.source}
            </span>
          </span>
          <span className="block text-xs text-[#374151] leading-relaxed font-normal">
            {termInfo.definition}
          </span>
        </span>
      )}
    </span>
  );
}

interface KeyTermTextProps {
  children: React.ReactNode;
  keyTerms: KeyTerm[];
}

function escapeRegExp(str: string) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function KeyTermText({ children, keyTerms }: KeyTermTextProps) {
  const { regex, termMap } = useMemo(() => {
    const map = new Map<string, KeyTerm>();
    const valid = keyTerms.filter((k) => k.term && k.term.trim().length >= 3);
    // Match longest phrases first
    const sorted = [...valid].sort((a, b) => b.term.length - a.term.length);
    sorted.forEach((k) => map.set(k.term.toLowerCase(), k));

    if (sorted.length === 0) {
      return { regex: null, termMap: map };
    }
    const pattern = sorted.map((k) => escapeRegExp(k.term)).join("|");
    return {
      regex: new RegExp(`\\b(${pattern})\\b`, "gi"),
      termMap: map,
    };
  }, [keyTerms]);

  const processNode = (node: React.ReactNode, keyPrefix: string): React.ReactNode => {
    if (typeof node === "string") {
      if (!regex) return node;
      const parts: React.ReactNode[] = [];
      let lastIndex = 0;
      const localRegex = new RegExp(regex.source, regex.flags);
      let match: RegExpExecArray | null;

      while ((match = localRegex.exec(node)) !== null) {
        if (match.index > lastIndex) {
          parts.push(node.slice(lastIndex, match.index));
        }
        const matched = match[0];
        const info = termMap.get(matched.toLowerCase());
        if (info) {
          parts.push(
            <TermHover
              key={`${keyPrefix}-${match.index}`}
              matchedText={matched}
              termInfo={info}
            />
          );
        } else {
          parts.push(matched);
        }
        lastIndex = localRegex.lastIndex;
      }

      if (lastIndex < node.length) {
        parts.push(node.slice(lastIndex));
      }
      return parts.length > 0 ? parts : node;
    }

    if (Array.isArray(node)) {
      return node.map((child, idx) => processNode(child, `${keyPrefix}-${idx}`));
    }

    return node;
  };

  return <>{processNode(children, "kt")}</>;
}
