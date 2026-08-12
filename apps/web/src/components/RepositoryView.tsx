"use client";

import { useState, useCallback } from "react";
import Metric from "@/components/Metric";
import RiskBadge from "@/components/RiskBadge";
import SmellsList from "@/components/SmellsList";
import FileExplorer from "@/components/FileExplorer";
import FileDetail from "@/components/FileDetail";
import DependencyGraphView from "@/components/visualizer/DependencyGraph";
import AIInsights from "@/components/AIInsights";
import type { RepositoryResult, AIRepositoryInsights } from "@/types";
import { API_BASE } from "@/types";

type RepoTab = "overview" | "files" | "dependencies" | "smells";

export default function RepositoryView() {
  const [repoResult, setRepoResult] = useState<RepositoryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RepoTab>("overview");
  const [aiInsights, setAiInsights] = useState<AIRepositoryInsights | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const analyzeRepository = useCallback(async (file: File) => {
    setLoading(true);
    setError("");
    setRepoResult(null);
    setSelectedFile(null);
    setAiInsights(null);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(`${API_BASE}/api/v1/repository/analyze`, {
        method: "POST",
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Repository analysis failed."
        );
      }

      setRepoResult(data);
      setActiveTab("overview");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to connect to the CodeLens API."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) analyzeRepository(file);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file && file.name.toLowerCase().endsWith(".zip")) {
      analyzeRepository(file);
    } else {
      setError("Please drop a .zip file.");
    }
  }

  async function requestAIInsights() {
    if (!repoResult) return;
    setAiLoading(true);

    try {
      const response = await fetch(`${API_BASE}/api/v1/ai/analyze/repository`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metrics: repoResult.metrics,
          files: repoResult.files.map((f) => ({
            path: f.path,
            metrics: f.metrics,
            risk: f.risk,
          })),
          dependency_graph: repoResult.dependency_graph || {},
          smells: repoResult.smells || [],
          risk_summary: repoResult.risk_summary || {},
        }),
      });

      const data = await response.json();
      setAiInsights(data);
    } catch {
      setAiInsights({
        available: false,
        message: "Failed to connect to AI service.",
      });
    } finally {
      setAiLoading(false);
    }
  }

  const selectedFileData = repoResult?.files.find(
    (f) => f.path === selectedFile
  );

  // Upload UI
  if (!repoResult && !loading) {
    return (
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={handleDrop}
          className={`flex min-h-[300px] flex-col items-center justify-center rounded-xl border-2 border-dashed transition-colors ${
            dragActive
              ? "border-blue-500 bg-blue-500/5"
              : "border-white/10 bg-[#111111] hover:border-white/20"
          }`}
        >
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/5">
              <svg
                className="h-8 w-8 text-gray-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
            </div>

            <p className="text-lg font-medium text-gray-300">
              Upload Repository
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Drag & drop a .zip file or click to browse
            </p>
            <p className="mt-1 text-xs text-gray-600">Maximum 20 MB</p>

            <label className="mt-6 inline-block cursor-pointer rounded-md bg-white px-6 py-2.5 text-sm font-medium text-black transition-colors hover:bg-gray-200">
              Choose File
              <input
                type="file"
                accept=".zip"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>
      </div>
    );
  }

  // Loading UI
  if (loading) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/10 border-t-blue-500" />
        <p className="mt-4 text-sm text-gray-400">Analyzing repository...</p>
        <p className="mt-1 text-xs text-gray-600">
          This may take a moment for large repositories
        </p>
      </div>
    );
  }

  // Results dashboard
  return (
    <div className="space-y-6">
      {/* File Detail View */}
      {selectedFileData && (
        <FileDetail
          file={selectedFileData}
          onClose={() => setSelectedFile(null)}
        />
      )}

      {/* Dashboard (hidden when viewing file detail) */}
      {!selectedFileData && (
        <>
          {/* Tab Navigation */}
          <div className="flex items-center gap-1 rounded-lg bg-[#111111] p-1">
            {(
              [
                { key: "overview", label: "Overview" },
                { key: "files", label: "Files" },
                { key: "dependencies", label: "Dependencies" },
                { key: "smells", label: "Code Smells" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === tab.key
                    ? "bg-white/10 text-white"
                    : "text-gray-500 hover:text-gray-300"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <div className="flex-1" />

            <label className="cursor-pointer rounded-md border border-white/10 px-3 py-1.5 text-xs text-gray-400 transition-colors hover:bg-white/5">
              Upload New
              <input
                type="file"
                accept=".zip"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>

          {/* Overview Tab */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Repository Summary */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                <Metric
                  label="Python Files"
                  value={repoResult!.repository.python_files}
                />
                <Metric
                  label="Analyzed"
                  value={repoResult!.repository.analyzed_files}
                />
                <Metric
                  label="Failed"
                  value={repoResult!.repository.failed_files}
                  color={
                    repoResult!.repository.failed_files > 0
                      ? "#ef4444"
                      : undefined
                  }
                />
                <Metric label="Total Lines" value={repoResult!.metrics.lines} />
                <Metric
                  label="Total Functions"
                  value={repoResult!.metrics.functions}
                />
                <Metric
                  label="Total Classes"
                  value={repoResult!.metrics.classes}
                />
                <Metric
                  label="Total Imports"
                  value={repoResult!.metrics.imports}
                />
                <Metric
                  label="Total Complexity"
                  value={repoResult!.metrics.complexity}
                />
              </div>

              {/* Risk Summary */}
              {repoResult!.risk_summary && (
                <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
                  <h3 className="mb-4 font-semibold">Risk Distribution</h3>
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <RiskBadge level="low" />
                      <span className="text-lg font-semibold">
                        {repoResult!.risk_summary.low || 0}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <RiskBadge level="medium" />
                      <span className="text-lg font-semibold">
                        {repoResult!.risk_summary.medium || 0}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <RiskBadge level="high" />
                      <span className="text-lg font-semibold">
                        {repoResult!.risk_summary.high || 0}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Failed Files */}
              {repoResult!.errors && repoResult!.errors.length > 0 && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5">
                  <h3 className="mb-3 font-semibold text-red-400">
                    Failed Files ({repoResult!.errors.length})
                  </h3>
                  <div className="space-y-2">
                    {repoResult!.errors.map((err) => (
                      <div
                        key={err.path}
                        className="rounded-lg bg-red-500/10 px-4 py-2 text-sm"
                      >
                        <span className="font-mono text-red-400">
                          {err.path}
                        </span>
                        <span className="ml-2 text-gray-500">{err.error}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Insights */}
              <AIInsights
                insights={aiInsights}
                loading={aiLoading}
                onRequest={requestAIInsights}
                type="repository"
              />
            </div>
          )}

          {/* Files Tab */}
          {activeTab === "files" && (
            <FileExplorer
              files={repoResult!.files}
              selectedFile={selectedFile}
              onSelectFile={setSelectedFile}
            />
          )}

          {/* Dependencies Tab */}
          {activeTab === "dependencies" && (
            <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-semibold">Dependency Graph</h3>
                  <p className="mt-1 text-xs text-gray-500">
                    Import relationships between Python modules
                  </p>
                </div>
                <span className="text-xs text-gray-500">
                  {repoResult!.dependency_graph?.nodes?.length || 0} nodes ·{" "}
                  {repoResult!.dependency_graph?.edges?.length || 0} edges
                </span>
              </div>
              <DependencyGraphView
                graph={repoResult!.dependency_graph || { nodes: [], edges: [] }}
              />
            </div>
          )}

          {/* Code Smells Tab */}
          {activeTab === "smells" && (
            <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
              <h3 className="mb-4 font-semibold">
                Code Smells
                <span className="ml-2 text-xs font-normal text-gray-500">
                  {repoResult!.smells?.length || 0} issues
                </span>
              </h3>
              <SmellsList smells={repoResult!.smells || []} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
