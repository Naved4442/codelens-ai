"use client";

import type { RepositoryFileResult } from "@/types";
import RiskBadge from "./RiskBadge";
import { useState, useMemo } from "react";

interface FileExplorerProps {
  files: RepositoryFileResult[];
  selectedFile: string | null;
  onSelectFile: (path: string) => void;
}

type SortKey =
  | "path"
  | "lines"
  | "functions"
  | "classes"
  | "imports"
  | "complexity"
  | "risk";

type SortDirection = "asc" | "desc";

/* Sort header — defined outside render to satisfy react-hooks/static-components */
function SortHeader({
  label,
  sortKeyValue,
  currentSortKey,
  currentSortDir,
  onSort,
  className = "",
}: {
  label: string;
  sortKeyValue: SortKey;
  currentSortKey: SortKey;
  currentSortDir: SortDirection;
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const active = currentSortKey === sortKeyValue;
  return (
    <th
      onClick={() => onSort(sortKeyValue)}
      className={`cursor-pointer px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wider text-gray-500 transition-colors hover:text-gray-300 ${
        active ? "text-gray-300" : ""
      } ${className}`}
    >
      {label}
      {active && (
        <span className="ml-1">
          {currentSortDir === "asc" ? "↑" : "↓"}
        </span>
      )}
    </th>
  );
}

export default function FileExplorer({
  files,
  selectedFile,
  onSelectFile,
}: FileExplorerProps) {
  const [sortKey, setSortKey] = useState<SortKey>("path");
  const [sortDir, setSortDir] = useState<SortDirection>("asc");
  const [filter, setFilter] = useState("");

  const filteredFiles = useMemo(() => {
    let result = files;

    if (filter) {
      const lower = filter.toLowerCase();
      result = result.filter((f) =>
        f.path.toLowerCase().includes(lower)
      );
    }

    result = [...result].sort((a, b) => {
      let cmp = 0;

      switch (sortKey) {
        case "path":
          cmp = a.path.localeCompare(b.path);
          break;
        case "lines":
          cmp = (a.metrics?.lines || 0) - (b.metrics?.lines || 0);
          break;
        case "functions":
          cmp =
            (a.metrics?.functions || 0) - (b.metrics?.functions || 0);
          break;
        case "classes":
          cmp =
            (a.metrics?.classes || 0) - (b.metrics?.classes || 0);
          break;
        case "imports":
          cmp =
            (a.metrics?.imports || 0) - (b.metrics?.imports || 0);
          break;
        case "complexity":
          cmp =
            (a.metrics?.complexity || 0) -
            (b.metrics?.complexity || 0);
          break;
        case "risk":
          cmp = (a.risk?.score || 0) - (b.risk?.score || 0);
          break;
      }

      return sortDir === "asc" ? cmp : -cmp;
    });

    return result;
  }, [files, sortKey, sortDir, filter]);

  function handleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir(key === "path" ? "asc" : "desc");
    }
  }

  return (
    <div className="rounded-xl border border-white/10 bg-[#111111]">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
        <h3 className="font-semibold">
          File Explorer
          <span className="ml-2 text-xs font-normal text-gray-500">
            {filteredFiles.length} files
          </span>
        </h3>

        <input
          type="text"
          placeholder="Filter files..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="w-48 rounded-md border border-white/10 bg-[#0d0d0d] px-3 py-1.5 text-xs text-gray-300 placeholder-gray-600 focus:border-blue-500/50 focus:outline-none"
        />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-white/5">
              <SortHeader label="File" sortKeyValue="path" currentSortKey={sortKey} currentSortDir={sortDir} onSort={handleSort} className="pl-5" />
              <SortHeader label="Lines" sortKeyValue="lines" currentSortKey={sortKey} currentSortDir={sortDir} onSort={handleSort} />
              <SortHeader label="Functions" sortKeyValue="functions" currentSortKey={sortKey} currentSortDir={sortDir} onSort={handleSort} />
              <SortHeader label="Classes" sortKeyValue="classes" currentSortKey={sortKey} currentSortDir={sortDir} onSort={handleSort} />
              <SortHeader label="Imports" sortKeyValue="imports" currentSortKey={sortKey} currentSortDir={sortDir} onSort={handleSort} />
              <SortHeader label="Complexity" sortKeyValue="complexity" currentSortKey={sortKey} currentSortDir={sortDir} onSort={handleSort} />
              <SortHeader label="Risk" sortKeyValue="risk" currentSortKey={sortKey} currentSortDir={sortDir} onSort={handleSort} />
            </tr>
          </thead>

          <tbody>
            {filteredFiles.map((file) => (
              <tr
                key={file.path}
                onClick={() => onSelectFile(file.path)}
                className={`cursor-pointer border-b border-white/5 transition-colors hover:bg-white/[0.03] ${
                  selectedFile === file.path
                    ? "bg-blue-500/5 hover:bg-blue-500/10"
                    : ""
                }`}
              >
                <td className="max-w-xs truncate pl-5 pr-3 py-3 font-mono text-sm text-blue-400">
                  {file.path}
                </td>
                <td className="px-3 py-3 text-sm text-gray-300">
                  {file.metrics?.lines || 0}
                </td>
                <td className="px-3 py-3 text-sm text-gray-300">
                  {file.metrics?.functions || 0}
                </td>
                <td className="px-3 py-3 text-sm text-gray-300">
                  {file.metrics?.classes || 0}
                </td>
                <td className="px-3 py-3 text-sm text-gray-300">
                  {file.metrics?.imports || 0}
                </td>
                <td className="px-3 py-3 text-sm text-gray-300">
                  {file.metrics?.complexity || 0}
                </td>
                <td className="px-3 py-3">
                  <RiskBadge
                    level={file.risk?.level || "low"}
                    score={file.risk?.score}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredFiles.length === 0 && (
        <div className="p-8 text-center text-sm text-gray-500">
          {filter ? "No files match the filter." : "No files to display."}
        </div>
      )}
    </div>
  );
}
