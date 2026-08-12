"""Tests for dependency analysis."""

from app.repository.analyzer import build_dependency_graph


def test_dependency_graph_basic():
    """Test basic dependency graph creation."""
    files = [
        {
            "path": "main.py",
            "metrics": {"lines": 10, "complexity": 1},
            "risk": {"level": "low", "score": 10},
            "imports": [
                {"module": "utils", "type": "import", "line": 1}
            ],
        },
        {
            "path": "utils.py",
            "metrics": {"lines": 20, "complexity": 2},
            "risk": {"level": "low", "score": 15},
            "imports": [],
        },
    ]

    graph = build_dependency_graph(files)

    assert len(graph["nodes"]) == 2
    assert len(graph["edges"]) == 1
    assert graph["edges"][0]["source"] == "main.py"
    assert graph["edges"][0]["target"] == "utils.py"


def test_dependency_graph_no_self_edges():
    """Ensure a file importing itself doesn't create a self-edge."""
    files = [
        {
            "path": "main.py",
            "metrics": {"lines": 10, "complexity": 1},
            "risk": {"level": "low", "score": 10},
            "imports": [
                {"module": "main", "type": "import", "line": 1}
            ],
        },
    ]

    graph = build_dependency_graph(files)

    assert len(graph["edges"]) == 0


def test_dependency_graph_external_ignored():
    """External imports (not in repo) should not create edges."""
    files = [
        {
            "path": "main.py",
            "metrics": {"lines": 10, "complexity": 1},
            "risk": {"level": "low", "score": 10},
            "imports": [
                {"module": "os", "type": "import", "line": 1},
                {"module": "numpy", "type": "import", "line": 2},
            ],
        },
    ]

    graph = build_dependency_graph(files)

    assert len(graph["nodes"]) == 1
    assert len(graph["edges"]) == 0


def test_dependency_graph_from_import():
    """Test from X import Y creates correct edge."""
    files = [
        {
            "path": "main.py",
            "metrics": {"lines": 10, "complexity": 1},
            "risk": {"level": "low", "score": 10},
            "imports": [
                {
                    "module": "helpers",
                    "type": "from_import",
                    "names": ["func"],
                    "line": 1,
                }
            ],
        },
        {
            "path": "helpers.py",
            "metrics": {"lines": 5, "complexity": 1},
            "risk": {"level": "low", "score": 5},
            "imports": [],
        },
    ]

    graph = build_dependency_graph(files)

    assert len(graph["edges"]) == 1
    assert graph["edges"][0]["target"] == "helpers.py"


def test_dependency_graph_node_metadata():
    """Nodes should contain metadata like risk level."""
    files = [
        {
            "path": "main.py",
            "metrics": {"lines": 100, "complexity": 15},
            "risk": {"level": "high", "score": 80},
            "imports": [],
        },
    ]

    graph = build_dependency_graph(files)

    node = graph["nodes"][0]
    assert node["id"] == "main.py"
    assert node["risk_level"] == "high"
    assert node["lines"] == 100
    assert node["complexity"] == 15


def test_dependency_graph_no_duplicate_edges():
    """Multiple imports from same source to same target should produce one edge."""
    files = [
        {
            "path": "main.py",
            "metrics": {"lines": 10, "complexity": 1},
            "risk": {"level": "low", "score": 10},
            "imports": [
                {"module": "utils", "type": "import", "line": 1},
                {
                    "module": "utils",
                    "type": "from_import",
                    "names": ["helper"],
                    "line": 2,
                },
            ],
        },
        {
            "path": "utils.py",
            "metrics": {"lines": 5, "complexity": 1},
            "risk": {"level": "low", "score": 5},
            "imports": [],
        },
    ]

    graph = build_dependency_graph(files)

    assert len(graph["edges"]) == 1
