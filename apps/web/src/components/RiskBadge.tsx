"use client";

interface RiskBadgeProps {
  level: "low" | "medium" | "high";
  score?: number;
}

const RISK_STYLES = {
  low: {
    bg: "bg-green-500/10",
    border: "border-green-500/20",
    text: "text-green-400",
    label: "Low Risk",
  },
  medium: {
    bg: "bg-yellow-500/10",
    border: "border-yellow-500/20",
    text: "text-yellow-400",
    label: "Medium Risk",
  },
  high: {
    bg: "bg-red-500/10",
    border: "border-red-500/20",
    text: "text-red-400",
    label: "High Risk",
  },
};

export default function RiskBadge({ level, score }: RiskBadgeProps) {
  const style = RISK_STYLES[level] || RISK_STYLES.low;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${style.bg} ${style.border} ${style.text}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          level === "low"
            ? "bg-green-400"
            : level === "medium"
            ? "bg-yellow-400"
            : "bg-red-400"
        }`}
      />
      {style.label}
      {score !== undefined && (
        <span className="opacity-70">({score})</span>
      )}
    </span>
  );
}
