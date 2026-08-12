# CodeLens AI — Architecture

## Overview

CodeLens AI is a monorepo containing two services:

- **Frontend** (`apps/web/`) — Next.js 16 application
- **Backend** (`services/api/`) — FastAPI Python application

The system follows a clean separation of concerns with the frontend handling all UI and the backend performing all analysis.

## System Architecture

```mermaid
graph TB
    subgraph Frontend["Frontend (Next.js)"]
        UI["React UI"]
        Monaco["Monaco Editor"]
        ReactFlow["@xyflow/react"]
    end

    subgraph Backend["Backend (FastAPI)"]
        API["REST API"]
        
        subgraph Analysis["Analysis Engine"]
            PA["Python Analyzer"]
            RE["Risk Engine"]
            SD["Smell Detector"]
        end
        
        subgraph Repository["Repository Engine"]
            RA["Repository Analyzer"]
            DG["Dependency Graph"]
        end
        
        subgraph Services["External Services"]
            AI["AI Service"]
            GH["GitHub Service"]
        end
    end

    subgraph External["External"]
        LLM["LLM Provider\n(Gemini/OpenAI)"]
        GitHub["GitHub API"]
    end

    UI --> API
    Monaco --> UI
    ReactFlow --> UI
    
    API --> PA
    API --> RA
    API --> AI
    API --> GH
    
    PA --> RE
    PA --> SD
    RA --> PA
    RA --> DG
    
    AI --> LLM
    GH --> GitHub
```

## Request Flow

### Single File Analysis

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant Analyzer
    participant AST as Python AST

    User->>Frontend: Write code in editor
    User->>Frontend: Click "Analyze"
    Frontend->>API: POST /api/v1/analyze
    API->>Analyzer: analyze_python_code(code)
    Analyzer->>AST: ast.parse(code)
    AST-->>Analyzer: Parse tree
    Analyzer->>Analyzer: Calculate metrics
    Analyzer->>Analyzer: Calculate risk
    Analyzer->>Analyzer: Detect smells
    Analyzer->>Analyzer: Build AST graph
    Analyzer-->>API: Analysis result
    API-->>Frontend: JSON response
    Frontend-->>User: Display metrics, AST, risk, smells
```

### Repository Analysis

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant RepoAnalyzer
    participant FileAnalyzer

    User->>Frontend: Upload ZIP / Enter GitHub URL
    Frontend->>API: POST /api/v1/repository/analyze
    API->>RepoAnalyzer: analyze_repository(zip_bytes)
    RepoAnalyzer->>RepoAnalyzer: Safe extraction
    RepoAnalyzer->>RepoAnalyzer: Find Python files
    
    loop For each Python file
        RepoAnalyzer->>FileAnalyzer: analyze_python_code(code, filename)
        FileAnalyzer-->>RepoAnalyzer: File analysis result
    end
    
    RepoAnalyzer->>RepoAnalyzer: Build dependency graph
    RepoAnalyzer->>RepoAnalyzer: Aggregate metrics
    RepoAnalyzer-->>API: Repository result
    API-->>Frontend: JSON response
    Frontend-->>User: Display dashboard
```

## Module Structure

### Backend (`services/api/`)

```
app/
├── __init__.py
├── main.py                 # FastAPI app, routes, request models
├── analyzer/
│   ├── __init__.py
│   └── python_analyzer.py  # AST parsing, metrics, risk, smells, graph
├── repository/
│   ├── __init__.py
│   └── analyzer.py         # ZIP handling, multi-file analysis, dependency graph
└── services/
    ├── __init__.py
    ├── ai_service.py        # LLM integration (Gemini/OpenAI)
    └── github_service.py    # GitHub repository download
```

### Frontend (`apps/web/`)

```
src/
├── types.ts                  # Shared TypeScript interfaces
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx              # Main tabbed application
└── components/
    ├── CodeEditor.tsx         # Monaco editor wrapper
    ├── Metric.tsx             # Metric card component
    ├── RiskBadge.tsx          # Risk level badge
    ├── SmellsList.tsx         # Code smell list
    ├── FileExplorer.tsx       # Sortable file table
    ├── FileDetail.tsx         # Selected file detail view
    ├── AIInsights.tsx         # AI insights panel
    ├── SingleFileView.tsx     # Single file analysis mode
    ├── RepositoryView.tsx     # Repository upload + dashboard
    ├── GitHubView.tsx         # GitHub URL analysis
    └── visualizer/
        ├── ASTGraph.tsx       # AST tree visualization
        └── DependencyGraph.tsx # Dependency graph visualization
```

## Key Design Decisions

### Deterministic Analysis First
All code quality metrics, risk scores, and smell detection use deterministic static analysis rules. The AI layer is optional and additive — the tool is fully functional without any AI provider configured.

### Structured AI Prompts
Rather than sending raw source code to an LLM, the AI service sends structured analysis results (metrics, detected functions, risk scores, smells) along with code excerpts. This produces more focused insights and reduces token usage.

### Security by Default
Repository analysis treats all uploaded code as untrusted:
- Path traversal prevention during ZIP extraction
- File size and count limits
- SSRF prevention for GitHub URLs
- No code execution — files are only parsed via `ast.parse()`

### Monorepo Structure
The project uses a monorepo layout (`apps/`, `services/`) that keeps frontend and backend co-located while maintaining clear separation. This makes it easy to reason about the architecture and deploy independently.

## Data Flow

```mermaid
graph LR
    Code["Python Code"] --> AST["ast.parse()"]
    AST --> Metrics["Metrics\n(lines, functions, classes)"]
    AST --> Complexity["Cyclomatic\nComplexity"]
    AST --> Nesting["Nesting\nDepth"]
    AST --> Graph["AST Graph\n(nodes + edges)"]
    AST --> Imports["Import\nExtraction"]
    
    Metrics --> Risk["Risk Score"]
    Complexity --> Risk
    Nesting --> Risk
    
    AST --> Smells["Code Smell\nDetection"]
    
    Imports --> Dependencies["Dependency\nGraph"]
    
    Risk --> AI["AI Service"]
    Smells --> AI
    Metrics --> AI
    
    AI --> Insights["Engineering\nInsights"]
```
