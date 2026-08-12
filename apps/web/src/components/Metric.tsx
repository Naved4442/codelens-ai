"use client";

interface MetricProps {
  label: string;
  value: number | string;
  subtitle?: string;
  color?: string;
}

export default function Metric({
  label,
  value,
  subtitle,
  color,
}: MetricProps) {
  return (
    <div className="rounded-lg border border-white/10 bg-[#0d0d0d] p-4">
      <p className="text-xs text-gray-500">{label}</p>

      <p
        className="mt-2 text-2xl font-semibold"
        style={color ? { color } : undefined}
      >
        {value}
      </p>

      {subtitle && (
        <p className="mt-1 text-xs text-gray-600">{subtitle}</p>
      )}
    </div>
  );
}
