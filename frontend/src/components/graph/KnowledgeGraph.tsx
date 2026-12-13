"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  Node,
  Edge,
  MarkerType,
  BackgroundVariant,
  useReactFlow,
} from "@xyflow/react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Network, Check, X } from "lucide-react";
import {
  FieldGap,
  GraphEdgeData,
  GraphNodeData,
  NodeType,
} from "@/types/research";
import { nodeTypes } from "./CustomNodes";
import { edgeTypes } from "./ResearchEdge";
import { NodeInspectorDrawer } from "./NodeInspectorDrawer";
import { cn } from "@/lib/utils";

interface KnowledgeGraphProps {
  graphNodes: GraphNodeData[];
  graphEdges: GraphEdgeData[];
  fieldGaps: FieldGap[];
}

const FILTER_OPTIONS: Array<{ type: NodeType; label: string }> = [
  { type: "Paper", label: "Papers" },
  { type: "Method", label: "Methods" },
  { type: "Module", label: "Components" },
  { type: "Benchmark", label: "Benchmarks" },
  { type: "Limitation", label: "Limitations" },
  { type: "FieldGap", label: "Recurring Gaps" },
];

const COLUMN_X: Record<number, number> = {
  0: 40,
  1: 450,
  2: 860,
  3: 1270,
};

function getColumnIndex(type: NodeType): number {
  switch (type) {
    case "Paper":
      return 0;
    case "Method":
    case "Module":
      return 1;
    case "Benchmark":
      return 2;
    case "Limitation":
    case "FieldGap":
      return 3;
    default:
      return 1;
  }
}

function buildGraphElements(
  rawNodes: GraphNodeData[],
  rawEdges: GraphEdgeData[],
  focusedNodeId: string | null,
  hoveredEdgeId: string | null,
  spotlightNodeId: string | null,
  onSpotlight: (id: string) => void
): { nodes: Node[]; edges: Edge[] } {
  // In Spotlight mode, hide everything unrelated to spotlightNodeId
  let activeNodes = rawNodes;
  let activeEdges = rawEdges;

  if (spotlightNodeId) {
    const relatedIds = new Set<string>([spotlightNodeId]);
    const relatedEdges = rawEdges.filter((e) => {
      if (e.source === spotlightNodeId || e.target === spotlightNodeId) {
        relatedIds.add(e.source);
        relatedIds.add(e.target);
        return true;
      }
      return false;
    });
    activeNodes = rawNodes.filter((n) => relatedIds.has(n.id));
    activeEdges = relatedEdges;
  }

  const validIds = new Set(activeNodes.map((n) => n.id));
  const filteredEdges = activeEdges.filter(
    (e) => validIds.has(e.source) && validIds.has(e.target)
  );

  const connectedIds = new Set<string>();
  const connectedEdgeIds = new Set<string>();
  if (focusedNodeId && validIds.has(focusedNodeId)) {
    connectedIds.add(focusedNodeId);
    filteredEdges.forEach((e) => {
      if (e.source === focusedNodeId || e.target === focusedNodeId) {
        connectedIds.add(e.source);
        connectedIds.add(e.target);
        connectedEdgeIds.add(e.id);
      }
    });
  }

  const cols: Record<number, GraphNodeData[]> = { 0: [], 1: [], 2: [], 3: [] };
  activeNodes.forEach((n) => {
    cols[getColumnIndex(n.type)].push(n);
  });

  cols[0].sort((a, b) => {
    const aUp = a.metadata?.is_uploaded ? 1 : 0;
    const bUp = b.metadata?.is_uploaded ? 1 : 0;
    return bUp - aUp;
  });

  const paperOrder = new Map<string, number>();
  cols[0].forEach((p, idx) => paperOrder.set(p.id, idx));

  [1, 2, 3].forEach((colIdx) => {
    cols[colIdx].sort((a, b) => {
      if (a.type === "FieldGap" && b.type !== "FieldGap") return -1;
      if (b.type === "FieldGap" && a.type !== "FieldGap") return 1;
      const aSrc = paperOrder.get(a.source_papers?.[0] || "") ?? 99;
      const bSrc = paperOrder.get(b.source_papers?.[0] || "") ?? 99;
      return aSrc - bSrc;
    });
  });

  const COLUMN_TITLES = [
    "1. Source Papers",
    "2. Methods & Components",
    "3. Benchmarks",
    "4. Limitations & Gaps",
  ];

  // Compact horizontal spacing when isolated in Spotlight mode
  const presentCols = [0, 1, 2, 3].filter((idx) => cols[idx].length > 0);
  const colXMap: Record<number, number> = {};
  if (spotlightNodeId) {
    presentCols.forEach((colIdx, posIdx) => {
      colXMap[colIdx] = 40 + posIdx * 380;
    });
  } else {
    [0, 1, 2, 3].forEach((idx) => {
      colXMap[idx] = COLUMN_X[idx];
    });
  }

  const headerNodes: Node[] = spotlightNodeId
    ? []
    : presentCols.map((colIdx) => ({
        id: `header-col-${colIdx}`,
        type: "swimlaneHeader",
        position: { x: colXMap[colIdx], y: 12 },
        draggable: false,
        selectable: false,
        data: {
          title: COLUMN_TITLES[colIdx],
          count: cols[colIdx].length,
        },
      }));

  const START_Y = spotlightNodeId ? 40 : 84;
  const ROW_GAP = spotlightNodeId ? 132 : 148;

  const entityNodes: Node[] = [];
  presentCols.forEach((colIdx) => {
    cols[colIdx].forEach((n, rowIdx) => {
      const isDimmed = Boolean(
        !spotlightNodeId && focusedNodeId && !connectedIds.has(n.id)
      );
      const isFocused = focusedNodeId === n.id;
      entityNodes.push({
        id: n.id,
        type: "worldModelNode",
        position: { x: colXMap[colIdx], y: START_Y + rowIdx * ROW_GAP },
        data: {
          ...n,
          dimmed: isDimmed,
          focused: isFocused,
          isSpotlightRoot: spotlightNodeId === n.id,
          onSpotlight,
        } as unknown as Record<string, unknown>,
      });
    });
  });

  // Group highlighted edges by (hubNode, direction, relation) so each relation prints ONCE
  const hubId = spotlightNodeId || focusedNodeId;
  const highlightedGroupEdges = new Map<string, string[]>();
  filteredEdges.forEach((e) => {
    const isHighlighted =
      Boolean(spotlightNodeId) ||
      connectedEdgeIds.has(e.id) ||
      hoveredEdgeId === e.id;
    if (!isHighlighted) return;
    const dirKey =
      hubId && e.target === hubId
        ? `in:${hubId}:${e.relation}`
        : hubId && e.source === hubId
        ? `out:${hubId}:${e.relation}`
        : `edge:${e.id}`;
    const list = highlightedGroupEdges.get(dirKey) || [];
    list.push(e.id);
    highlightedGroupEdges.set(dirKey, list);
  });

  // Pick the median edge of each relation group to carry the single grouped label
  const labelCarrierMeta = new Map<
    string,
    { slotIndex: number; groupCount: number }
  >();
  let groupSlot = 0;
  highlightedGroupEdges.forEach((edgeIds) => {
    const medianEdgeId = edgeIds[Math.floor((edgeIds.length - 1) / 2)];
    labelCarrierMeta.set(medianEdgeId, {
      slotIndex: groupSlot++,
      groupCount: edgeIds.length,
    });
  });

  const edges: Edge[] = filteredEdges.map((e) => {
    const isHighlighted =
      Boolean(spotlightNodeId) ||
      connectedEdgeIds.has(e.id) ||
      hoveredEdgeId === e.id;
    const isDimmed = Boolean(
      !spotlightNodeId && focusedNodeId && !connectedEdgeIds.has(e.id)
    );
    const isUnverified = e.uncertainty === 1;
    const isGapEdge = e.relation === "causes";

    const activeColor = isGapEdge
      ? "#E11D48"
      : isUnverified
      ? "#D97706"
      : "#059669";

    const carrier = labelCarrierMeta.get(e.id);

    return {
      id: e.id,
      source: e.source,
      target: e.target,
      type: "researchEdge",
      animated: isHighlighted && isUnverified,
      data: {
        relation: e.relation,
        showLabel: Boolean(carrier),
        slotIndex: carrier?.slotIndex ?? 0,
        groupCount: carrier?.groupCount ?? 1,
        accentColor: activeColor,
      },
      style: {
        stroke:
          spotlightNodeId || focusedNodeId || hoveredEdgeId
            ? isHighlighted
              ? activeColor
              : "#E5E7EB"
            : isGapEdge
            ? "#FDA4AF"
            : "#CBD5E1",
        strokeWidth: isHighlighted ? 2.2 : 1.25,
        strokeDasharray: isUnverified ? "5 4" : undefined,
        opacity: isDimmed ? 0.16 : 1,
      },
      markerEnd: isHighlighted
        ? {
            type: MarkerType.ArrowClosed,
            color: activeColor,
          }
        : undefined,
    };
  });

  return { nodes: [...headerNodes, ...entityNodes], edges };
}

function KnowledgeGraphInner({
  graphNodes,
  graphEdges,
  fieldGaps,
}: KnowledgeGraphProps) {
  const { fitView } = useReactFlow();
  const [selectedTypes, setSelectedTypes] = useState<Set<NodeType>>(new Set());
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredEdgeId, setHoveredEdgeId] = useState<string | null>(null);
  const [spotlightNodeId, setSpotlightNodeId] = useState<string | null>(null);
  const [showGapsDrawer, setShowGapsDrawer] = useState(false);

  const toggleTypeFilter = (t: NodeType) => {
    setSelectedTypes((prev) => {
      const next = new Set(prev);
      if (next.has(t)) next.delete(t);
      else next.add(t);
      return next;
    });
  };

  const handleSpotlight = useCallback((id: string) => {
    setSpotlightNodeId(id);
    setHoveredNodeId(null);
  }, []);

  const exitSpotlight = useCallback(() => {
    setSpotlightNodeId(null);
  }, []);

  // Support Escape key to exit Spotlight mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && spotlightNodeId) {
        setSpotlightNodeId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [spotlightNodeId]);

  // Smooth animated fly-in zoom when Spotlight toggles
  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({
        padding: spotlightNodeId ? 0.28 : 0.16,
        duration: 550,
        maxZoom: spotlightNodeId ? 1.4 : 1.15,
      });
    }, 40);
    return () => clearTimeout(timer);
  }, [spotlightNodeId, fitView, graphNodes.length, selectedTypes]);

  const filteredNodes = useMemo(() => {
    if (spotlightNodeId) return graphNodes;
    if (selectedTypes.size === 0) return graphNodes;
    return graphNodes.filter((n) => selectedTypes.has(n.type));
  }, [graphNodes, selectedTypes, spotlightNodeId]);

  const activeFocusId = selectedNode?.id || hoveredNodeId;

  const { nodes, edges } = useMemo(
    () =>
      buildGraphElements(
        filteredNodes,
        graphEdges,
        activeFocusId,
        hoveredEdgeId,
        spotlightNodeId,
        handleSpotlight
      ),
    [
      filteredNodes,
      graphEdges,
      activeFocusId,
      hoveredEdgeId,
      spotlightNodeId,
      handleSpotlight,
    ]
  );

  const corroboratedCount = graphNodes.filter((n) => n.uncertainty === 0).length;
  const singleSourceCount = graphNodes.filter((n) => n.uncertainty === 1).length;
  const spotlightLabel = useMemo(
    () => graphNodes.find((n) => n.id === spotlightNodeId)?.label || "",
    [graphNodes, spotlightNodeId]
  );

  return (
    <div className="relative w-full h-full bg-[#FAFAFA] flex flex-col">
      {/* Stackable Multi-Filter Toolbar */}
      <div className="px-4 py-2.5 bg-white border-b border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => {
              setSelectedTypes(new Set());
              setSpotlightNodeId(null);
            }}
            className={cn(
              "px-2.5 py-1 rounded-md text-xs font-medium transition-colors border",
              selectedTypes.size === 0
                ? "bg-[#111827] text-white border-[#111827]"
                : "bg-white text-[#4B5563] border-[#E5E7EB] hover:bg-[#F3F4F6]"
            )}
          >
            All
          </button>

          {FILTER_OPTIONS.map(({ type, label }) => {
            const active = selectedTypes.has(type);
            return (
              <button
                key={type}
                onClick={() => {
                  setSpotlightNodeId(null);
                  toggleTypeFilter(type);
                }}
                className={cn(
                  "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition-colors border",
                  active
                    ? "bg-[#111827] text-white border-[#111827]"
                    : "bg-white text-[#4B5563] border-[#E5E7EB] hover:bg-[#F3F4F6]"
                )}
              >
                {active && <Check className="w-3 h-3" />}
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-4">
          <div className="hidden md:flex items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Corroborated ({corroboratedCount})
            </span>
            <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Single Source ({singleSourceCount})
            </span>
          </div>

          {fieldGaps.length > 0 && (
            <button
              onClick={() => setShowGapsDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Recurring Gaps ({fieldGaps.length})
            </button>
          )}
        </div>
      </div>

      {/* Main Swimlane Canvas */}
      <div className="relative flex-1 w-full h-full overflow-hidden">
        {graphNodes.length === 0 ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8">
            <div className="w-12 h-12 rounded-xl bg-white border border-[#E5E7EB] flex items-center justify-center mb-3 shadow-sm">
              <Network className="w-5 h-5 text-[#6B7280]" />
            </div>
            <h3 className="text-sm font-semibold text-[#111827]">
              Knowledge Graph Ready
            </h3>
          </div>
        ) : (
          <motion.div
            key={spotlightNodeId || "full-graph"}
            initial={
              spotlightNodeId
                ? { scale: 0.86, opacity: 0.25 }
                : { scale: 1.04, opacity: 0.65 }
            }
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
            className="w-full h-full"
          >
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              fitView
              fitViewOptions={{ padding: spotlightNodeId ? 0.28 : 0.16 }}
              minZoom={0.25}
              maxZoom={1.75}
              onPaneClick={() => setSelectedNode(null)}
              onNodeMouseEnter={(_, node) => {
                if (node.type === "worldModelNode") setHoveredNodeId(node.id);
              }}
              onNodeMouseLeave={() => setHoveredNodeId(null)}
              onEdgeMouseEnter={(_, edge) => setHoveredEdgeId(edge.id)}
              onEdgeMouseLeave={() => setHoveredEdgeId(null)}
              onNodeClick={(_, node) => {
                if (node.type === "worldModelNode") {
                  setSelectedNode(node.data as unknown as GraphNodeData);
                }
              }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={22}
                size={1}
                color="#E5E7EB"
              />
              <Controls className="!bg-white !border-[#E5E7EB] !shadow-sm" />
            </ReactFlow>
          </motion.div>
        )}

        {/* Spotlight Exit Cross Button */}
        <AnimatePresence>
          {spotlightNodeId && (
            <motion.div
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3 px-4 py-2 rounded-full bg-[#111827] text-white shadow-xl border border-slate-700"
            >
              <span className="text-xs font-medium max-w-xs truncate">
                {spotlightLabel}
              </span>
              <button
                type="button"
                onClick={exitSpotlight}
                className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
                title="Exit focused view"
                aria-label="Exit focused view"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Gaps Drawer */}
        {showGapsDrawer && (
          <div className="absolute top-3 left-3 w-80 max-h-[75%] bg-white border border-[#E5E7EB] rounded-lg shadow-lg z-20 flex flex-col overflow-hidden">
            <div className="px-3.5 py-2.5 bg-rose-50/70 border-b border-rose-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-rose-900 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-rose-600" />
                Recurring Research Gaps (3+ Papers)
              </span>
              <button
                onClick={() => setShowGapsDrawer(false)}
                className="text-xs text-rose-700 hover:underline"
              >
                Close
              </button>
            </div>
            <div className="p-3 space-y-2.5 overflow-y-auto">
              {fieldGaps.map((g) => (
                <div
                  key={g.id}
                  className="p-2.5 rounded-md border border-rose-200 bg-rose-50/40 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#111827]">
                      {g.title}
                    </span>
                    <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 shrink-0">
                      {g.frequency} papers
                    </span>
                  </div>
                  <p className="text-xs text-[#4B5563]">{g.description}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Source & Evidence Inspector Drawer */}
        <NodeInspectorDrawer
          node={selectedNode}
          onClose={() => setSelectedNode(null)}
        />
      </div>
    </div>
  );
}

export function KnowledgeGraph(props: KnowledgeGraphProps) {
  return (
    <ReactFlowProvider>
      <KnowledgeGraphInner {...props} />
    </ReactFlowProvider>
  );
}
