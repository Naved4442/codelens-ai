"""Tests for the API endpoints."""

import io
import zipfile
import pytest
from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


# ─── Health Check ────────────────────────────────────────────


def test_health_endpoint():
    response = client.get("/health")

    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "codelens-api"
    assert "version" in data


# ─── Single File Analysis ───────────────────────────────────


def test_analyze_valid_python():
    response = client.post(
        "/api/v1/analyze",
        json={"code": "def hello():\n    return 1\n", "language": "python"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["language"] == "python"
    assert "metrics" in data
    assert "functions" in data
    assert "ast" in data
    assert "risk" in data
    assert "smells" in data


def test_analyze_empty_code():
    response = client.post(
        "/api/v1/analyze",
        json={"code": "   ", "language": "python"},
    )

    assert response.status_code == 400


def test_analyze_syntax_error():
    response = client.post(
        "/api/v1/analyze",
        json={"code": "def broken(:\n    pass", "language": "python"},
    )

    assert response.status_code == 400
    data = response.json()
    assert "syntax" in data["detail"]["message"].lower()


def test_analyze_unsupported_language():
    response = client.post(
        "/api/v1/analyze",
        json={"code": "console.log('hi')", "language": "javascript"},
    )

    assert response.status_code == 400


def test_analyze_returns_metrics():
    response = client.post(
        "/api/v1/analyze",
        json={
            "code": "import os\ndef foo():\n    if True:\n        pass\n",
            "language": "python",
        },
    )

    assert response.status_code == 200
    metrics = response.json()["metrics"]
    assert metrics["functions"] == 1
    assert metrics["imports"] == 1
    assert metrics["complexity"] >= 2  # base + if


# ─── Repository Analysis ────────────────────────────────────


def _create_zip_file(files: dict[str, str]) -> io.BytesIO:
    """Create a ZIP file in memory."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        for path, content in files.items():
            zf.writestr(path, content)
    buffer.seek(0)
    return buffer


def test_repository_analyze_valid():
    zip_file = _create_zip_file(
        {"project/main.py": "x = 1\n"}
    )

    response = client.post(
        "/api/v1/repository/analyze",
        files={"file": ("repo.zip", zip_file, "application/zip")},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["repository"]["python_files"] == 1
    assert "files" in data
    assert "dependency_graph" in data


def test_repository_analyze_no_file():
    response = client.post(
        "/api/v1/repository/analyze",
    )

    assert response.status_code == 422  # validation error


def test_repository_analyze_non_zip():
    response = client.post(
        "/api/v1/repository/analyze",
        files={"file": ("test.txt", io.BytesIO(b"hello"), "text/plain")},
    )

    assert response.status_code == 400


def test_repository_analyze_malformed_zip():
    response = client.post(
        "/api/v1/repository/analyze",
        files={
            "file": (
                "bad.zip",
                io.BytesIO(b"not a real zip"),
                "application/zip",
            )
        },
    )

    assert response.status_code == 400


# ─── GitHub Analysis ─────────────────────────────────────────


def test_github_analyze_invalid_url():
    response = client.post(
        "/api/v1/github/analyze",
        json={"url": "https://not-github.com/user/repo"},
    )

    assert response.status_code == 400


def test_github_analyze_missing_url():
    response = client.post(
        "/api/v1/github/analyze",
        json={},
    )

    assert response.status_code == 422


# ─── AI Endpoints ────────────────────────────────────────────


def test_ai_file_analyze_no_key():
    """Without GEMINI_API_KEY, should return unavailable."""
    from unittest.mock import patch

    with patch("app.services.ai_service.GEMINI_API_KEY", ""):
        response = client.post(
            "/api/v1/ai/analyze/file",
            json={
                "code": "x = 1",
                "metrics": {"lines": 1},
                "functions": [],
                "classes": [],
            },
        )

    assert response.status_code == 200
    data = response.json()
    assert data["available"] is False


def test_ai_repository_analyze_no_key():
    """Without GEMINI_API_KEY, should return unavailable."""
    from unittest.mock import patch

    with patch("app.services.ai_service.GEMINI_API_KEY", ""):
        response = client.post(
            "/api/v1/ai/analyze/repository",
            json={
                "metrics": {"lines": 100},
                "files": [],
            },
        )

    assert response.status_code == 200
    data = response.json()
    assert data["available"] is False

