# CodeLens AI

AI-powered code intelligence platform for static analysis, AST visualization, repository analysis, dependency mapping, risk scoring, and Gemini-powered code insights.

## Overview

CodeLens AI is a modern developer tool that helps engineers understand, analyze, and improve their Python codebases. By combining static analysis metrics with an interactive visual approach and Gemini-powered AI insights, CodeLens AI surfaces complexity, detects code smells, and identifies architectural risks.

## Features

- **Single-file Analysis**: Analyze Python code instantly with metrics for lines, functions, classes, imports, cyclomatic complexity, and nesting depth.
- **Repository ZIP Analysis**: Upload entire repositories to analyze dependencies, generate per-file metrics, and view a comprehensive risk summary.
- **Interactive AST Visualization**: Explore abstract syntax trees (AST) through an interactive, visually stunning React Flow graph.
- **Code Smell Detection**: Automatically detect common Python code smells like mutable defaults and bare except clauses.
- **Risk Scoring**: Evaluate files and repositories based on a proprietary risk heuristic combining complexity and structural red flags.
- **Dependency Analysis**: Map internal repository imports visually.
- **Gemini AI Insights**: Secure, server-side integration with the official Google GenAI SDK (using `gemini-3.6-flash`) to provide structured architectural summaries, complexity explanations, and security notes.

## Tech Stack

### Frontend
- **Framework**: Next.js (React)
- **Editor**: Monaco Editor
- **Visualization**: React Flow (`@xyflow/react`)
- **Styling**: Tailwind CSS, Dark Theme aesthetics
- **Language**: TypeScript

### Backend
- **Framework**: FastAPI (Python)
- **Server**: Uvicorn
- **AI Integration**: Google GenAI Python SDK (`google-genai`)
- **Testing**: Pytest

## Project Structure

```
codelens-ai/
├── apps/
│   └── web/                 # Next.js Frontend
│       ├── package.json
│       └── src/
├── services/
│   └── api/                 # FastAPI Backend
│       ├── app/
│       ├── tests/
│       ├── requirements.txt
│       └── .env.example
├── docs/                    # Additional Documentation
├── infrastructure/          # Deployment Configs
├── README.md
└── .gitignore
```

## Installation

### Prerequisites
- Node.js >= 20.9.0
- Python >= 3.10

### 1. Backend Setup

The backend handles the static analysis and securely communicates with the Gemini API.

```bash
cd services/api
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

**Environment Variables**  
Edit `services/api/.env` and add your real Gemini API key:
```env
GEMINI_API_KEY=your_gemini_api_key_here
```
*Note: The `.env` file is excluded via `.gitignore` and must never be committed.*

### 2. Frontend Setup

The frontend provides the interactive user interface.

```bash
cd apps/web
npm install
```

## Running the Application

Start the backend (runs on port 8000):
```bash
cd services/api
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```
API documentation will be available at: [http://localhost:8000/docs](http://localhost:8000/docs)

Start the frontend (runs on port 3001):
```bash
cd apps/web
npm run dev -- --port 3001
```
Open [http://localhost:3001](http://localhost:3001) in your browser.

## API Endpoints

- `GET /health` - Health check and AI availability status.
- `POST /api/v1/analyze` - Single-file Python static analysis.
- `POST /api/v1/repository/analyze` - Analyze a ZIP archive of Python files.
- `POST /api/v1/ai/analyze` - Generate AI insights combining code and static analysis context.

## Testing

The backend includes a comprehensive test suite (61 tests) covering analyzers, routing, and AI grace degradation.

```bash
cd services/api
source .venv/bin/activate
pytest -v
```

## Security

CodeLens AI is designed with security in mind:
- **No Client-side Secrets**: The Gemini API key is intentionally kept server-side.
- **Graceful Degradation**: If the API key is absent, the backend safely disables AI features without breaking the core static analysis.
- **No Execution**: The analyzer inspects AST structures statically and never executes user-provided code.

## Current Status & Future Improvements

**Current**: Fully functional Python static analysis, interactive AST, repository ZIP uploads, and server-side Gemini AI insights.  
**Future**: Support for additional languages (JavaScript/TypeScript), direct GitHub repository URL ingestion, and advanced cross-file refactoring suggestions.
