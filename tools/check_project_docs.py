#!/usr/bin/env python3
"""Check the project instructions, the docs index and the project skills.

Standard library only. Prints one line per problem and exits 1, or exits 0
when everything holds. The rules come from Task 0 of
docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md and Task 17 of
docs/superpowers/plans/2026-12-14-strip-board.md.

Usage: python3 tools/check_project_docs.py [--root PATH]
"""

from __future__ import annotations

import argparse
import glob
import re
import sys
from pathlib import Path

CLAUDE_MD_MAX_LINES = 100
SKILL_BODY_MAX_LINES = 120
DESCRIPTION_MIN_CHARS = 40

MAKE_COMMANDS = (
    "make test",
    "make test-harness",
    "make test-build",
    "make test-js",
    "make build",
    "make serve",
)

CURRENT_PLAN = "docs/superpowers/plans/2026-12-14-strip-board.md"

CLAUDE_MUST_MENTION = (
    CURRENT_PLAN,
    "strip-board",
)

README_MUST_MENTION = (
    CURRENT_PLAN,
    "docs/KICKOFF-strip-board.md",
    "design/mockups/strip-board/",
    "docs/superpowers/specs/2026-12-13-agent-harness-course-design.md",
    "docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md",
    "docs/syllabus.md",
    "docs/KICKOFF.md",
    "research/recon/",
)

SKILLS = (
    "write-lesson",
    "verify-in-browser",
    "add-renderer",
    "add-harness-stage",
    "publish-course",
)

FENCE = re.compile(r"^(```|~~~).*?^\1[^\n]*$", re.M | re.S)
INLINE_CODE = re.compile(r"`([^`\n]+)`")


def has_command(text: str, command: str) -> bool:
    """True when `command` appears and is not just the start of a longer one."""
    return re.search(re.escape(command) + r"(?![\w-])", text) is not None


def split_front_matter(text: str) -> tuple[dict[str, str], list[str]] | None:
    """Return (fields, body lines), or None when there is no front matter."""
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return None
    try:
        end = next(i for i in range(1, len(lines)) if lines[i].strip() == "---")
    except StopIteration:
        return None
    fields: dict[str, str] = {}
    key = None
    block: list[str] = []
    for line in lines[1:end]:
        match = re.match(r"^([A-Za-z0-9_-]+):\s*(.*)$", line)
        if match:
            if key is not None and block:
                fields[key] = " ".join(block)
            key, value = match.group(1), match.group(2).strip()
            block = []
            if value in (">", ">-", "|", "|-"):
                fields[key] = ""
            else:
                fields[key] = value.strip("\"'")
                key = None
        elif key is not None and line.strip():
            block.append(line.strip())
    if key is not None and block:
        fields[key] = " ".join(block)
    return fields, lines[end + 1:]


def backticked_paths(text: str) -> list[str]:
    """Inline code spans that begin with docs/ or research/."""
    prose = FENCE.sub("", text)
    return [
        span.strip()
        for span in INLINE_CODE.findall(prose)
        if span.strip().startswith(("docs/", "research/"))
    ]


def path_exists(root: Path, rel: str) -> bool:
    if any(ch in rel for ch in "*?["):
        return bool(glob.glob(str(root / rel)))
    return (root / rel).exists()


def check(root: Path) -> list[str]:
    problems: list[str] = []
    checked_files: list[Path] = []

    claude = root / "CLAUDE.md"
    if not claude.is_file():
        problems.append("CLAUDE.md: missing")
    else:
        checked_files.append(claude)
        text = claude.read_text(encoding="utf-8")
        count = len(text.splitlines())
        if count > CLAUDE_MD_MAX_LINES:
            problems.append(f"CLAUDE.md: {count} lines, at most {CLAUDE_MD_MAX_LINES} allowed")
        for command in MAKE_COMMANDS:
            if not has_command(text, command):
                problems.append(f"CLAUDE.md: does not contain '{command}'")
        for needle in CLAUDE_MUST_MENTION:
            if needle not in text:
                problems.append(f"CLAUDE.md: does not mention {needle}")
        if "never push" not in text.lower():
            problems.append("CLAUDE.md: does not contain the words 'never push'")

    readme = root / "docs/README.md"
    if not readme.is_file():
        problems.append("docs/README.md: missing")
    else:
        checked_files.append(readme)
        text = readme.read_text(encoding="utf-8")
        for needle in README_MUST_MENTION:
            if needle not in text:
                problems.append(f"docs/README.md: does not mention {needle}")

    for name in SKILLS:
        rel = f".claude/skills/{name}/SKILL.md"
        path = root / rel
        if not path.is_file():
            problems.append(f"{rel}: missing")
            continue
        checked_files.append(path)
        parsed = split_front_matter(path.read_text(encoding="utf-8"))
        if parsed is None:
            problems.append(f"{rel}: no front matter")
            continue
        fields, body = parsed
        if fields.get("name") != name:
            problems.append(f"{rel}: front matter name is {fields.get('name')!r}, expected {name!r}")
        description = fields.get("description", "")
        if len(description) < DESCRIPTION_MIN_CHARS:
            problems.append(
                f"{rel}: description has {len(description)} characters, "
                f"at least {DESCRIPTION_MIN_CHARS} required"
            )
        if len(body) > SKILL_BODY_MAX_LINES:
            problems.append(f"{rel}: body has {len(body)} lines, at most {SKILL_BODY_MAX_LINES} allowed")

    for path in checked_files:
        rel = path.relative_to(root).as_posix()
        for ref in backticked_paths(path.read_text(encoding="utf-8")):
            if not path_exists(root, ref):
                problems.append(f"{rel}: refers to {ref}, which does not exist")

    return problems


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parent.parent)
    args = parser.parse_args(argv)
    problems = check(args.root.resolve())
    for problem in problems:
        print(problem)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
