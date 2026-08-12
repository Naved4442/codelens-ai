"use client";

import type { RepositoryFileResult } from "@/types";
import Metric from "./Metric";
import RiskBadge from "./RiskBadge";
import SmellsList from "./SmellsList";
import ASTGraph from "./visualizer/ASTGraph";

interface FileDetailProps {
  file: RepositoryFileResult;
  onClose: () => void;
}

export default function FileDetail({ file, onClose }: FileDetailProps) {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#111111] px-5 py-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <h3 className="truncate font-mono text-sm font-semibold text-blue-400">
              {file.path}
            </h3>
            <RiskBadge
              level={file.risk?.level || "low"}
              score={file.risk?.score}
            />
          </div>
          {file.risk?.reasons && file.risk.reasons.length > 0 && (
            <p className="mt-1 text-xs text-gray-500">
              {file.risk.reasons.join(" · ")}
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          className="ml-4 shrink-0 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-gray-400 transition-colors hover:bg-white/5 hover:text-white"
        >
          ✕ Close
        </button>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        <Metric label="Lines" value={file.metrics?.lines || 0} />
        <Metric label="Functions" value={file.metrics?.functions || 0} />
        <Metric label="Classes" value={file.metrics?.classes || 0} />
        <Metric label="Imports" value={file.metrics?.imports || 0} />
        <Metric label="Complexity" value={file.metrics?.complexity || 0} />
        <Metric
          label="Nesting Depth"
          value={file.metrics?.nesting_depth || 0}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Functions */}
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <h4 className="mb-4 font-semibold">
            Functions
            <span className="ml-2 text-xs font-normal text-gray-500">
              {file.functions?.length || 0}
            </span>
          </h4>

          {file.functions && file.functions.length > 0 ? (
            <div className="space-y-2">
              {file.functions.map((func) => (
                <div
                  key={`${func.name}-${func.line}`}
                  className="flex items-center justify-between rounded-lg bg-white/[0.03] px-4 py-3"
                >
                  <span className="font-mono text-sm text-blue-400">
                    {func.name}()
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-gray-500">
                      L{func.line}
                    </span>
                    <span className="rounded-md bg-white/5 px-2 py-1 text-xs text-gray-400">
                      C:{func.complexity}
                    </span>
                    {func.lines != null && (
                      <span className="rounded-md bg-white/5 px-2 py-1 text-xs text-gray-400">
                        {func.lines}L
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No functions detected.</p>
          )}
        </div>

        {/* Classes */}
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <h4 className="mb-4 font-semibold">
            Classes
            <span className="ml-2 text-xs font-normal text-gray-500">
              {file.classes?.length || 0}
            </span>
          </h4>

          {file.classes && file.classes.length > 0 ? (
            <div className="space-y-2">
              {file.classes.map((cls) => (
                <div
                  key={`${cls.name}-${cls.line}`}
                  className="rounded-lg bg-white/[0.03] px-4 py-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm text-purple-400">
                      {cls.name}
                    </span>
                    <span className="text-xs text-gray-500">
                      L{cls.line}
                    </span>
                  </div>
                  {cls.methods && cls.methods.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {cls.methods.map((m) => (
                        <span
                          key={m}
                          className="rounded bg-white/5 px-1.5 py-0.5 text-xs text-gray-500"
                        >
                          {m}()
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">No classes detected.</p>
          )}
        </div>
      </div>

      {/* Code Smells */}
      {file.smells && file.smells.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <h4 className="mb-4 font-semibold">
            Code Smells
            <span className="ml-2 text-xs font-normal text-gray-500">
              {file.smells.length}
            </span>
          </h4>
          <SmellsList smells={file.smells} />
        </div>
      )}

      {/* AST */}
      {file.ast && file.ast.nodes && file.ast.nodes.length > 0 && (
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h4 className="font-semibold">AST Visualization</h4>
              <p className="mt-1 text-xs text-gray-500">
                Abstract syntax tree for {file.path}
              </p>
            </div>
            <span className="text-xs text-gray-500">
              {file.ast.nodes.length} nodes
            </span>
          </div>
          <ASTGraph nodes={file.ast.nodes} edges={file.ast.edges} />
        </div>
      )}
    </div>
  );
}
