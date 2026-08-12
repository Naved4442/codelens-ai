"""Tests for repository analysis."""

import io
import os
import zipfile
import pytest

from app.repository.analyzer import (
    analyze_repository,
    safe_extract_zip,
    build_dependency_graph,
)


def _create_zip(files: dict[str, str]) -> bytes:
    """Helper to create a ZIP archive from a dict of {path: content}."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        for path, content in files.items():
            zf.writestr(path, content)
    return buffer.getvalue()


# ─── Valid Repository Analysis ───────────────────────────────


def test_analyze_valid_repo():
    zip_bytes = _create_zip(
        {
            "project/main.py": "def main():\n    print('hello')\n",
            "project/utils.py": "def helper():\n    return 42\n",
        }
    )
    result = analyze_repository(zip_bytes)

    assert result["repository"]["python_files"] == 2
    assert result["repository"]["analyzed_files"] == 2
    assert result["repository"]["failed_files"] == 0
    assert result["metrics"]["functions"] == 2
    assert len(result["files"]) == 2


def test_analyze_repo_with_classes():
    zip_bytes = _create_zip(
        {
            "project/models.py": "class User:\n    def __init__(self):\n        self.name = ''\n",
        }
    )
    result = analyze_repository(zip_bytes)

    assert result["metrics"]["classes"] == 1
    assert result["metrics"]["functions"] == 1


def test_analyze_repo_includes_per_file_data():
    zip_bytes = _create_zip(
        {
            "project/main.py": "x = 1\n",
        }
    )
    result = analyze_repository(zip_bytes)
    file_result = result["files"][0]

    assert "path" in file_result
    assert "metrics" in file_result
    assert "risk" in file_result
    assert "smells" in file_result
    assert "imports" in file_result
    assert "ast" in file_result


# ─── Dependency Graph ───────────────────────────────────────


def test_dependency_graph_present():
    zip_bytes = _create_zip(
        {
            "project/main.py": "from project import utils\n",
            "project/utils.py": "def helper():\n    return 1\n",
        }
    )
    result = analyze_repository(zip_bytes)

    assert "dependency_graph" in result
    assert "nodes" in result["dependency_graph"]
    assert "edges" in result["dependency_graph"]
    assert len(result["dependency_graph"]["nodes"]) == 2


# ─── Risk Summary ───────────────────────────────────────────


def test_risk_summary_present():
    zip_bytes = _create_zip(
        {
            "project/main.py": "x = 1\n",
        }
    )
    result = analyze_repository(zip_bytes)

    assert "risk_summary" in result
    assert "low" in result["risk_summary"]


# ─── Smells Aggregation ─────────────────────────────────────


def test_smells_aggregated():
    zip_bytes = _create_zip(
        {
            "project/main.py": "# TODO: fix\nx = 1\n",
        }
    )
    result = analyze_repository(zip_bytes)

    assert "smells" in result
    assert isinstance(result["smells"], list)


# ─── Ignored Directories ────────────────────────────────────


def test_ignore_git_directory():
    zip_bytes = _create_zip(
        {
            "project/main.py": "x = 1\n",
            "project/.git/config": "not python",
            "project/.git/HEAD": "ref: refs/heads/main",
        }
    )
    result = analyze_repository(zip_bytes)

    assert result["repository"]["python_files"] == 1


def test_ignore_node_modules():
    zip_bytes = _create_zip(
        {
            "project/main.py": "x = 1\n",
            "project/node_modules/pkg/index.py": "x = 1\n",
        }
    )
    result = analyze_repository(zip_bytes)

    assert result["repository"]["python_files"] == 1


def test_ignore_venv():
    zip_bytes = _create_zip(
        {
            "project/main.py": "x = 1\n",
            "project/.venv/lib/site.py": "x = 1\n",
            "project/venv/lib/site.py": "x = 1\n",
        }
    )
    result = analyze_repository(zip_bytes)

    assert result["repository"]["python_files"] == 1


# ─── Invalid Input ───────────────────────────────────────────


def test_malformed_zip():
    with pytest.raises(zipfile.BadZipFile):
        analyze_repository(b"not a zip file")


def test_oversized_zip():
    """Test that a ZIP exceeding the size limit is rejected."""
    # Create a ZIP that's just barely over the limit indicator
    with pytest.raises(ValueError, match="20 MB"):
        analyze_repository(b"x" * (21 * 1024 * 1024))


def test_invalid_python_file():
    zip_bytes = _create_zip(
        {
            "project/valid.py": "x = 1\n",
            "project/broken.py": "def broken(:\n    pass\n",
        }
    )
    result = analyze_repository(zip_bytes)

    assert result["repository"]["analyzed_files"] == 1
    assert result["repository"]["failed_files"] == 1
    assert len(result["errors"]) == 1


# ─── Path Traversal Protection ──────────────────────────────


def test_path_traversal_rejected():
    """Test that ZIP files with path traversal are rejected."""
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as zf:
        # Write a normal file
        zf.writestr("normal.py", "x = 1\n")
        # Write a file with path traversal
        info = zipfile.ZipInfo("../../etc/passwd")
        zf.writestr(info, "malicious content")

    with pytest.raises(ValueError, match="path traversal"):
        analyze_repository(buffer.getvalue())


# ─── Too Many Files ─────────────────────────────────────────


def test_too_many_files():
    """Test that repos with too many files are rejected."""
    files = {}
    for i in range(1001):
        files[f"project/file_{i}.py"] = f"x = {i}\n"

    zip_bytes = _create_zip(files)

    with pytest.raises(ValueError, match="too many"):
        analyze_repository(zip_bytes)
