import ast
import re


# ─── Risk Thresholds ───────────────────────────────────────────
# These are deterministic, documented thresholds.
# They are heuristics, not universal truths.

COMPLEXITY_MEDIUM = 8
COMPLEXITY_HIGH = 15

LINES_MEDIUM = 200
LINES_HIGH = 500

NESTING_MEDIUM = 4
NESTING_HIGH = 6

# ─── Smell Thresholds ──────────────────────────────────────────

LONG_FUNCTION_LINES = 50
HIGH_FUNCTION_COMPLEXITY = 10
DEEP_NESTING_THRESHOLD = 4
LARGE_FILE_LINES = 300
EXCESSIVE_IMPORTS = 15
LARGE_CLASS_LINES = 200


def calculate_complexity(node: ast.AST) -> int:
    """
    Calculate cyclomatic complexity for an AST node.
    Counts decision points: if, for, while, except, ternary,
    boolean operators, and match/case branches.
    """
    complexity = 1

    for child in ast.walk(node):

        if isinstance(
            child,
            (
                ast.If,
                ast.For,
                ast.AsyncFor,
                ast.While,
                ast.ExceptHandler,
                ast.IfExp,
            ),
        ):
            complexity += 1

        elif isinstance(child, ast.BoolOp):
            complexity += len(child.values) - 1

        elif isinstance(child, ast.Match):
            complexity += max(0, len(child.cases) - 1)

    return complexity


def calculate_nesting_depth(node: ast.AST) -> int:
    """
    Calculate maximum nesting depth of control structures.
    Tracks if/for/while/with/try nesting.
    """

    def _walk_depth(n: ast.AST, current_depth: int) -> int:
        max_depth = current_depth

        nesting_types = (
            ast.If,
            ast.For,
            ast.AsyncFor,
            ast.While,
            ast.With,
            ast.AsyncWith,
            ast.Try,
            ast.ExceptHandler,
        )

        for child in ast.iter_child_nodes(n):
            if isinstance(child, nesting_types):
                child_depth = _walk_depth(
                    child, current_depth + 1
                )
                max_depth = max(max_depth, child_depth)
            else:
                child_depth = _walk_depth(
                    child, current_depth
                )
                max_depth = max(max_depth, child_depth)

        return max_depth

    return _walk_depth(node, 0)


def calculate_risk(
    complexity: int,
    lines: int,
    nesting_depth: int,
) -> dict:
    """
    Calculate a deterministic risk score and level.

    Risk score is 0-100 based on weighted combination of:
    - Cyclomatic complexity (40% weight)
    - Lines of code (30% weight)
    - Nesting depth (30% weight)

    Levels:
    - LOW: score < 40
    - MEDIUM: 40 <= score < 70
    - HIGH: score >= 70
    """
    reasons = []

    # Complexity contribution (0-40)
    if complexity >= COMPLEXITY_HIGH:
        complexity_score = 40
        reasons.append(
            f"High cyclomatic complexity ({complexity})"
        )
    elif complexity >= COMPLEXITY_MEDIUM:
        complexity_score = 20 + (
            (complexity - COMPLEXITY_MEDIUM)
            / (COMPLEXITY_HIGH - COMPLEXITY_MEDIUM)
        ) * 20
        reasons.append(
            f"Moderate cyclomatic complexity ({complexity})"
        )
    else:
        complexity_score = (
            complexity / COMPLEXITY_MEDIUM
        ) * 20

    # Lines contribution (0-30)
    if lines >= LINES_HIGH:
        lines_score = 30
        reasons.append(f"Very large file ({lines} lines)")
    elif lines >= LINES_MEDIUM:
        lines_score = 15 + (
            (lines - LINES_MEDIUM)
            / (LINES_HIGH - LINES_MEDIUM)
        ) * 15
        reasons.append(f"Large file ({lines} lines)")
    else:
        lines_score = (lines / LINES_MEDIUM) * 15

    # Nesting contribution (0-30)
    if nesting_depth >= NESTING_HIGH:
        nesting_score = 30
        reasons.append(
            f"Very deep nesting (depth {nesting_depth})"
        )
    elif nesting_depth >= NESTING_MEDIUM:
        nesting_score = 15 + (
            (nesting_depth - NESTING_MEDIUM)
            / (NESTING_HIGH - NESTING_MEDIUM)
        ) * 15
        reasons.append(
            f"Deep nesting (depth {nesting_depth})"
        )
    else:
        nesting_score = (
            nesting_depth / NESTING_MEDIUM
        ) * 15

    score = round(
        complexity_score + lines_score + nesting_score
    )
    score = max(0, min(100, score))

    if score >= 70:
        level = "high"
    elif score >= 40:
        level = "medium"
    else:
        level = "low"

    if not reasons:
        reasons.append("No significant risk factors")

    return {
        "score": score,
        "level": level,
        "reasons": reasons,
    }


def detect_smells(
    code: str,
    tree: ast.AST,
    filename: str = "<input>",
) -> list[dict]:
    """
    Detect code smells using deterministic static-analysis rules.
    Returns a list of smell dicts with severity, type, message, file, line.
    """
    smells = []
    lines = code.splitlines()
    total_lines = len(lines)

    # 1. Large file
    if total_lines > LARGE_FILE_LINES:
        smells.append(
            {
                "severity": "medium",
                "type": "large_file",
                "message": f"File has {total_lines} lines (threshold: {LARGE_FILE_LINES})",
                "file": filename,
                "line": 1,
            }
        )

    # 2. Excessive imports
    import_count = sum(
        1
        for node in ast.walk(tree)
        if isinstance(node, (ast.Import, ast.ImportFrom))
    )
    if import_count > EXCESSIVE_IMPORTS:
        smells.append(
            {
                "severity": "low",
                "type": "excessive_imports",
                "message": f"File has {import_count} imports (threshold: {EXCESSIVE_IMPORTS})",
                "file": filename,
                "line": 1,
            }
        )

    # Walk AST for function/class-level smells
    for node in ast.walk(tree):

        # 3. Long functions
        if isinstance(
            node, (ast.FunctionDef, ast.AsyncFunctionDef)
        ):
            func_lines = _get_node_line_count(node)
            if func_lines > LONG_FUNCTION_LINES:
                smells.append(
                    {
                        "severity": "medium",
                        "type": "long_function",
                        "message": f"Function '{node.name}' has {func_lines} lines (threshold: {LONG_FUNCTION_LINES})",
                        "file": filename,
                        "line": node.lineno,
                    }
                )

            # 4. High function complexity
            func_complexity = calculate_complexity(node)
            if func_complexity >= HIGH_FUNCTION_COMPLEXITY:
                smells.append(
                    {
                        "severity": "high",
                        "type": "high_complexity",
                        "message": f"Function '{node.name}' has complexity {func_complexity} (threshold: {HIGH_FUNCTION_COMPLEXITY})",
                        "file": filename,
                        "line": node.lineno,
                    }
                )

            # 5. Deep nesting in function
            func_nesting = calculate_nesting_depth(node)
            if func_nesting >= DEEP_NESTING_THRESHOLD:
                smells.append(
                    {
                        "severity": "medium",
                        "type": "deep_nesting",
                        "message": f"Function '{node.name}' has nesting depth {func_nesting} (threshold: {DEEP_NESTING_THRESHOLD})",
                        "file": filename,
                        "line": node.lineno,
                    }
                )

            # 8. Mutable default arguments
            for default in node.args.defaults + node.args.kw_defaults:
                if default is not None and isinstance(
                    default, (ast.List, ast.Dict, ast.Set)
                ):
                    smells.append(
                        {
                            "severity": "high",
                            "type": "mutable_default",
                            "message": f"Function '{node.name}' uses a mutable default argument",
                            "file": filename,
                            "line": node.lineno,
                        }
                    )
                    break

        # 6. Large classes
        elif isinstance(node, ast.ClassDef):
            class_lines = _get_node_line_count(node)
            if class_lines > LARGE_CLASS_LINES:
                smells.append(
                    {
                        "severity": "medium",
                        "type": "large_class",
                        "message": f"Class '{node.name}' has {class_lines} lines (threshold: {LARGE_CLASS_LINES})",
                        "file": filename,
                        "line": node.lineno,
                    }
                )

        # 7. Bare except
        elif isinstance(node, ast.ExceptHandler):
            if node.type is None:
                smells.append(
                    {
                        "severity": "high",
                        "type": "bare_except",
                        "message": "Bare 'except:' catches all exceptions including SystemExit and KeyboardInterrupt",
                        "file": filename,
                        "line": node.lineno,
                    }
                )

    # 9. TODO/FIXME comments
    todo_pattern = re.compile(
        r"#\s*(TODO|FIXME|HACK|XXX)\b", re.IGNORECASE
    )
    for i, line in enumerate(lines, start=1):
        match = todo_pattern.search(line)
        if match:
            tag = match.group(1).upper()
            smells.append(
                {
                    "severity": "low",
                    "type": "todo_comment",
                    "message": f"{tag} comment: {line.strip()}",
                    "file": filename,
                    "line": i,
                }
            )

    return smells


def _get_node_line_count(node: ast.AST) -> int:
    """Get the number of lines a node spans."""
    if hasattr(node, "end_lineno") and hasattr(
        node, "lineno"
    ):
        return node.end_lineno - node.lineno + 1
    return 0


def extract_imports(
    tree: ast.AST,
) -> list[dict]:
    """
    Extract detailed import information including module names.
    Returns list of dicts with line, type, and module/names.
    """
    imports = []

    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imports.append(
                    {
                        "line": node.lineno,
                        "type": "import",
                        "module": alias.name,
                        "alias": alias.asname,
                    }
                )

        elif isinstance(node, ast.ImportFrom):
            module = node.module or ""
            names = [
                alias.name for alias in node.names
            ]
            imports.append(
                {
                    "line": node.lineno,
                    "type": "from_import",
                    "module": module,
                    "names": names,
                    "level": node.level,  # 0=absolute, 1+=relative
                }
            )

    return imports


def get_node_label(node: ast.AST) -> str:

    if isinstance(node, ast.Module):
        return "Module"

    if isinstance(node, ast.FunctionDef):
        return f"Function: {node.name}"

    if isinstance(node, ast.AsyncFunctionDef):
        return f"Async Function: {node.name}"

    if isinstance(node, ast.ClassDef):
        return f"Class: {node.name}"

    if isinstance(node, ast.Return):
        return "Return"

    if isinstance(node, ast.If):
        return "If"

    if isinstance(node, ast.For):
        return "For"

    if isinstance(node, ast.AsyncFor):
        return "Async For"

    if isinstance(node, ast.While):
        return "While"

    if isinstance(node, ast.Assign):
        return "Assignment"

    if isinstance(node, ast.AnnAssign):
        return "Annotated Assignment"

    if isinstance(node, ast.AugAssign):
        return "Augmented Assignment"

    if isinstance(node, ast.Call):
        return "Function Call"

    if isinstance(node, ast.Import):
        return "Import"

    if isinstance(node, ast.ImportFrom):
        return "Import From"

    if isinstance(node, ast.Expr):
        return "Expression"

    if isinstance(node, ast.Compare):
        return "Comparison"

    if isinstance(node, ast.BoolOp):
        return "Boolean Operation"

    if isinstance(node, ast.BinOp):
        return "Binary Operation"

    if isinstance(node, ast.List):
        return "List"

    if isinstance(node, ast.Dict):
        return "Dictionary"

    if isinstance(node, ast.Name):
        return f"Name: {node.id}"

    if isinstance(node, ast.Constant):
        value = repr(node.value)
        if len(value) > 30:
            value = value[:27] + "..."
        return f"Constant: {value}"

    return type(node).__name__


# ─── Node type categories for frontend coloring ───────────────

NODE_CATEGORIES = {
    "Module": "module",
    "FunctionDef": "function",
    "AsyncFunctionDef": "function",
    "ClassDef": "class",
    "If": "control",
    "For": "control",
    "AsyncFor": "control",
    "While": "control",
    "Try": "control",
    "ExceptHandler": "control",
    "With": "control",
    "AsyncWith": "control",
    "Match": "control",
    "Return": "statement",
    "Assign": "statement",
    "AnnAssign": "statement",
    "AugAssign": "statement",
    "Import": "import",
    "ImportFrom": "import",
    "Expr": "expression",
    "Call": "expression",
    "Compare": "expression",
    "BoolOp": "expression",
    "BinOp": "expression",
    "Name": "literal",
    "Constant": "literal",
    "List": "literal",
    "Dict": "literal",
}


def build_ast_graph(tree: ast.AST):
    """
    Build an AST graph with hierarchical tree layout.
    Returns (nodes, edges) suitable for @xyflow/react.
    """
    nodes = []
    edges = []

    counter = 0

    # First pass: build the tree structure to calculate widths
    tree_info = {}

    def _count_descendants(node: ast.AST) -> int:
        """Count leaf-level width needed for this subtree."""
        children = list(ast.iter_child_nodes(node))
        if not children:
            return 1
        total = 0
        for child in children:
            total += _count_descendants(child)
        return total

    def visit(
        node: ast.AST,
        parent_id=None,
        depth=0,
        x_offset=0,
    ):
        nonlocal counter

        node_id = f"node-{counter}"
        counter += 1

        children = list(ast.iter_child_nodes(node))
        subtree_width = _count_descendants(node)

        node_type_name = type(node).__name__
        category = NODE_CATEGORIES.get(
            node_type_name, "other"
        )

        # Position: x based on offset, y based on depth
        x = x_offset + (subtree_width * 120) / 2
        y = depth * 100

        nodes.append(
            {
                "id": node_id,
                "type": "default",
                "data": {
                    "label": get_node_label(node),
                    "nodeType": node_type_name,
                    "category": category,
                    "line": getattr(
                        node, "lineno", None
                    ),
                },
                "position": {
                    "x": x,
                    "y": y,
                },
            }
        )

        if parent_id is not None:
            edges.append(
                {
                    "id": f"edge-{parent_id}-{node_id}",
                    "source": parent_id,
                    "target": node_id,
                    "type": "smoothstep",
                }
            )

        # Layout children
        child_x = x_offset
        for child in children:
            child_width = _count_descendants(child)
            visit(
                child,
                parent_id=node_id,
                depth=depth + 1,
                x_offset=child_x,
            )
            child_x += child_width * 120

    visit(tree)

    return nodes, edges


def analyze_python_code(
    code: str, filename: str = "<input>"
) -> dict:
    """
    Analyze Python code and return metrics, functions, classes,
    imports, AST graph, risk assessment, and code smells.

    Preserves the original response structure and adds new fields.
    """

    tree = ast.parse(code)

    functions = []
    classes = []

    for node in ast.walk(tree):

        if isinstance(
            node,
            (
                ast.FunctionDef,
                ast.AsyncFunctionDef,
            ),
        ):
            func_lines = _get_node_line_count(node)
            functions.append(
                {
                    "name": node.name,
                    "line": node.lineno,
                    "complexity": calculate_complexity(
                        node
                    ),
                    "lines": func_lines,
                    "nesting_depth": calculate_nesting_depth(
                        node
                    ),
                }
            )

        elif isinstance(node, ast.ClassDef):
            class_lines = _get_node_line_count(node)
            methods = []
            for child in ast.iter_child_nodes(node):
                if isinstance(
                    child,
                    (
                        ast.FunctionDef,
                        ast.AsyncFunctionDef,
                    ),
                ):
                    methods.append(child.name)
            classes.append(
                {
                    "name": node.name,
                    "line": node.lineno,
                    "lines": class_lines,
                    "methods": methods,
                }
            )

    imports = extract_imports(tree)

    total_lines = len(code.splitlines())
    complexity = calculate_complexity(tree)
    nesting_depth = calculate_nesting_depth(tree)

    ast_nodes, ast_edges = build_ast_graph(tree)

    risk = calculate_risk(
        complexity, total_lines, nesting_depth
    )

    smells = detect_smells(code, tree, filename)

    return {
        "language": "python",
        "metrics": {
            "lines": total_lines,
            "functions": len(functions),
            "classes": len(classes),
            "imports": len(imports),
            "complexity": complexity,
            "nesting_depth": nesting_depth,
        },
        "functions": functions,
        "classes": classes,
        "imports": imports,
        "ast": {
            "nodes": ast_nodes,
            "edges": ast_edges,
        },
        "risk": risk,
        "smells": smells,
    }