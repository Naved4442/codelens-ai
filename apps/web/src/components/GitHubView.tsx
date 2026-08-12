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

export default function GitHubView() {
  const [url, setUrl] = useState("");
  const [repoResult, setRepoResult] = useState<RepositoryResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RepoTab>("overview");
  const [aiInsights, setAiInsights] = useState<AIRepositoryInsights | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const analyzeGitHub = useCallback(async () => {
    if (!url.trim()) {
      setError("Please enter a GitHub repository URL.");
      return;
    }

    setLoading(true);
    setError("");
    setRepoResult(null);
    setSelectedFile(null);
    setAiInsights(null);

    try {
      const response = await fetch(`${API_BASE}/api/v1/github/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "GitHub analysis failed."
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
  }, [url]);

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

  // URL Input UI
  if (!repoResult && !loading) {
    return (
      <div className="space-y-6">
        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        <div className="rounded-xl border border-white/10 bg-[#111111] p-8">
          <div className="mx-auto max-w-xl text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-white/5">
              <svg
                className="h-8 w-8 text-gray-500"
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </div>

            <h3 className="text-lg font-semibold">Analyze GitHub Repository</h3>
            <p className="mt-2 text-sm text-gray-500">
              Enter a public GitHub repository URL to analyze its Python codebase
            </p>

            <div className="mt-6 flex gap-3">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && analyzeGitHub()}
                placeholder="https://github.com/owner/repository"
                className="flex-1 rounded-md border border-white/10 bg-[#0d0d0d] px-4 py-2.5 text-sm text-gray-300 placeholder-gray-600 focus:border-blue-500/50 focus:outline-none"
              />
              <button
                onClick={analyzeGitHub}
                disabled={!url.trim()}
                className="shrink-0 rounded-md bg-white px-6 py-2.5 text-sm font-medium text-black transition-colors hover:bg-gray-200 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Analyze
              </button>
            </div>

            <p className="mt-3 text-xs text-gray-600">
              Only public repositories are supported. Maximum download size: 50 MB.
            </p>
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
        <p className="mt-4 text-sm text-gray-400">
          Downloading and analyzing repository...
        </p>
        <p className="mt-1 text-xs text-gray-600">
          {url}
        </p>
      </div>
    );
  }

  // Results dashboard (same structure as RepositoryView)
  return (
    <div className="space-y-6">
      {/* Source info */}
      {repoResult?.source && (
        <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#111111] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <svg
              className="h-4 w-4 text-gray-400"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
            </svg>
            <span className="text-sm text-gray-400">{repoResult.source.url}</span>
          </div>
          <button
            onClick={() => {
              setRepoResult(null);
              setSelectedFile(null);
              setAiInsights(null);
            }}
            className="rounded-md border border-white/10 px-3 py-1 text-xs text-gray-400 hover:bg-white/5"
          >
            New Analysis
          </button>
        </div>
      )}

      {/* File Detail View */}
      {selectedFileData && (
        <FileDetail
          file={selectedFileData}
          onClose={() => setSelectedFile(null)}
        />
      )}

      {/* Dashboard */}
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
          </div>

          {activeTab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                <Metric label="Python Files" value={repoResult!.repository.python_files} />
                <Metric label="Analyzed" value={repoResult!.repository.analyzed_files} />
                <Metric
                  label="Failed"
                  value={repoResult!.repository.failed_files}
                  color={repoResult!.repository.failed_files > 0 ? "#ef4444" : undefined}
                />
                <Metric label="Total Lines" value={repoResult!.metrics.lines} />
                <Metric label="Total Functions" value={repoResult!.metrics.functions} />
                <Metric label="Total Classes" value={repoResult!.metrics.classes} />
                <Metric label="Total Imports" value={repoResult!.metrics.imports} />
                <Metric label="Total Complexity" value={repoResult!.metrics.complexity} />
              </div>

              {repoResult!.risk_summary && (
                <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
                  <h3 className="mb-4 font-semibold">Risk Distribution</h3>
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-2">
                      <RiskBadge level="low" />
                      <span className="text-lg font-semibold">{repoResult!.risk_summary.low || 0}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <RiskBadge level="medium" />
                      <span className="text-lg font-semibold">{repoResult!.risk_summary.medium || 0}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <RiskBadge level="high" />
                      <span className="text-lg font-semibold">{repoResult!.risk_summary.high || 0}</span>
                    </div>
                  </div>
                </div>
              )}

              {repoResult!.errors && repoResult!.errors.length > 0 && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-5">
                  <h3 className="mb-3 font-semibold text-red-400">
                    Failed Files ({repoResult!.errors.length})
                  </h3>
                  <div className="space-y-2">
                    {repoResult!.errors.map((err) => (
                      <div key={err.path} className="rounded-lg bg-red-500/10 px-4 py-2 text-sm">
                        <span className="font-mono text-red-400">{err.path}</span>
                        <span className="ml-2 text-gray-500">{err.error}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <AIInsights
                insights={aiInsights}
                loading={aiLoading}
                onRequest={requestAIInsights}
                type="repository"
              />
            </div>
          )}

          {activeTab === "files" && (
            <FileExplorer
              files={repoResult!.files}
              selectedFile={selectedFile}
              onSelectFile={setSelectedFile}
            />
          )}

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
