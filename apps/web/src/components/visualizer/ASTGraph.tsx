"use client";

import { useMemo, useCallback, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";

interface ASTGraphProps {
  nodes: Node[];
  edges: Edge[];
}

// Color scheme for AST node categories
const CATEGORY_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  module: { bg: "#1e293b", border: "#3b82f6", text: "#93c5fd" },
  function: { bg: "#1e1b4b", border: "#6366f1", text: "#a5b4fc" },
  class: { bg: "#2e1065", border: "#a855f7", text: "#c4b5fd" },
  control: { bg: "#422006", border: "#f59e0b", text: "#fcd34d" },
  statement: { bg: "#1a2e05", border: "#84cc16", text: "#bef264" },
  import: { bg: "#083344", border: "#06b6d4", text: "#67e8f9" },
  expression: { bg: "#1c1917", border: "#78716c", text: "#d6d3d1" },
  literal: { bg: "#1c1917", border: "#525252", text: "#a3a3a3" },
  other: { bg: "#171717", border: "#404040", text: "#a3a3a3" },
};

export default function ASTGraph({ nodes, edges }: ASTGraphProps) {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  // Style nodes based on their category
  const styledNodes = useMemo(() => {
    return nodes.map((node) => {
      const category = node.data?.category as string || "other";
      const colors = CATEGORY_COLORS[category] || CATEGORY_COLORS.other;
      const isSelected = selectedNode === node.id;

      return {
        ...node,
        style: {
          background: colors.bg,
          color: colors.text,
          border: `2px solid ${isSelected ? "#ffffff" : colors.border}`,
          borderRadius: "6px",
          padding: "6px 10px",
          fontSize: "11px",
          fontFamily: "monospace",
          minWidth: "60px",
          textAlign: "center" as const,
          boxShadow: isSelected
            ? `0 0 12px ${colors.border}40`
            : "none",
          transition: "all 0.2s ease",
        },
      };
    });
  }, [nodes, selectedNode]);

  // Style edges
  const styledEdges = useMemo(() => {
    return edges.map((edge) => ({
      ...edge,
      type: edge.type || "smoothstep",
      style: {
        stroke:
          selectedNode === edge.source || selectedNode === edge.target
            ? "#6366f1"
            : "#334155",
        strokeWidth:
          selectedNode === edge.source || selectedNode === edge.target
            ? 2
            : 1,
        transition: "all 0.2s ease",
      },
    }));
  }, [edges, selectedNode]);

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      setSelectedNode((prev) => (prev === node.id ? null : node.id));
    },
    []
  );

  if (nodes.length === 0) {
    return (
      <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#0d0d0d]">
        <p className="text-sm text-gray-500">No AST nodes to display.</p>
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="h-[500px] w-full overflow-hidden rounded-lg border border-white/10 bg-[#080808]">
        <ReactFlow
          nodes={styledNodes}
          edges={styledEdges}
          onNodeClick={onNodeClick}
          colorMode="dark"
          fitView
          minZoom={0.1}
          maxZoom={3}
          fitViewOptions={{ padding: 0.2 }}
        >
          <Background color="#1a1a2e" gap={16} size={1} />
          <Controls
            style={{ background: "transparent" }}
            showInteractive={false}
          />
          <MiniMap
            nodeColor={(node) => {
              const category = node.data?.category as string || "other";
              const colors = CATEGORY_COLORS[category] || CATEGORY_COLORS.other;
              return colors.border;
            }}
            maskColor="rgba(0,0,0,0.85)"
            style={{ background: "#0d0d0d" }}
            pannable
            zoomable
          />
        </ReactFlow>
      </div>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap gap-3">
        {Object.entries(CATEGORY_COLORS)
          .filter(([key]) => key !== "other")
          .map(([key, colors]) => (
            <div key={key} className="flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm"
                style={{ background: colors.border }}
              />
              <span className="text-xs capitalize text-gray-500">{key}</span>
            </div>
          ))}
      </div>
    </div>
  );
}