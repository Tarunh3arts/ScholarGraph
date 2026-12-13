"use client";

import React from "react";
import { Handle, Position, NodeProps } from "@xyflow/react";
import {
  FileText,
  Cpu,
  Boxes,
  BarChart2,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  Clock,
  Search,
} from "lucide-react";
import { GraphNodeData, NodeType } from "@/types/research";
import { cn } from "@/lib/utils";

const TYPE_META: Record<
  NodeType,
  {
    displayName: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
    labelColor: string;
  }
> = {
  Paper: {
    displayName: "Paper",
    icon: FileText,
    accent: "border-l-slate-800",
    labelColor: "text-slate-700",
  },
  Method: {
    displayName: "Method",
    icon: Cpu,
    accent: "border-l-indigo-500",
    labelColor: "text-indigo-700",
  },
  Module: {
    displayName: "Component",
    icon: Boxes,
    accent: "border-l-sky-500",
    labelColor: "text-sky-700",
  },
  Benchmark: {
    displayName: "Benchmark",
    icon: BarChart2,
    accent: "border-l-violet-500",
    labelColor: "text-violet-700",
  },
  Limitation: {
    displayName: "Limitation",
    icon: AlertTriangle,
    accent: "border-l-amber-500",
    labelColor: "text-amber-700",
  },
  FieldGap: {
    displayName: "Recurring Gap",
    icon: Sparkles,
    accent: "border-l-rose-600",
    labelColor: "text-rose-700",
  },
};

export interface RenderNodeData extends GraphNodeData {
  dimmed?: boolean;
  focused?: boolean;
  isSpotlightRoot?: boolean;
  onSpotlight?: (id: string) => void;
}

export function WorldModelNode({ data, selected }: NodeProps) {
  const nodeData = data as unknown as RenderNodeData;
  const meta = TYPE_META[nodeData.type] || TYPE_META.Paper;
  const Icon = meta.icon;
  const isUnverified = nodeData.uncertainty === 1;
  const isGap = nodeData.type === "FieldGap";
  const isUploaded = Boolean(nodeData.metadata?.is_uploaded);

  return (
    <div
      className={cn(
        "group relative w-[252px] rounded-lg px-3.5 py-3 shadow-sm transition-all duration-200 cursor-pointer border border-l-[3.5px]",
        meta.accent,
        isGap
          ? "bg-rose-50/90 border-rose-300"
          : isUnverified
          ? "bg-white border-dashed border-amber-300"
          : "bg-white border-[#E5E7EB]",
        (selected || nodeData.focused || nodeData.isSpotlightRoot) &&
          "ring-2 ring-[#111827] ring-offset-2 shadow-md",
        nodeData.dimmed && "opacity-20"
      )}
    >
      {/* Hover Magnifying Glass for Spotlight Zoom */}
      {!nodeData.isSpotlightRoot && nodeData.onSpotlight && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            nodeData.onSpotlight?.(nodeData.id);
          }}
          className="nodrag nopan absolute -top-2.5 -right-2.5 w-7 h-7 rounded-full bg-[#111827] text-white shadow-md flex items-center justify-center opacity-0 group-hover:opacity-100 hover:scale-110 transition-all duration-150 z-20"
          title="Isolate and zoom in on connected items"
          aria-label="Zoom into related blocks"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      )}

      {nodeData.type !== "Paper" && (
        <Handle
          type="target"
          position={Position.Left}
          className="!w-2 !h-2 !bg-slate-400 !border-white"
        />
      )}

      <div className="flex items-center justify-between gap-2 mb-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider",
            meta.labelColor
          )}
        >
          <Icon className="w-3 h-3" />
          {isUploaded ? "Uploaded Paper" : meta.displayName}
        </span>

        <span
          className={cn(
            "inline-flex items-center gap-1 text-[10px] font-medium",
            isUnverified ? "text-amber-600" : "text-emerald-600"
          )}
        >
          {isUnverified ? (
            <Clock className="w-2.5 h-2.5" />
          ) : (
            <CheckCircle2 className="w-2.5 h-2.5" />
          )}
          {isUnverified ? "Single Source" : "Corroborated"}
        </span>
      </div>

      <div className="text-xs font-semibold text-[#111827] leading-snug line-clamp-2">
        {nodeData.label}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-[#6B7280]">
        <span>
          {nodeData.source_papers?.length || 1}{" "}
          {(nodeData.source_papers?.length || 1) === 1 ? "source" : "sources"}
        </span>
        {Boolean(nodeData.metadata?.num_pages) && (
          <span>{String(nodeData.metadata.num_pages)} pages</span>
        )}
        {isGap && (
          <span className="text-rose-700 font-semibold">Shared Pattern</span>
        )}
      </div>

      {nodeData.type !== "FieldGap" && (
        <Handle
          type="source"
          position={Position.Right}
          className="!w-2 !h-2 !bg-slate-400 !border-white"
        />
      )}
    </div>
  );
}

export function SwimlaneHeaderNode({ data }: NodeProps) {
  const { title, count } = data as {
    title: string;
    count: number;
  };
  return (
    <div className="w-[252px] px-3.5 py-2 rounded-md bg-[#F3F4F6]/95 border border-[#E5E7EB] pointer-events-none select-none">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#111827]">
          {title}
        </span>
        <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-white text-[#4B5563] border border-[#E5E7EB]">
          {count}
        </span>
      </div>
    </div>
  );
}

export const nodeTypes = {
  worldModelNode: WorldModelNode,
  swimlaneHeader: SwimlaneHeaderNode,
};
