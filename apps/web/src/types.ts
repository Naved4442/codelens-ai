import type { Edge, Node } from "@xyflow/react";

// ─── Single File Analysis ───────────────────────────────────

export interface FunctionInfo {
  name: string;
  line: number;
  complexity: number;
  lines?: number;
  nesting_depth?: number;
}

export interface ClassInfo {
  name: string;
  line: number;
  lines?: number;
  methods?: string[];
}

export interface ImportInfo {
  line: number;
  type: "import" | "from_import";
  module: string;
  alias?: string | null;
  names?: string[];
  level?: number;
}

export interface RiskInfo {
  score: number;
  level: "low" | "medium" | "high";
  reasons: string[];
}

export interface SmellInfo {
  severity: "low" | "medium" | "high";
  type: string;
  message: string;
  file: string;
  line: number;
}

export interface AnalysisResult {
  language: string;

  metrics: {
    lines: number;
    functions: number;
    classes: number;
    imports: number;
    complexity: number;
    nesting_depth?: number;
  };

  functions: FunctionInfo[];
  classes: ClassInfo[];
  imports: ImportInfo[];

  ast: {
    nodes: Node[];
    edges: Edge[];
  };

  risk: RiskInfo;
  smells: SmellInfo[];
}

// ─── Repository Analysis ────────────────────────────────────

export interface RepositoryFileResult {
  path: string;
  metrics: AnalysisResult["metrics"];
  functions: FunctionInfo[];
  classes: ClassInfo[];
  imports: ImportInfo[];
  risk: RiskInfo;
  smells: SmellInfo[];
  ast: {
    nodes: Node[];
    edges: Edge[];
  };
}

export interface DependencyNode {
  id: string;
  label: string;
  lines: number;
  complexity: number;
  risk_level: string;
}

export interface DependencyEdge {
  source: string;
  target: string;
  module: string;
}

export interface DependencyGraph {
  nodes: DependencyNode[];
  edges: DependencyEdge[];
}

export interface RepositoryResult {
  repository: {
    python_files: number;
    analyzed_files: number;
    failed_files: number;
  };

  metrics: {
    lines: number;
    functions: number;
    classes: number;
    imports: number;
    complexity: number;
  };

  files: RepositoryFileResult[];
  errors: { path: string; error: string }[];
  dependency_graph: DependencyGraph;
  risk_summary: {
    low: number;
    medium: number;
    high: number;
  };
  smells: SmellInfo[];
  source?: {
    type: string;
    url: string;
  };
}

export interface AIIssue {
  severity: "low" | "medium" | "high";
  title: string;
  description: string;
  suggestion: string;
}

export interface AIFileInsights {
  available: boolean;
  message?: string;
  insights?: {
    // New unified schema
    summary?: string;
    issues?: AIIssue[];
    recommendations?: string[];
    complexity_explanation?: string;
    security_notes?: string[];
    // Legacy schema (backward compat)
    explanation?: string;
    potential_bugs?: string[];
    optimization_suggestions?: string[];
    refactoring_suggestions?: string[];
    quality_observations?: string[];
  };
}

export interface AIRepositoryInsights {
  available: boolean;
  message?: string;
  insights?: {
    architecture_summary: string;
    important_modules: string[];
    high_risk_files: string[];
    dependency_observations: string[];
    refactoring_priorities: string[];
    overall_quality: string;
  };
}

// ─── API Configuration ─────────────────────────────────────

export const API_BASE = "http://localhost:8000";
