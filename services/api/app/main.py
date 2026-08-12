import zipfile
import logging

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.analyzer.python_analyzer import analyze_python_code
from app.repository.analyzer import analyze_repository
from app.services import ai_service
from app.services.github_service import (
    download_repository,
    validate_github_url,
    GitHubError,
)

logger = logging.getLogger(__name__)

app = FastAPI(
    title="CodeLens AI API",
    version="1.0.0",
    description="Backend API for CodeLens AI — an AI-powered code analysis platform.",
)


# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Request Models ──────────────────────────────────────────

class CodeRequest(BaseModel):
    code: str
    language: str = "python"


class GitHubRequest(BaseModel):
    url: str = Field(
        ...,
        description="Public GitHub repository URL",
        examples=["https://github.com/user/repository"],
    )


class AIAnalyzeRequest(BaseModel):
    code: str
    analysis: dict = {}


class AIFileRequest(BaseModel):
    code: str
    metrics: dict
    functions: list
    classes: list
    smells: list = []
    risk: dict = {}


class AIRepositoryRequest(BaseModel):
    metrics: dict
    files: list
    dependency_graph: dict = {}
    smells: list = []
    risk_summary: dict = {}


# ─── Health Check ────────────────────────────────────────────

@app.get("/health")
def health():
    return {
        "status": "ok",
        "service": "codelens-api",
        "version": "1.0.0",
        "ai_available": ai_service.is_available(),
    }


# ─── Single File Analysis ───────────────────────────────────

@app.post("/api/v1/analyze")
def analyze_code(request: CodeRequest):

    language = request.language.lower().strip()

    if language != "python":
        raise HTTPException(
            status_code=400,
            detail="Currently only Python analysis is supported.",
        )

    if not request.code.strip():
        raise HTTPException(
            status_code=400,
            detail="Code cannot be empty.",
        )

    try:
        result = analyze_python_code(request.code)
        return result

    except SyntaxError as error:
        raise HTTPException(
            status_code=400,
            detail={
                "message": "Invalid Python syntax.",
                "line": error.lineno,
                "offset": error.offset,
                "text": error.text.strip()
                if error.text
                else None,
            },
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Analysis failed: {str(error)}",
        )


# ─── Repository ZIP Analysis ────────────────────────────────

@app.post("/api/v1/repository/analyze")
async def analyze_repository_endpoint(
    file: UploadFile = File(...)
):
    if not file.filename:
        raise HTTPException(
            status_code=400,
            detail="No file provided.",
        )

    if not file.filename.lower().endswith(".zip"):
        raise HTTPException(
            status_code=400,
            detail="Only ZIP repositories are supported.",
        )

    try:
        contents = await file.read()

        result = analyze_repository(contents)

        return result

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except zipfile.BadZipFile:
        raise HTTPException(
            status_code=400,
            detail="Invalid ZIP archive.",
        )

    except Exception as error:
        logger.exception("Repository analysis failed")
        raise HTTPException(
            status_code=500,
            detail=f"Repository analysis failed: {str(error)}",
        )


# ─── GitHub Repository Analysis ─────────────────────────────

@app.post("/api/v1/github/analyze")
async def analyze_github_repository(request: GitHubRequest):
    try:
        # Validate URL first
        validate_github_url(request.url)

        # Download the repository
        zip_bytes = await download_repository(request.url)

        # Analyze using existing repository analyzer
        result = analyze_repository(zip_bytes)

        # Add GitHub metadata
        result["source"] = {
            "type": "github",
            "url": request.url,
        }

        return result

    except GitHubError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except zipfile.BadZipFile:
        raise HTTPException(
            status_code=400,
            detail="Downloaded archive is not a valid ZIP file.",
        )

    except Exception as error:
        logger.exception("GitHub analysis failed")
        raise HTTPException(
            status_code=500,
            detail=f"GitHub repository analysis failed: {str(error)}",
        )


# ─── AI Insights ────────────────────────────────────────────


@app.post("/api/v1/ai/analyze")
async def ai_analyze(request: AIAnalyzeRequest):
    """Unified AI analysis endpoint — sends code + static analysis to Gemini."""
    try:
        result = await ai_service.analyze_code_with_context(
            code=request.code,
            analysis=request.analysis,
        )
        return result

    except Exception as error:
        logger.exception("AI analysis failed")
        raise HTTPException(
            status_code=500,
            detail=f"AI analysis failed: {str(error)}",
        )


@app.post("/api/v1/ai/analyze/file")
async def ai_analyze_file(request: AIFileRequest):
    try:
        result = await ai_service.analyze_file(
            code=request.code,
            metrics=request.metrics,
            functions=request.functions,
            classes=request.classes,
            smells=request.smells,
            risk=request.risk,
        )
        return result

    except Exception as error:
        logger.exception("AI file analysis failed")
        raise HTTPException(
            status_code=500,
            detail=f"AI analysis failed: {str(error)}",
        )


@app.post("/api/v1/ai/analyze/repository")
async def ai_analyze_repository(request: AIRepositoryRequest):
    try:
        result = await ai_service.analyze_repository(
            metrics=request.metrics,
            files=request.files,
            dependency_graph=request.dependency_graph,
            smells=request.smells,
            risk_summary=request.risk_summary,
        )
        return result

    except Exception as error:
        logger.exception("AI repository analysis failed")
        raise HTTPException(
            status_code=500,
            detail=f"AI analysis failed: {str(error)}",
        )