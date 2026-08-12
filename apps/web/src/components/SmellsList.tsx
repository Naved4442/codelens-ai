"use client";

import type { SmellInfo } from "@/types";

interface SmellsListProps {
  smells: SmellInfo[];
  maxItems?: number;
}

const SEVERITY_STYLES = {
  low: {
    bg: "bg-blue-500/10",
    border: "border-blue-500/20",
    text: "text-blue-400",
    dot: "bg-blue-400",
  },
  medium: {
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/20",
    text: "text-yellow-400",
    dot: "bg-yellow-400",
  },
  high: {
    bg: "bg-red-500/10",
    border: "border-red-500/20",
    text: "text-red-400",
    dot: "bg-red-400",
  },
};

const SMELL_TYPE_LABELS: Record<string, string> = {
  long_function: "Long Function",
  high_complexity: "High Complexity",
  deep_nesting: "Deep Nesting",
  large_file: "Large File",
  excessive_imports: "Excessive Imports",
  large_class: "Large Class",
  bare_except: "Bare Except",
  mutable_default: "Mutable Default",
  todo_comment: "TODO/FIXME",
};

export default function SmellsList({
  smells,
  maxItems,
}: SmellsListProps) {
  const displayed = maxItems ? smells.slice(0, maxItems) : smells;
  const remaining = maxItems ? Math.max(0, smells.length - maxItems) : 0;

  if (smells.length === 0) {
    return (
      <p className="text-sm text-gray-500">
        No code smells detected. ✓
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {displayed.map((smell, i) => {
        const style =
          SEVERITY_STYLES[smell.severity] || SEVERITY_STYLES.low;
        return (
          <div
            key={`${smell.type}-${smell.line}-${i}`}
            className={`rounded-lg border px-4 py-3 ${style.bg} ${style.border}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`}
                  />
                  <span className={`text-sm font-medium ${style.text}`}>
                    {SMELL_TYPE_LABELS[smell.type] || smell.type}
                  </span>
                </div>
                <p className="mt-1 text-xs text-gray-400">
                  {smell.message}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {smell.file !== "<input>" && (
                  <span className="text-xs text-gray-500">
                    {smell.file}
                  </span>
                )}
                <span className="rounded bg-white/5 px-1.5 py-0.5 text-xs text-gray-500">
                  L{smell.line}
                </span>
              </div>
            </div>
          </div>
        );
      })}

      {remaining > 0 && (
        <p className="text-center text-xs text-gray-500">
          +{remaining} more issues
        </p>
      )}
    </div>
  );
}
