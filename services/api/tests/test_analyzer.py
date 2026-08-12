"""Tests for the Python analyzer."""

import pytest
from app.analyzer.python_analyzer import (
    analyze_python_code,
    calculate_complexity,
    calculate_nesting_depth,
    calculate_risk,
    detect_smells,
    extract_imports,
)
import ast


# ─── Valid Python Analysis ───────────────────────────────────


def test_analyze_simple_function():
    code = """
def hello():
    return "world"
"""
    result = analyze_python_code(code)

    assert result["language"] == "python"
    assert result["metrics"]["functions"] == 1
    assert result["metrics"]["classes"] == 0
    assert result["metrics"]["complexity"] >= 1
    assert len(result["functions"]) == 1
    assert result["functions"][0]["name"] == "hello"


def test_analyze_class():
    code = """
class MyClass:
    def __init__(self):
        self.value = 0

    def get_value(self):
        return self.value
"""
    result = analyze_python_code(code)

    assert result["metrics"]["classes"] == 1
    assert result["metrics"]["functions"] == 2
    assert len(result["classes"]) == 1
    assert result["classes"][0]["name"] == "MyClass"
    assert "methods" in result["classes"][0]
    assert "__init__" in result["classes"][0]["methods"]


def test_analyze_imports():
    code = """
import os
import sys
from pathlib import Path
from collections import defaultdict
"""
    result = analyze_python_code(code)

    assert result["metrics"]["imports"] == 4
    assert len(result["imports"]) == 4

    # Check import details
    modules = [imp["module"] for imp in result["imports"]]
    assert "os" in modules
    assert "sys" in modules
    assert "pathlib" in modules


def test_analyze_complexity_simple():
    code = """
def simple():
    return 1
"""
    result = analyze_python_code(code)
    # Simple function: base complexity is 1
    assert result["functions"][0]["complexity"] == 1


def test_analyze_complexity_with_branches():
    code = """
def branching(x):
    if x > 0:
        if x > 10:
            return "big"
        return "small"
    elif x == 0:
        return "zero"
    else:
        for i in range(10):
            if i % 2 == 0:
                continue
        return "negative"
"""
    result = analyze_python_code(code)
    func = result["functions"][0]
    # Multiple branches should increase complexity
    assert func["complexity"] > 3


def test_analyze_ast_graph():
    code = """
def foo():
    x = 1
"""
    result = analyze_python_code(code)

    assert "ast" in result
    assert "nodes" in result["ast"]
    assert "edges" in result["ast"]
    assert len(result["ast"]["nodes"]) > 0
    assert all("id" in n for n in result["ast"]["nodes"])
    assert all("data" in n for n in result["ast"]["nodes"])
    assert all("position" in n for n in result["ast"]["nodes"])


# ─── Edge Cases ──────────────────────────────────────────────


def test_analyze_syntax_error():
    code = "def broken(:\n    pass"
    with pytest.raises(SyntaxError):
        analyze_python_code(code)


def test_analyze_empty_file():
    """A file with only whitespace/comments should still parse."""
    code = "# Just a comment\n"
    result = analyze_python_code(code)

    assert result["metrics"]["functions"] == 0
    assert result["metrics"]["classes"] == 0
    assert result["metrics"]["lines"] == 1


def test_analyze_async_function():
    code = """
async def fetch_data():
    return await get_data()
"""
    result = analyze_python_code(code)
    assert result["metrics"]["functions"] == 1
    assert result["functions"][0]["name"] == "fetch_data"


# ─── Risk Scoring ────────────────────────────────────────────


def test_risk_fields_present():
    code = "x = 1"
    result = analyze_python_code(code)

    assert "risk" in result
    assert "score" in result["risk"]
    assert "level" in result["risk"]
    assert "reasons" in result["risk"]
    assert result["risk"]["level"] in ("low", "medium", "high")


# ─── Code Smells ─────────────────────────────────────────────


def test_smells_fields_present():
    code = "x = 1"
    result = analyze_python_code(code)

    assert "smells" in result
    assert isinstance(result["smells"], list)


def test_detect_bare_except():
    code = """
try:
    x = 1
except:
    pass
"""
    result = analyze_python_code(code)
    bare_excepts = [
        s for s in result["smells"] if s["type"] == "bare_except"
    ]
    assert len(bare_excepts) >= 1


def test_detect_mutable_default():
    code = """
def bad_func(items=[]):
    items.append(1)
    return items
"""
    result = analyze_python_code(code)
    mutable_defaults = [
        s for s in result["smells"] if s["type"] == "mutable_default"
    ]
    assert len(mutable_defaults) >= 1


def test_detect_todo_comment():
    code = """
# TODO: Fix this later
x = 1
# FIXME: broken
"""
    result = analyze_python_code(code)
    todos = [
        s for s in result["smells"] if s["type"] == "todo_comment"
    ]
    assert len(todos) >= 2


# ─── Nesting Depth ───────────────────────────────────────────


def test_nesting_depth_simple():
    code = "x = 1"
    tree = ast.parse(code)
    depth = calculate_nesting_depth(tree)
    assert depth == 0


def test_nesting_depth_nested():
    code = """
def f():
    if True:
        for i in range(10):
            if i > 5:
                while True:
                    break
"""
    tree = ast.parse(code)
    depth = calculate_nesting_depth(tree)
    assert depth >= 4


# ─── Import Extraction ──────────────────────────────────────


def test_extract_imports_detail():
    code = """
import os
from pathlib import Path
"""
    tree = ast.parse(code)
    imports = extract_imports(tree)

    assert len(imports) == 2
    assert imports[0]["type"] == "import"
    assert imports[0]["module"] == "os"
    assert imports[1]["type"] == "from_import"
    assert imports[1]["module"] == "pathlib"
    assert "Path" in imports[1]["names"]


# ─── AST Node Categories ────────────────────────────────────


def test_ast_nodes_have_category():
    code = """
def foo():
    return 1
"""
    result = analyze_python_code(code)
    nodes = result["ast"]["nodes"]

    for node in nodes:
        assert "category" in node["data"]
