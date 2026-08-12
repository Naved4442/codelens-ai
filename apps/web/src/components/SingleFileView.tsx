"use client";

import { useState } from "react";
import CodeEditor from "@/components/CodeEditor";
import ASTGraph from "@/components/visualizer/ASTGraph";
import Metric from "@/components/Metric";
import RiskBadge from "@/components/RiskBadge";
import SmellsList from "@/components/SmellsList";
import AIInsights from "@/components/AIInsights";
import type { AnalysisResult, AIFileInsights } from "@/types";
import { API_BASE } from "@/types";

export default function SingleFileView() {
  const [code, setCode] = useState(`def calculate_total(items):
    total = 0

    for item in items:
        total += item.price

    return total`);

  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [aiInsights, setAiInsights] = useState<AIFileInsights | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  async function requestAIInsights(analysisData: AnalysisResult) {
    setAiLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/v1/ai/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          analysis: {
            metrics: analysisData.metrics,
            functions: analysisData.functions,
            classes: analysisData.classes,
            smells: analysisData.smells || [],
            risk: analysisData.risk || {},
          },
        }),
      });

      const data = await response.json();
      setAiInsights(data);
    } catch {
      setAiInsights({
        available: false,
        message: "AI insights temporarily unavailable",
      });
    } finally {
      setAiLoading(false);
    }
  }

  async function analyzeCode() {
    setLoading(true);
    setError("");
    setAiInsights(null);

    try {
      const response = await fetch(`${API_BASE}/api/v1/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language: "python" }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : data.detail?.message || "Analysis failed."
        );
      }

      setAnalysis(data);

      // Auto-trigger AI insights after successful static analysis
      requestAIInsights(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the CodeLens API."
      );
    } finally {
      setLoading(false);
    }
  }

  function retryAIInsights() {
    if (analysis) {
      requestAIInsights(analysis);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* CODE EDITOR */}
      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#111111]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">Code Editor</span>
            <span className="rounded-md bg-white/5 px-2 py-1 text-xs text-gray-400">
              Python
            </span>
          </div>

          <button
            onClick={analyzeCode}
            disabled={loading}
            className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Analyzing..." : "Analyze"}
          </button>
        </div>

        <div className="bg-[#0d0d0d]">
          <CodeEditor value={code} onChange={setCode} />
        </div>
      </div>

      {/* RIGHT SIDE */}
      <div className="space-y-6">
        {/* ANALYSIS OVERVIEW */}
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h3 className="font-semibold">Analysis Overview</h3>
              {analysis?.risk && (
                <RiskBadge
                  level={analysis.risk.level}
                  score={analysis.risk.score}
                />
              )}
            </div>

            <span className="text-xs text-gray-500">
              {loading
                ? "Analyzing..."
                : analysis
                ? "Analysis complete"
                : "Awaiting analysis"}
            </span>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Metric label="Functions" value={analysis?.metrics.functions ?? 0} />
            <Metric label="Classes" value={analysis?.metrics.classes ?? 0} />
            <Metric label="Complexity" value={analysis?.metrics.complexity ?? 0} />
            <Metric label="Lines" value={analysis?.metrics.lines ?? 0} />
            <Metric label="Imports" value={analysis?.metrics.imports ?? 0} />
            <Metric
              label="Nesting Depth"
              value={analysis?.metrics.nesting_depth ?? 0}
            />
          </div>
        </div>

        {/* FUNCTIONS */}
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <h3 className="mb-4 font-semibold">Functions</h3>

          {analysis?.functions.length ? (
            <div className="space-y-2">
              {analysis.functions.map((func) => (
                <div
                  key={`${func.name}-${func.line}`}
                  className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3"
                >
                  <span className="font-mono text-sm text-blue-400">
                    {func.name}()
                  </span>

                  <div className="flex items-center gap-4">
                    <span className="text-xs text-gray-500">
                      Line {func.line}
                    </span>
                    <span className="rounded-md bg-white/5 px-2 py-1 text-xs text-gray-400">
                      Complexity {func.complexity}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              {analysis
                ? "No functions detected."
                : "Run an analysis to detect functions."}
            </p>
          )}
        </div>

        {/* CLASSES */}
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <h3 className="mb-4 font-semibold">Classes</h3>

          {analysis?.classes.length ? (
            <div className="space-y-2">
              {analysis.classes.map((cls) => (
                <div
                  key={`${cls.name}-${cls.line}`}
                  className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3"
                >
                  <span className="font-mono text-sm text-purple-400">
                    {cls.name}
                  </span>
                  <span className="text-xs text-gray-500">
                    Line {cls.line}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              {analysis
                ? "No classes detected."
                : "Run an analysis to detect classes."}
            </p>
          )}
        </div>

        {/* CODE SMELLS */}
        {analysis?.smells && analysis.smells.length > 0 && (
          <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
            <h3 className="mb-4 font-semibold">
              Code Smells
              <span className="ml-2 text-xs font-normal text-gray-500">
                {analysis.smells.length}
              </span>
            </h3>
            <SmellsList smells={analysis.smells} maxItems={10} />
          </div>
        )}

        {/* AST GRAPH */}
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-semibold">AST Visualization</h3>
              <p className="mt-1 text-xs text-gray-500">
                Interactive Python abstract syntax tree
              </p>
            </div>

            {analysis && (
              <span className="text-xs text-gray-500">
                {analysis.ast.nodes.length} nodes
              </span>
            )}
          </div>

          {analysis ? (
            <ASTGraph nodes={analysis.ast.nodes} edges={analysis.ast.edges} />
          ) : (
            <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed border-white/10 bg-[#0d0d0d]">
              <div className="text-center">
                <p className="text-sm text-gray-500">
                  Run an analysis to visualize the AST.
                </p>
                <p className="mt-1 text-xs text-gray-700">
                  Python AST → interactive graph
                </p>
              </div>
            </div>
          )}
        </div>

        {/* AI INSIGHTS */}
        <AIInsights
          insights={aiInsights}
          loading={aiLoading}
          onRequest={analysis ? retryAIInsights : undefined}
          type="file"
        />
      </div>
    </div>
  );
}
