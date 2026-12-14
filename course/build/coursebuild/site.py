"""Assemble the static course site in one output folder: page shell, runtime script, styles and data."""

from __future__ import annotations

import html
import json
from pathlib import Path

import yaml

from .budgets import check_budgets
from .bundle import bundle_js, lint_modules
from .lesson import LessonError, parse_lesson
from .minify import minify_css
from .regions import RegionError
from .stage import StageError, compile_lesson_stage
from .syllabus import build_index, load_syllabus
from .volatile import VolatileError, load_frameworks

SYLLABUS = "course/syllabus.yaml"
FRAMEWORKS = "course/volatile/frameworks.yaml"
LESSONS = "course/lessons"
SRC = "course/src"
STYLES = "course/src/styles"
TOKENS = "tokens.css"

PAGE_TITLE = "Agent harness course"
SEARCH_DESCRIPTION = (
    "A self-paced course on AI agents and agent harness engineering, laid out as a map of 130 planned "
    "lessons in six parts: from the model call and the agent loop through tools, context, memory, "
    "protocols, sub-agents, permissions, security, evals, observability and running agents in "
    "production. One lesson is written so far, on turning one model call into a loop: it steps through a "
    "diagram of a scripted agent run, with the harness code behind each step and a short check. It reads "
    "like an interactive textbook, with a course map, a tier filter and progress marks."
)
# The Google Fonts families the page loads: one display face, one text face, one monospace face, in the
# css2 API's "Family Name:axis@values" form. They match --font-display, --font-text and --font-mono in tokens.css.
# Instrument Sans brings its width axis (wdth 75 to 100: 100 for prose, 87.5 for chrome, 80 in tight cells) and
# its weight range upright, and one italic at full width and regular weight for emphasis in prose.
GOOGLE_FONT_FAMILIES = (
    "Barlow Condensed:wght@500;600",
    "Instrument Sans:ital,wdth,wght@0,75..100,400..700;1,100,400",
    "Red Hat Mono:wght@400;500",
)
FRAMEWORK_FIELDS = ("vendor", "name", "text", "as_of", "source")


class BuildError(Exception):
    """Every problem the build found; str() is one "path: message" per line."""

    def __init__(self, problems: list[str]):
        self.problems = list(problems)
        super().__init__("\n".join(self.problems))


def fonts_url(families=GOOGLE_FONT_FAMILIES) -> str:
    query = "&".join("family=" + family.replace(" ", "+") for family in families)
    return f"https://fonts.googleapis.com/css2?{query}&display=swap"


def index_html() -> str:
    e = html.escape
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(PAGE_TITLE)}</title>
<meta name="claude:search" content="{e(SEARCH_DESCRIPTION)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="{e(fonts_url())}">
<link rel="stylesheet" href="styles.css">
</head>
<body>
<div id="app"></div>
<script src="app.js" defer></script>
</body>
</html>
"""


def _json(data) -> bytes:
    return (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def _bundle_name(lesson_id: str) -> str:
    return f"data/lessons/{lesson_id.replace('.', '-')}.json"


def _lesson_bundle(lesson, stage, blocks, frameworks) -> dict:
    return {
        "id": lesson.id, "slug": lesson.slug, "title": lesson.title, "summary": lesson.summary,
        "tier": lesson.tier, "minutes": lesson.minutes, "prerequisites": list(lesson.prerequisites),
        "build": lesson.build, "draft": lesson.draft, "terms": lesson.terms, "sources": lesson.sources,
        "sections": lesson.sections, "stage": stage,
        "code": {b["id"]: {k: b[k] for k in ("file", "region", "language", "lines")} for b in blocks},
        "checks": lesson.check_items,
        "frameworks": [{k: frameworks[key][k] for k in FRAMEWORK_FIELDS} for key in lesson.framework_keys],
    }


def _styles(root: Path, problems: list[str], minify: bool) -> bytes:
    folder = root / STYLES
    if not (folder / TOKENS).is_file():
        problems.append(f"{STYLES}/{TOKENS}: not found; styles.css starts with it")
        return b""
    others = sorted(p for p in folder.glob("*.css") if p.name != TOKENS)
    parts = []
    for path in [folder / TOKENS, *others]:
        text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
        text = minify_css(text) + "\n" if minify else text
        parts.append(text if text.endswith("\n") else text + "\n")
    return "".join(parts).encode("utf-8")


def _script(root: Path, problems: list[str], minify: bool) -> bytes:
    lint = lint_modules(root / SRC)
    if lint:
        problems.extend(f"{SRC}/{p}" for p in lint)
        return b""
    try:
        return bundle_js(root / SRC, minify=minify).encode("utf-8")
    except ValueError as exc:
        problems.extend(f"{SRC}/{line}" for line in str(exc).splitlines())
        return b""


def _write(out: Path, files: dict[str, bytes]) -> None:
    for stale in (out / "data/lessons").glob("*.json"):
        if stale.relative_to(out).as_posix() not in files:
            stale.unlink()
    for name, content in files.items():
        path = out / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)


def _predict_problems(check_items: list[dict], stage) -> list[str]:
    """A predict item's `before` must name a step of the lesson's stage, and not its first step."""
    step_ids = [step["id"] for step in (stage or {}).get("steps", [])]
    problems = []
    for item in check_items:
        if item.get("kind") != "predict":
            continue
        name, before = item["id"], item["before"]
        if before not in step_ids:
            problems.append(f"predict item {name!r}: no step {before!r}")
        elif step_ids.index(before) == 0:
            problems.append(f"predict item {name!r}: {before!r} is the first step; a prediction needs a step before it")
    return problems


def build_site(root: Path, out: Path, *, strict: bool = False, minify: bool = True) -> dict:
    """Build the course from `root` into `out`; returns {"files": {relpath: size in bytes}, "lessons": [ids]}.

    Raises BuildError with every problem found across all lessons, the modules and the styles; nothing is
    written then. Budgets are checked on the written files, so an over-budget build leaves its files in
    `out` and raises BuildError naming them. With strict, a lesson with draft: true is a problem. With minify
    (the default), app.js and styles.css lose their comments and whitespace; budgets are measured on them, and
    only on them: an unminified build is never checked against the budgets.
    """
    root, out = Path(root).resolve(), Path(out)

    def rel(path: Path) -> str:
        return path.relative_to(root).as_posix()

    try:
        syllabus = load_syllabus(root / SYLLABUS)
    except (OSError, ValueError, KeyError, TypeError, yaml.YAMLError) as exc:
        raise BuildError([f"{SYLLABUS}: {exc}"]) from exc
    problems: list[str] = []
    try:
        frameworks = load_frameworks(root / FRAMEWORKS)
    except VolatileError as exc:
        problems.append(f"{FRAMEWORKS}: {exc.message}")
        frameworks = {}

    order = {l.id: n for n, l in enumerate(l for p in syllabus.parts for m in p.modules for l in m.lessons)}
    built: list[tuple] = []
    ids: dict[str, str] = {}
    slugs: dict[str, str] = {}
    for path in sorted((root / LESSONS).glob("**/*.md")):
        where = rel(path)
        try:
            lesson = parse_lesson(path, syllabus, frameworks)
        except LessonError as exc:
            problems.append(f"{where}: {exc.message}")
            continue
        if lesson.id in ids:
            problems.append(f"{where}: lesson {lesson.id} is also in {ids[lesson.id]}")
        if lesson.slug in slugs:
            problems.append(f"{where}: slug {lesson.slug!r} is also used by {slugs[lesson.slug]}")
        ids.setdefault(lesson.id, where)
        slugs.setdefault(lesson.slug, where)
        if strict and lesson.draft:
            problems.append(f"{where}: lesson {lesson.id} is a draft; --strict builds only finished lessons")
        try:
            stage, blocks = compile_lesson_stage(lesson, root=root)
        except (StageError, RegionError) as exc:
            problems.append(f"{where}: {exc}")
            continue
        problems.extend(f"{where}: {p}" for p in _predict_problems(lesson.check_items, stage))
        built.append((lesson, stage, blocks))

    script = _script(root, problems, minify)
    styles = _styles(root, problems, minify)
    if problems:
        raise BuildError(problems)

    built.sort(key=lambda b: order[b[0].id])
    written = {lesson.id: {"slug": lesson.slug, "summary": lesson.summary, "minutes": lesson.minutes,
                           "prerequisites": list(lesson.prerequisites), "draft": lesson.draft}
               for lesson, _, _ in built}
    files = {"index.html": index_html().encode("utf-8"), "app.js": script, "styles.css": styles,
             "data/index.json": _json(build_index(syllabus, written))}
    for lesson, stage, blocks in built:
        files[_bundle_name(lesson.id)] = _json(_lesson_bundle(lesson, stage, blocks, frameworks))

    _write(out, files)
    over = check_budgets(out) if minify else []     # budgets are measured on the minified build
    if over:
        raise BuildError(over)
    return {"files": {name: len(content) for name, content in files.items()},
            "lessons": [lesson.id for lesson, _, _ in built]}
