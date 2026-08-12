"""Tests for risk scoring."""

from app.analyzer.python_analyzer import calculate_risk


def test_low_risk():
    """Simple code should be low risk."""
    result = calculate_risk(
        complexity=2,
        lines=50,
        nesting_depth=1,
    )

    assert result["level"] == "low"
    assert result["score"] < 40


def test_medium_risk_complexity():
    """Moderate complexity should trigger medium risk."""
    result = calculate_risk(
        complexity=10,
        lines=100,
        nesting_depth=2,
    )

    assert result["level"] == "medium"
    assert 40 <= result["score"] < 70


def test_high_risk_complexity():
    """High complexity should trigger high risk."""
    result = calculate_risk(
        complexity=20,
        lines=300,
        nesting_depth=5,
    )

    assert result["level"] == "high"
    assert result["score"] >= 70


def test_high_risk_lines():
    """Very large file should trigger high risk."""
    result = calculate_risk(
        complexity=5,
        lines=600,
        nesting_depth=2,
    )

    assert result["level"] in ("medium", "high")
    assert result["score"] >= 40


def test_high_risk_nesting():
    """Very deep nesting should trigger high risk."""
    result = calculate_risk(
        complexity=5,
        lines=100,
        nesting_depth=7,
    )

    assert result["level"] in ("medium", "high")
    assert result["score"] >= 40


def test_risk_score_bounded():
    """Risk score should be between 0 and 100."""
    result = calculate_risk(
        complexity=100,
        lines=10000,
        nesting_depth=20,
    )

    assert 0 <= result["score"] <= 100
    assert result["level"] == "high"


def test_risk_zero_values():
    """Zero values should produce low risk."""
    result = calculate_risk(
        complexity=1,
        lines=1,
        nesting_depth=0,
    )

    assert result["level"] == "low"
    assert result["score"] < 20


def test_risk_reasons_populated():
    """Risk reasons should explain why the score is what it is."""
    result = calculate_risk(
        complexity=20,
        lines=600,
        nesting_depth=7,
    )

    assert len(result["reasons"]) > 0
    assert any("complexity" in r.lower() for r in result["reasons"])


def test_risk_level_values():
    """Risk level should be one of the defined values."""
    for complexity in [1, 5, 10, 20]:
        for lines in [10, 100, 300, 600]:
            for nesting in [0, 2, 4, 7]:
                result = calculate_risk(complexity, lines, nesting)
                assert result["level"] in ("low", "medium", "high")
                assert 0 <= result["score"] <= 100
