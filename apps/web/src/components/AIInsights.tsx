"use client";

import type { AIFileInsights, AIRepositoryInsights, AIIssue } from "@/types";

interface AIInsightsProps {
  insights: AIFileInsights | AIRepositoryInsights | null;
  loading: boolean;
  onRequest?: () => void;
  type: "file" | "repository";
}

const SEVERITY_STYLES: Record<string, { bg: string; text: string; border: string }> = {
  low: { bg: "bg-blue-500/10", text: "text-blue-400", border: "border-blue-500/20" },
  medium: { bg: "bg-yellow-500/10", text: "text-yellow-400", border: "border-yellow-500/20" },
  high: { bg: "bg-red-500/10", text: "text-red-400", border: "border-red-500/20" },
};

export default function AIInsights({
  insights,
  loading,
  onRequest,
  type,
}: AIInsightsProps) {
  if (loading) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
        <h3 className="mb-4 font-semibold">AI Insights</h3>
        <div className="flex items-center gap-3 rounded-lg bg-white/[0.03] p-4">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-blue-400 border-t-transparent" />
          <p className="text-sm text-gray-400">Generating AI insights...</p>
        </div>
      </div>
    );
  }

  if (!insights) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
        <h3 className="mb-4 font-semibold">AI Insights</h3>
        <div className="rounded-lg bg-white/[0.03] p-4">
          <p className="text-sm text-gray-500">
            {onRequest
              ? "Click below to generate AI-powered insights."
              : "Run an analysis first to enable AI insights."}
          </p>
          {onRequest && (
            <button
              onClick={onRequest}
              className="mt-3 rounded-md bg-blue-500/20 px-4 py-2 text-sm text-blue-400 transition-colors hover:bg-blue-500/30"
            >
              Generate AI Insights
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!insights.available) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
        <h3 className="mb-4 font-semibold">AI Insights</h3>
        <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/10 p-4">
          <p className="text-sm text-yellow-400">
            {insights.message || "AI insights temporarily unavailable"}
          </p>
        </div>
        {onRequest && (
          <button
            onClick={onRequest}
            className="mt-3 rounded-md bg-blue-500/20 px-4 py-2 text-sm text-blue-400 transition-colors hover:bg-blue-500/30"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  // File insights
  if (type === "file" && "insights" in insights && insights.insights) {
    const data = insights.insights as AIFileInsights["insights"];
    if (!data) return null;

    // Check if we have the new schema (summary field) or legacy schema (explanation field)
    const isNewSchema = "summary" in data;

    if (isNewSchema) {
      return (
        <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold">AI Insights</h3>
            <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs text-green-400">
              AI Generated
            </span>
          </div>

          <div className="space-y-4">
            {/* Summary */}
            {data.summary && (
              <div className="rounded-lg bg-white/[0.03] p-4">
                <h4 className="mb-2 text-sm font-medium text-gray-400">Summary</h4>
                <p className="text-sm text-gray-300">{data.summary}</p>
              </div>
            )}

            {/* Issues */}
            {data.issues && data.issues.length > 0 && (
              <div className="rounded-lg bg-white/[0.03] p-4">
                <h4 className="mb-3 text-sm font-medium text-gray-400">
                  Issues
                  <span className="ml-2 rounded-full bg-white/5 px-2 py-0.5 text-xs text-gray-500">
                    {data.issues.length}
                  </span>
                </h4>
                <div className="space-y-3">
                  {data.issues.map((issue: AIIssue, i: number) => {
                    const style = SEVERITY_STYLES[issue.severity] || SEVERITY_STYLES.low;
                    return (
                      <div
                        key={i}
                        className={`rounded-lg border ${style.border} ${style.bg} p-3`}
                      >
                        <div className="mb-1.5 flex items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-medium uppercase ${style.text} bg-white/5`}
                          >
                            {issue.severity}
                          </span>
                          <span className="text-sm font-medium text-gray-200">
                            {issue.title}
                          </span>
                        </div>
                        <p className="text-sm text-gray-400">{issue.description}</p>
                        {issue.suggestion && (
                          <p className="mt-1.5 text-sm text-gray-500">
                            <span className="text-gray-400">💡 </span>
                            {issue.suggestion}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {data.recommendations && data.recommendations.length > 0 && (
              <InsightSection
                title="Recommendations"
                items={data.recommendations}
                color="text-blue-400"
              />
            )}

            {/* Complexity Explanation */}
            {data.complexity_explanation && (
              <InsightSection
                title="Complexity Analysis"
                items={[data.complexity_explanation]}
              />
            )}

            {/* Security Notes */}
            {data.security_notes && data.security_notes.length > 0 && (
              <InsightSection
                title="Security Notes"
                items={data.security_notes}
                color="text-orange-400"
              />
            )}
          </div>

          {onRequest && (
            <button
              onClick={onRequest}
              className="mt-4 rounded-md bg-white/5 px-4 py-2 text-sm text-gray-400 transition-colors hover:bg-white/10 hover:text-gray-300"
            >
              Re-analyze
            </button>
          )}
        </div>
      );
    }

    // Legacy schema rendering
    return (
      <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold">AI Insights</h3>
          <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs text-green-400">
            AI Generated
          </span>
        </div>

        <div className="space-y-4">
          {data.explanation && (
            <InsightSection title="Explanation" items={[data.explanation]} />
          )}

          {data.complexity_explanation && (
            <InsightSection
              title="Complexity Analysis"
              items={[data.complexity_explanation]}
            />
          )}

          {data.potential_bugs && data.potential_bugs.length > 0 && (
            <InsightSection
              title="Potential Bugs"
              items={data.potential_bugs}
              color="text-red-400"
            />
          )}

          {data.optimization_suggestions &&
            data.optimization_suggestions.length > 0 && (
              <InsightSection
                title="Optimization Suggestions"
                items={data.optimization_suggestions}
                color="text-blue-400"
              />
            )}

          {data.refactoring_suggestions &&
            data.refactoring_suggestions.length > 0 && (
              <InsightSection
                title="Refactoring Suggestions"
                items={data.refactoring_suggestions}
                color="text-purple-400"
              />
            )}

          {data.quality_observations &&
            data.quality_observations.length > 0 && (
              <InsightSection
                title="Quality Observations"
                items={data.quality_observations}
                color="text-gray-300"
              />
            )}
        </div>
      </div>
    );
  }

  // Repository insights
  if (type === "repository" && "insights" in insights && insights.insights) {
    const data = insights.insights as AIRepositoryInsights["insights"];
    if (!data) return null;

    return (
      <div className="rounded-xl border border-white/10 bg-[#111111] p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold">AI Insights</h3>
          <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs text-green-400">
            AI Generated
          </span>
        </div>

        <div className="space-y-4">
          {data.architecture_summary && (
            <InsightSection
              title="Architecture Summary"
              items={[data.architecture_summary]}
            />
          )}

          {data.important_modules && data.important_modules.length > 0 && (
            <InsightSection
              title="Important Modules"
              items={data.important_modules}
              color="text-blue-400"
            />
          )}

          {data.high_risk_files && data.high_risk_files.length > 0 && (
            <InsightSection
              title="High Risk Files"
              items={data.high_risk_files}
              color="text-red-400"
            />
          )}

          {data.dependency_observations &&
            data.dependency_observations.length > 0 && (
              <InsightSection
                title="Dependency Observations"
                items={data.dependency_observations}
                color="text-purple-400"
              />
            )}

          {data.refactoring_priorities &&
            data.refactoring_priorities.length > 0 && (
              <InsightSection
                title="Refactoring Priorities"
                items={data.refactoring_priorities}
                color="text-yellow-400"
              />
            )}

          {data.overall_quality && (
            <InsightSection
              title="Overall Quality"
              items={[data.overall_quality]}
              color="text-gray-300"
            />
          )}
        </div>
      </div>
    );
  }

  return null;
}

function InsightSection({
  title,
  items,
  color = "text-gray-300",
}: {
  title: string;
  items: string[];
  color?: string;
}) {
  return (
    <div className="rounded-lg bg-white/[0.03] p-4">
      <h4 className="mb-2 text-sm font-medium text-gray-400">{title}</h4>
      {items.length === 1 ? (
        <p className={`text-sm ${color}`}>{items[0]}</p>
      ) : (
        <ul className="space-y-1.5">
          {items.map((item, i) => (
            <li key={i} className={`flex items-start gap-2 text-sm ${color}`}>
              <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-current opacity-50" />
              {item}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
