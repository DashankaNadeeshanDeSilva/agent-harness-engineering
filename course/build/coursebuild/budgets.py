"""Size budgets for the built course, in uncompressed bytes. A file is within budget when it is under its limit."""

from __future__ import annotations

from pathlib import Path

LESSON_BUDGET = 60_000          # each data/lessons/*.json
INDEX_BUDGET = 100_000          # data/index.json
SHELL_BUDGET = 200_000          # index.html + app.js + styles.css together
SHELL_FILES = ("index.html", "app.js", "styles.css")
SHELL_LABEL = " + ".join(SHELL_FILES)


def _size(path: Path) -> int:
    return path.stat().st_size if path.is_file() else 0


def _over(label: str, size: int, budget: int) -> str:
    return f"{label}: {size:,} bytes is over budget (must be under {budget:,})"


def check_budgets(out: Path) -> list[str]:
    """Every budget the files in `out` break, as "path: message"; empty when all are within budget."""
    out = Path(out)
    problems = []
    for path in sorted((out / "data/lessons").glob("*.json")):
        if _size(path) >= LESSON_BUDGET:
            problems.append(_over(path.relative_to(out).as_posix(), _size(path), LESSON_BUDGET))
    if _size(out / "data/index.json") >= INDEX_BUDGET:
        problems.append(_over("data/index.json", _size(out / "data/index.json"), INDEX_BUDGET))
    shell = sum(_size(out / name) for name in SHELL_FILES)
    if shell >= SHELL_BUDGET:
        problems.append(_over(SHELL_LABEL, shell, SHELL_BUDGET))
    return problems


def size_table(files: dict[str, int]) -> str:
    """A plain-text table of every built file's size, with the budget each one counts against."""
    def budget(path: str) -> str:
        if path.startswith("data/lessons/"):
            return f"{LESSON_BUDGET:,}"
        return f"{INDEX_BUDGET:,}" if path == "data/index.json" else ""

    rows = [("file", "bytes", "budget")]
    rows += [(path, f"{size:,}", budget(path)) for path, size in files.items() if path not in SHELL_FILES]
    rows += [(path, f"{files.get(path, 0):,}", "") for path in SHELL_FILES]
    rows.append((f"  {SHELL_LABEL}", f"{sum(files.get(p, 0) for p in SHELL_FILES):,}", f"{SHELL_BUDGET:,}"))
    width = [max(len(row[i]) for row in rows) for i in range(3)]
    return "\n".join(f"{a:<{width[0]}}  {b:>{width[1]}}  {c:>{width[2]}}".rstrip() for a, b, c in rows)
