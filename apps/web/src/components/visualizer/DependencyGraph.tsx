"use client";

import { useMemo } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from "@xyflow/react";

import "@xyflow/react/dist/style.css";

import type { DependencyGraph } from "@/types";

interface DependencyGraphViewProps {
  graph: DependencyGraph;
}

export default function DependencyGraphView({
  graph,
}: DependencyGraphViewProps) {
  const { nodes, edges } = useMemo(() => {
    if (!graph.nodes || graph.nodes.length === 0) {
      return { nodes: [], edges: [] };
    }

    // Use a force-directed-like layout: arrange in a circle
    // then adjust based on connections
    const count = graph.nodes.length;
    const radius = Math.max(200, count * 40);
    const centerX = radius + 100;
    const centerY = radius + 100;

    const rfNodes: Node[] = graph.nodes.map((node, i) => {
      const angle = (2 * Math.PI * i) / count - Math.PI / 2;
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);

      const riskColors: Record<string, string> = {
        low: "#22c55e",
        medium: "#eab308",
        high: "#ef4444",
      };

      return {
        id: node.id,
        type: "default",
        data: {
          label: node.label.split("/").pop() || node.label,
        },
        position: { x, y },
        style: {
          background: "#1a1a2e",
          color: "#e2e8f0",
          border: `2px solid ${riskColors[node.risk_level] || "#334155"}`,
          borderRadius: "8px",
          padding: "8px 12px",
          fontSize: "11px",
          fontFamily: "monospace",
          minWidth: "80px",
          textAlign: "center" as const,
        },
      };
    });

    const rfEdges: Edge[] = graph.edges.map((edge, i) => ({
      id: `dep-edge-${i}`,
      source: edge.source,
      target: edge.target,
      type: "smoothstep",
      animated: true,
      style: { stroke: "#4f46e5", strokeWidth: 1.5 },
      label: edge.module.split(".").pop() || edge.module,
      labelStyle: { fill: "#6b7280", fontSize: 9 },
    }));

    return { nodes: rfNodes, edges: rfEdges };
  }, [graph]);

  if (graph.nodes.length === 0) {
    return (
      <div className="flex min-h-[300px] items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#0d0d0d]">
        <p className="text-sm text-gray-500">
          No dependency relationships detected.
        </p>
      </div>
    );
  }

  return (
    <div className="h-[500px] w-full overflow-hidden rounded-lg border border-white/10 bg-[#080808]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        colorMode="dark"
        fitView
        minZoom={0.1}
        maxZoom={2}
        defaultEdgeOptions={{
          type: "smoothstep",
        }}
      >
        <Background color="#1e1e2e" gap={20} />
        <Controls />
        <MiniMap
          nodeColor={(node) => {
            const borderColor =
              typeof node.style?.border === "string"
                ? node.style.border
                : "";
            if (borderColor.includes("#ef4444")) return "#ef4444";
            if (borderColor.includes("#eab308")) return "#eab308";
            return "#22c55e";
          }}
          maskColor="rgba(0,0,0,0.8)"
        />
      </ReactFlow>
    </div>
  );
}
