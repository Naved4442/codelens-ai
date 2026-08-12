import os
import shutil
import tempfile
import zipfile
from pathlib import Path

from app.analyzer.python_analyzer import analyze_python_code


MAX_ZIP_SIZE = 20 * 1024 * 1024  # 20 MB
MAX_FILES = 1000
MAX_EXTRACTED_SIZE = 100 * 1024 * 1024  # 100 MB


def safe_extract_zip(
    zip_path: str,
    extract_dir: str,
) -> None:
    """
    Safely extract a ZIP archive while preventing
    path traversal attacks and enforcing size limits.
    """

    destination = Path(extract_dir).resolve()
    total_extracted = 0

    with zipfile.ZipFile(zip_path, "r") as archive:

        for member in archive.infolist():

            member_path = (
                destination / member.filename
            ).resolve()

            if not str(member_path).startswith(
                str(destination)
            ):
                raise ValueError(
                    "Unsafe ZIP file: path traversal detected."
                )

            total_extracted += member.file_size
            if total_extracted > MAX_EXTRACTED_SIZE:
                raise ValueError(
                    "ZIP extraction exceeds the 100 MB size limit."
                )

            archive.extract(member, destination)


def build_dependency_graph(
    analyzed_files: list[dict],
) -> dict:
    """
    Build a repository-level dependency graph from analyzed files.

    For each file, resolves import statements to other files
    in the repository. Returns nodes and edges suitable for
    @xyflow/react visualization.
    """

    # Build a mapping of module names to file paths
    # e.g., "utils" -> "utils.py", "pkg.helper" -> "pkg/helper.py"
    file_paths = {f["path"] for f in analyzed_files}
    module_to_file = {}

    for path in file_paths:
        # Convert file path to module name
        # "src/utils.py" -> "src.utils", "utils.py" -> "utils"
        module = (
            path.replace("/", ".").replace("\\", ".")
        )
        if module.endswith(".py"):
            module = module[:-3]
        # Remove leading directory from ZIP (often has a root dir)
        module_to_file[module] = path

        # Also register just the basename module
        parts = module.split(".")
        if len(parts) > 1:
            # Register "utils" for "project/utils"
            for i in range(len(parts)):
                partial = ".".join(parts[i:])
                if partial not in module_to_file:
                    module_to_file[partial] = path

        # Handle __init__.py → register as package
        if path.endswith("__init__.py"):
            pkg_module = module.replace(
                ".__init__", ""
            )
            module_to_file[pkg_module] = path

    nodes = []
    edges = []
    edge_set = set()

    for f in analyzed_files:
        path = f["path"]
        metrics = f.get("metrics", {})
        risk = f.get("risk", {})

        nodes.append(
            {
                "id": path,
                "label": path,
                "lines": metrics.get("lines", 0),
                "complexity": metrics.get(
                    "complexity", 0
                ),
                "risk_level": risk.get("level", "low"),
            }
        )

        # Resolve imports to edges
        for imp in f.get("imports", []):
            module = imp.get("module", "")
            if not module:
                continue

            # Try to resolve to a file in the repo
            target = _resolve_import(
                module, path, module_to_file
            )
            if target and target != path:
                edge_key = (path, target)
                if edge_key not in edge_set:
                    edge_set.add(edge_key)
                    edges.append(
                        {
                            "source": path,
                            "target": target,
                            "module": module,
                        }
                    )

    return {"nodes": nodes, "edges": edges}


def _resolve_import(
    module: str,
    source_file: str,
    module_to_file: dict,
) -> str | None:
    """
    Try to resolve an import module name to a file path
    in the repository.
    """
    # Direct match
    if module in module_to_file:
        return module_to_file[module]

    # Try relative to source directory
    source_dir = (
        os.path.dirname(source_file)
        .replace("/", ".")
        .replace("\\", ".")
    )
    if source_dir:
        qualified = f"{source_dir}.{module}"
        if qualified in module_to_file:
            return module_to_file[qualified]

    # Try first part of dotted import
    # e.g., "utils.helper" -> look for "utils"
    parts = module.split(".")
    for i in range(len(parts), 0, -1):
        partial = ".".join(parts[:i])
        if partial in module_to_file:
            return module_to_file[partial]

    return None


def analyze_repository(zip_bytes: bytes) -> dict:
    """
    Extract and analyze all Python files in a ZIP repository.
    Returns metrics, per-file analysis, dependency graph,
    risk summary, and aggregated code smells.
    """

    if len(zip_bytes) > MAX_ZIP_SIZE:
        raise ValueError(
            "Repository ZIP exceeds the 20 MB limit."
        )

    temp_dir = tempfile.mkdtemp(
        prefix="codelens_repo_"
    )

    zip_path = os.path.join(
        temp_dir,
        "repository.zip",
    )

    try:

        with open(zip_path, "wb") as file:
            file.write(zip_bytes)

        extract_dir = os.path.join(
            temp_dir,
            "source",
        )

        os.makedirs(extract_dir)

        safe_extract_zip(
            zip_path,
            extract_dir,
        )

        python_files = []

        for root, dirs, files in os.walk(
            extract_dir
        ):

            # Ignore common generated/dependency folders
            dirs[:] = [
                directory
                for directory in dirs
                if directory
                not in {
                    ".git",
                    ".venv",
                    "venv",
                    "__pycache__",
                    "node_modules",
                    ".mypy_cache",
                    ".tox",
                    ".pytest_cache",
                    "env",
                    ".env",
                    "dist",
                    "build",
                    ".eggs",
                }
            ]

            for filename in files:

                if filename.endswith(".py"):

                    python_files.append(
                        Path(root) / filename
                    )

        if len(python_files) > MAX_FILES:
            raise ValueError(
                "Repository contains too many Python files."
            )

        analyzed_files = []

        total_functions = 0
        total_classes = 0
        total_imports = 0
        total_lines = 0
        total_complexity = 0

        failed_files = []
        all_smells = []

        for file_path in sorted(python_files):

            relative_path = str(
                file_path.relative_to(
                    extract_dir
                )
            )

            try:

                code = file_path.read_text(
                    encoding="utf-8",
                    errors="ignore",
                )

                result = analyze_python_code(
                    code, relative_path
                )

                metrics = result["metrics"]

                total_functions += metrics[
                    "functions"
                ]

                total_classes += metrics[
                    "classes"
                ]

                total_imports += metrics[
                    "imports"
                ]

                total_lines += metrics[
                    "lines"
                ]

                total_complexity += metrics[
                    "complexity"
                ]

                # Collect smells with file path
                file_smells = result.get(
                    "smells", []
                )
                all_smells.extend(file_smells)

                analyzed_files.append(
                    {
                        "path": relative_path,
                        "metrics": metrics,
                        "functions": result[
                            "functions"
                        ],
                        "classes": result[
                            "classes"
                        ],
                        "imports": result[
                            "imports"
                        ],
                        "risk": result.get(
                            "risk", {}
                        ),
                        "smells": file_smells,
                        "ast": result.get(
                            "ast", {}
                        ),
                    }
                )

            except Exception as error:

                failed_files.append(
                    {
                        "path": relative_path,
                        "error": str(error),
                    }
                )

        # Build dependency graph
        dependency_graph = build_dependency_graph(
            analyzed_files
        )

        # Aggregate risk
        risk_counts = {
            "low": 0,
            "medium": 0,
            "high": 0,
        }
        for f in analyzed_files:
            level = f.get("risk", {}).get(
                "level", "low"
            )
            risk_counts[level] = (
                risk_counts.get(level, 0) + 1
            )

        return {
            "repository": {
                "python_files": len(
                    python_files
                ),
                "analyzed_files": len(
                    analyzed_files
                ),
                "failed_files": len(
                    failed_files
                ),
            },
            "metrics": {
                "lines": total_lines,
                "functions": total_functions,
                "classes": total_classes,
                "imports": total_imports,
                "complexity": total_complexity,
            },
            "files": analyzed_files,
            "errors": failed_files,
            "dependency_graph": dependency_graph,
            "risk_summary": risk_counts,
            "smells": all_smells,
        }

    finally:

        shutil.rmtree(
            temp_dir,
            ignore_errors=True,
        )