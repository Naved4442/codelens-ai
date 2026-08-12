"""
AI Service — Gemini-powered code analysis insights.

Uses the official Google GenAI Python SDK (google-genai).
Reads GEMINI_API_KEY from environment variables.

If no API key is configured, the service degrades gracefully,
returning a message that AI insights are unavailable.
"""

import json
import os
import logging
from typing import Any

from dotenv import load_dotenv
from google import genai
from google.genai import types

logger = logging.getLogger(__name__)

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = "gemini-3.6-flash"


def is_available() -> bool:
    """Check if AI service is configured and available."""
    return bool(GEMINI_API_KEY) and GEMINI_API_KEY != "YOUR_KEY_HERE"


def _unavailable_response() -> dict:
    return {
        "available": False,
        "message": "AI insights unavailable. Configure a Gemini API key to enable this feature.",
    }


def _get_client() -> genai.Client:
    """Create a Gemini client with the configured API key."""
    return genai.Client(api_key=GEMINI_API_KEY)


def _parse_json_response(text: str) -> dict:
    """Parse JSON from Gemini response, stripping markdown fences if present."""
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        text = "\n".join(lines[1:])
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()
    return json.loads(text)


# ─── Unified Analysis Endpoint ──────────────────────────────


def _build_unified_prompt(code: str, analysis: dict) -> str:
    """Build a structured prompt for the POST /api/v1/ai/analyze endpoint."""

    code_excerpt = code[:4000] if len(code) > 4000 else code

    metrics = analysis.get("metrics", {})
    functions = analysis.get("functions", [])
    classes = analysis.get("classes", [])
    smells = analysis.get("smells", [])
    risk = analysis.get("risk", {})

    return f"""You are an expert software engineer performing a code review.

INSTRUCTIONS:
- Analyze the code below. Do NOT execute it.
- Do NOT invent vulnerabilities that don't exist in the code.
- Clearly distinguish confirmed issues from suggestions.
- Keep all recommendations practical and actionable.
- Explain complexity in simple developer language.
- Focus on: maintainability, correctness, performance, security, and code quality.

## Code
```python
{code_excerpt}
```

## Static Analysis Results
- Lines: {metrics.get('lines', 0)}
- Functions: {metrics.get('functions', 0)}
- Classes: {metrics.get('classes', 0)}
- Imports: {metrics.get('imports', 0)}
- Cyclomatic Complexity: {metrics.get('complexity', 0)}
- Max Nesting Depth: {metrics.get('nesting_depth', 0)}

## Risk Assessment
- Score: {risk.get('score', 0)}/100
- Level: {risk.get('level', 'low')}
- Reasons: {', '.join(risk.get('reasons', []))}

## Detected Functions
{json.dumps(functions[:20], indent=2)}

## Detected Classes
{json.dumps(classes[:20], indent=2)}

## Code Smells
{json.dumps(smells[:20], indent=2)}

Respond with ONLY valid JSON (no markdown fences) using these exact keys:

{{
  "summary": "Short explanation of what the code does (2-3 sentences)",
  "issues": [
    {{
      "severity": "low|medium|high",
      "title": "Short issue title",
      "description": "What the issue is",
      "suggestion": "How to fix it"
    }}
  ],
  "recommendations": ["Practical recommendation strings"],
  "complexity_explanation": "Why the complexity is what it is, in simple terms",
  "security_notes": ["Security observations about this code"]
}}

If no issues are found, return an empty array for issues.
If no security concerns exist, return an empty array for security_notes."""


async def analyze_code_with_context(code: str, analysis: dict) -> dict:
    """
    Generate AI insights for code with its static analysis context.
    Used by the POST /api/v1/ai/analyze endpoint.
    """
    if not is_available():
        return _unavailable_response()

    try:
        client = _get_client()
        prompt = _build_unified_prompt(code, analysis)

        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                temperature=0.3,
                max_output_tokens=2048,
            ),
        )

        text = response.text or "{}"
        insights = _parse_json_response(text)

        return {
            "available": True,
            "insights": insights,
        }
    except Exception as e:
        logger.error(f"AI analysis failed: {e}")
        return {
            "available": False,
            "message": f"AI analysis failed: {str(e)}",
        }


# ─── File Analysis (existing endpoint) ──────────────────────


def _build_file_prompt(
    code: str,
    metrics: dict,
    functions: list,
    classes: list,
    smells: list,
    risk: dict,
) -> str:
    """Build a structured prompt for single-file analysis."""

    code_excerpt = code[:3000] if len(code) > 3000 else code

    return f"""You are an expert software engineer analyzing Python code.

INSTRUCTIONS:
- Analyze the code below. Do NOT execute it.
- Do NOT invent vulnerabilities that don't exist.
- Distinguish confirmed issues from suggestions.
- Keep recommendations practical and actionable.
- Explain complexity in simple developer language.
- Focus on: maintainability, correctness, performance, security, and code quality.

## Code
```python
{code_excerpt}
```

## Metrics
- Lines: {metrics.get('lines', 0)}
- Functions: {metrics.get('functions', 0)}
- Classes: {metrics.get('classes', 0)}
- Imports: {metrics.get('imports', 0)}
- Cyclomatic Complexity: {metrics.get('complexity', 0)}
- Max Nesting Depth: {metrics.get('nesting_depth', 0)}

## Risk Assessment
- Score: {risk.get('score', 0)}/100
- Level: {risk.get('level', 'low')}
- Reasons: {', '.join(risk.get('reasons', []))}

## Detected Functions
{json.dumps(functions[:20], indent=2)}

## Detected Classes
{json.dumps(classes[:20], indent=2)}

## Code Smells Detected
{json.dumps(smells[:20], indent=2)}

Provide a JSON response with these exact keys:
1. "explanation" — Brief explanation of what this code does (2-3 sentences)
2. "complexity_explanation" — Why the complexity is what it is
3. "potential_bugs" — Array of potential bugs or issues
4. "optimization_suggestions" — Array of performance/optimization suggestions
5. "refactoring_suggestions" — Array of refactoring recommendations
6. "quality_observations" — Array of engineering quality observations

Respond with ONLY valid JSON, no markdown formatting."""


def _build_repository_prompt(
    metrics: dict,
    files: list,
    dependency_graph: dict,
    smells: list,
    risk_summary: dict,
) -> str:
    """Build a structured prompt for repository analysis."""

    high_risk_files = [
        {"path": f["path"], "risk": f.get("risk", {}), "metrics": f.get("metrics", {})}
        for f in files
        if f.get("risk", {}).get("level") in ("high", "medium")
    ][:15]

    return f"""You are an expert software architect analyzing a Python repository.

INSTRUCTIONS:
- Analyze the repository structure. Do NOT execute any code.
- Do NOT invent issues that don't exist.
- Keep recommendations practical and actionable.
- Focus on: architecture, maintainability, correctness, performance, and code quality.

## Repository Metrics
- Total Lines: {metrics.get('lines', 0)}
- Total Functions: {metrics.get('functions', 0)}
- Total Classes: {metrics.get('classes', 0)}
- Total Imports: {metrics.get('imports', 0)}
- Total Complexity: {metrics.get('complexity', 0)}
- Files Analyzed: {len(files)}

## Risk Summary
- Low risk files: {risk_summary.get('low', 0)}
- Medium risk files: {risk_summary.get('medium', 0)}
- High risk files: {risk_summary.get('high', 0)}

## High/Medium Risk Files
{json.dumps(high_risk_files, indent=2)}

## Dependency Graph
- Nodes: {len(dependency_graph.get('nodes', []))}
- Edges: {len(dependency_graph.get('edges', []))}

## Code Smells (top 20)
{json.dumps(smells[:20], indent=2)}

## File List
{json.dumps([f["path"] for f in files[:50]], indent=2)}

Provide a JSON response with these exact keys:
1. "architecture_summary" — Overview of the repository architecture (2-3 sentences)
2. "important_modules" — Array of important modules/files and why
3. "high_risk_files" — Array of concerning files with explanations
4. "dependency_observations" — Array of observations about the dependency structure
5. "refactoring_priorities" — Array of prioritized refactoring suggestions
6. "overall_quality" — Brief overall quality assessment

Respond with ONLY valid JSON, no markdown formatting."""


async def _call_gemini(prompt: str) -> dict:
    """Call Google Gemini API using the official SDK."""
    client = _get_client()

    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
        config=types.GenerateContentConfig(
            temperature=0.3,
            max_output_tokens=2048,
        ),
    )

    text = response.text or "{}"
    return _parse_json_response(text)


async def analyze_file(
    code: str,
    metrics: dict,
    functions: list,
    classes: list,
    smells: list,
    risk: dict,
) -> dict:
    """
    Generate AI insights for a single file.
    Returns structured insights or unavailable message.
    """
    if not is_available():
        return _unavailable_response()

    try:
        prompt = _build_file_prompt(
            code, metrics, functions, classes, smells, risk
        )
        insights = await _call_gemini(prompt)
        return {
            "available": True,
            "insights": insights,
        }
    except Exception as e:
        logger.error(f"AI analysis failed: {e}")
        return {
            "available": False,
            "message": f"AI analysis failed: {str(e)}",
        }


async def analyze_repository(
    metrics: dict,
    files: list,
    dependency_graph: dict,
    smells: list,
    risk_summary: dict,
) -> dict:
    """
    Generate AI insights for a repository.
    Returns structured insights or unavailable message.
    """
    if not is_available():
        return _unavailable_response()

    try:
        prompt = _build_repository_prompt(
            metrics, files, dependency_graph, smells, risk_summary
        )
        insights = await _call_gemini(prompt)
        return {
            "available": True,
            "insights": insights,
        }
    except Exception as e:
        logger.error(f"AI repository analysis failed: {e}")
        return {
            "available": False,
            "message": f"AI analysis failed: {str(e)}",
        }
