"use client";

import React from "react";
import {
  BaseEdge,
  EdgeLabelRenderer,
  EdgeProps,
  getBezierPath,
} from "@xyflow/react";

const RELATION_LABELS: Record<string, string> = {
  proposes: "proposes",
  uses: "uses component",
  evaluated_on: "evaluated on",
  has_limitation: "limitation",
  causes: "contributes to gap",
};

function cubicPoint(t: number, p0: number, p1: number, p2: number, p3: number) {
  const mt = 1 - t;
  return (
    mt * mt * mt * p0 +
    3 * mt * mt * t * p1 +
    3 * mt * t * t * p2 +
    t * t * t * p3
  );
}

export function ResearchEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
}: EdgeProps) {
  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.35,
  });

  const edgeData = (data || {}) as {
    relation?: string;
    showLabel?: boolean;
    slotIndex?: number;
    groupCount?: number;
  };

  // Stagger label position along the curve per unique relation group
  const slots = [0.48, 0.36, 0.62, 0.28, 0.72];
  const t = slots[(edgeData.slotIndex ?? 0) % slots.length];
  const dx = Math.abs(targetX - sourceX) * 0.45;
  const cx1 = sourceX + dx;
  const cx2 = targetX - dx;

  const labelX = cubicPoint(t, sourceX, cx1, cx2, targetX);
  const labelY = cubicPoint(t, sourceY, sourceY, targetY, targetY);
  const friendlyLabel =
    RELATION_LABELS[edgeData.relation || ""] || edgeData.relation || "";
  const countSuffix =
    edgeData.groupCount && edgeData.groupCount > 1
      ? ` (${edgeData.groupCount})`
      : "";

  return (
    <>
      <BaseEdge id={id} path={edgePath} style={style} markerEnd={markerEnd} />
      {edgeData.showLabel && friendlyLabel && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: "none",
            }}
            className="px-2.5 py-0.5 rounded-full bg-white/95 border border-[#E5E7EB] shadow-sm text-[10px] font-medium text-[#374151] whitespace-nowrap"
          >
            {friendlyLabel}
            {countSuffix && (
              <span className="text-[#6B7280] font-normal">{countSuffix}</span>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const edgeTypes = {
  researchEdge: ResearchEdge,
};
