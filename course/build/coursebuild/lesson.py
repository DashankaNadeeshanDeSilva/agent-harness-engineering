"""Lesson files under course/lessons/: YAML front matter, then eight `##` sections."""

import re
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator
from jsonschema.exceptions import best_match
from markdown_it import MarkdownIt

from .syllabus import Syllabus
from .volatile import is_date, is_https_url, load_yaml

# (heading, key) in the order a lesson must give them. "Build step" only when the syllabus has a build.
SECTIONS = (
    ("The problem", "problem"),
    ("Watch it run", "watch"),
    ("Under the hood", "hood"),
    ("Try it", "try"),
    ("In production", "production"),
    ("In the frameworks", "frameworks"),
    ("Check", "check"),
    ("Build step", "build"),
)
HEADINGS = dict(SECTIONS)
TITLES = {key: heading for heading, key in SECTIONS}

# Fenced block language -> the section key it belongs in.
DATA_BLOCKS = {"stage": "watch", "code": "hood", "frameworks": "frameworks", "check": "check"}

SLUG = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
STEP_SUFFIX = re.compile(r"-s\d+$")
RESERVED_SLUGS = {"settings", "sidebar", "customize", "upgrade", "downloads"}
FRONT_MATTER = re.compile(r"\A---\n(.*?\n)---\n(.*)\Z", re.S)

_text = {"type": "string", "minLength": 1}

FRONT_MATTER_SCHEMA = {
    "type": "object",
    "required": ["id", "slug", "title", "summary", "tier", "minutes", "prerequisites", "build", "terms",
                 "sources"],
    "additionalProperties": False,
    "properties": {
        "id": {"type": "string", "pattern": r"^\d\d\.\d+$"},
        "slug": {"type": "string"},
        "title": _text,
        "summary": _text,
        "tier": {"type": "string"},
        "minutes": {"type": "integer"},
        "prerequisites": {"type": "array", "items": {"type": "string", "pattern": r"^\d\d\.\d+$"},
                          "uniqueItems": True},
        "build": {"type": ["string", "null"]},
        "draft": {"type": "boolean"},
        "terms": {"type": "array", "items": {
            "type": "object", "required": ["term", "definition"], "additionalProperties": False,
            "properties": {"term": _text, "definition": _text}}},
        "sources": {"type": "array", "items": {
            "type": "object", "required": ["title", "org", "date", "url"], "additionalProperties": False,
            "properties": {"title": _text, "org": _text, "date": _text, "url": _text}}},
    },
}

CODE_BLOCK_SCHEMA = {
    "type": "object", "required": ["id", "file", "region"], "additionalProperties": False,
    "properties": {"id": _text, "file": _text, "region": _text},
}

FRAMEWORKS_BLOCK_SCHEMA = {
    "type": "object", "required": ["keys"], "additionalProperties": False,
    "properties": {"keys": {"type": "array", "items": _text, "uniqueItems": True}},
}

CHECK_ITEM_SCHEMA = {
    "type": "object",
    "required": ["id", "kind", "prompt", "multiple", "options"],
    "additionalProperties": False,
    "properties": {
        "id": {"type": "string", "pattern": SLUG.pattern},
        "kind": {"enum": ["choose", "predict"]},
        "prompt": _text,
        "multiple": {"type": "boolean"},
        "before": _text,
        "options": {"type": "array", "minItems": 2, "items": {
            "type": "object", "required": ["text", "correct", "why"], "additionalProperties": False,
            "properties": {"text": _text, "correct": {"type": "boolean"}, "why": _text}}},
    },
    "if": {"properties": {"kind": {"const": "predict"}}},
    "then": {"required": ["before"]},
    "else": {"not": {"required": ["before"]}},
}


class LessonError(Exception):
    def __init__(self, path: Path, message: str):
        super().__init__(f"{path}: {message}")
        self.path, self.message = path, message


@dataclass
class Lesson:
    id: str
    slug: str
    title: str
    summary: str
    tier: str
    minutes: int
    prerequisites: list[str]
    build: str | None
    draft: bool
    terms: list[dict]
    sources: list[dict]
    sections: dict[str, str]
    stage_block: dict | None
    code_blocks: list[dict]
    check_items: list[dict]
    framework_keys: list[str]


def _schema_error(schema: dict, instance) -> str | None:
    error = best_match(Draft202012Validator(schema).iter_errors(instance))
    if error is None:
        return None
    where = "/".join(str(p) for p in error.absolute_path)
    return f"{where}: {error.message}" if where else error.message


def _markdown() -> MarkdownIt:
    return MarkdownIt("commonmark", {"html": False})


def _check_front_matter(meta: dict, syllabus: Syllabus, fail) -> None:
    problem = _schema_error(FRONT_MATTER_SCHEMA, meta)
    if problem:
        fail(f"front matter: {problem}")
    try:
        ref = syllabus.lesson(meta["id"])
    except KeyError:
        fail(f"id {meta['id']} is not in the syllabus")
    if meta["title"] != ref.title:
        fail(f"title does not match the syllabus: {meta['title']!r}, the syllabus has {ref.title!r}")
    if meta["tier"] != ref.tier:
        fail(f"tier does not match the syllabus: {meta['tier']!r}, the syllabus has {ref.tier!r}")
    if meta["build"] != ref.build:
        fail(f"build does not match the syllabus: {meta['build']!r}, the syllabus has {ref.build!r}")
    for prerequisite in meta["prerequisites"]:
        if prerequisite == meta["id"]:
            fail(f"lesson {meta['id']} lists itself as a prerequisite")
        try:
            syllabus.lesson(prerequisite)
        except KeyError:
            fail(f"unknown prerequisite {prerequisite!r}: it is not a lesson in the syllabus")
    slug = meta["slug"]
    if not SLUG.match(slug):
        fail(f"slug must match {SLUG.pattern}: {slug!r}")
    if STEP_SUFFIX.search(slug):
        fail(f"slug must not end in -s<number>: {slug!r}")
    if slug in RESERVED_SLUGS or slug.startswith("comment-"):
        fail(f"slug is reserved: {slug!r}")
    if type(meta["minutes"]) is not int:          # jsonschema counts 10.0 as an integer
        fail(f"minutes must be a whole number, not {meta['minutes']!r}")
    if not 7 <= meta["minutes"] <= 12:
        fail(f"minutes must be between 7 and 12, not {meta['minutes']}")
    if len(meta["summary"]) > 160:
        fail(f"summary must be at most 160 characters, it has {len(meta['summary'])}")
    if not meta["sources"] and not meta.get("draft", False):
        fail("a lesson needs at least one source")
    for n, source in enumerate(meta["sources"], 1):
        if not is_date(source["date"], day_required=False):
            fail(f"source {n}: date must be a real date as YYYY-MM-DD, YYYY-MM or YYYY, not {source['date']!r}")
        if not is_https_url(source["url"]):
            fail(f"source url must be https with no whitespace: source {n} has {source['url']!r}")


def _split_sections(tokens: list, build_allowed: bool, fail) -> list[tuple[str, list]]:
    starts = [i for i, t in enumerate(tokens) if t.type == "heading_open" and t.tag == "h2" and t.level == 0]
    if not starts or starts[0] != 0:
        fail("text before the first section")
    sections = []
    for n, start in enumerate(starts):
        heading = tokens[start + 1].content.strip()
        end = starts[n + 1] if n + 1 < len(starts) else len(tokens)
        if heading not in HEADINGS:
            fail(f"unknown section: {heading}")
        if any(heading == seen for seen, _ in sections):
            fail(f"duplicate section: {heading}")
        sections.append((heading, tokens[start + 3:end]))   # skip heading_open, inline, heading_close
    found = [heading for heading, _ in sections]
    if "Build step" in found and not build_allowed:
        fail("Build step is not allowed: the syllabus gives this lesson no build stage")
    expected = [heading for heading, _ in SECTIONS if heading != "Build step" or build_allowed]
    for heading in expected:
        if heading not in found:
            fail(f"missing section: {heading}")
    if found != expected:
        fail(f"sections out of order: {', '.join(found)}; expected {', '.join(expected)}")
    return sections


def _check_items(raw, draft: bool, fail) -> list[dict]:
    if raw is None:
        raw = []
    if not isinstance(raw, list):
        fail("the check block must be a YAML list of check items")
    seen = set()
    for n, item in enumerate(raw, 1):
        if not isinstance(item, dict):
            fail(f"check item {n} must be a mapping")
        label = repr(item["id"]) if isinstance(item.get("id"), str) else str(n)
        problem = _schema_error(CHECK_ITEM_SCHEMA, item)
        if problem:
            fail(f"check item {label}: {problem}")
        if item["id"] in seen:
            fail(f"duplicate check item id {label}")
        seen.add(item["id"])
        correct = sum(option["correct"] for option in item["options"])
        if correct == 0:
            fail(f"check item {label} needs a correct option")
        if correct > 1 and not item["multiple"]:
            fail(f"check item {label} has {correct} correct options but multiple is false")
    if not raw and not draft:
        fail("Check needs at least one check item")
    return raw


def _code_blocks(raw: list, fail) -> list[dict]:
    seen = set()
    for n, block in enumerate(raw, 1):
        problem = _schema_error(CODE_BLOCK_SCHEMA, block)
        if problem:
            fail(f"code block {n}: {problem}")
        if block["id"] in seen:
            fail(f"duplicate code block id {block['id']!r}")
        seen.add(block["id"])
    return raw


def _framework_keys(raw, frameworks: Mapping[str, dict], draft: bool, fail) -> list[str]:
    keys = []
    if raw is not None:
        problem = _schema_error(FRAMEWORKS_BLOCK_SCHEMA, raw)
        if problem:
            fail(f"frameworks block: {problem}")
        keys = raw["keys"]
    for key in keys:
        if key not in frameworks:
            fail(f"unknown framework key: {key}")
    vendors = {frameworks[key]["vendor"] for key in keys}
    if len(vendors) < 3 and not draft:
        fail(f"In the frameworks needs entries from at least three vendors, it has {len(vendors)}")
    return sorted(keys, key=lambda k: (frameworks[k]["name"].casefold(), k))


def parse_lesson(path: Path, syllabus: Syllabus, frameworks: Mapping[str, dict]) -> Lesson:
    def fail(message: str):
        raise LessonError(path, message)

    text = Path(path).read_text(encoding="utf-8").replace("\r\n", "\n")
    match = FRONT_MATTER.match(text if text.endswith("\n") else text + "\n")
    if not match:
        fail("a lesson starts with YAML front matter between two --- lines")
    try:
        meta = load_yaml(match.group(1))
    except (yaml.YAMLError, ValueError) as exc:
        fail(f"front matter is not valid YAML: {exc}")
    if not isinstance(meta, dict):
        fail("front matter must be a YAML mapping")
    _check_front_matter(meta, syllabus, fail)
    draft = meta.get("draft", False)
    build_allowed = syllabus.lesson(meta["id"]).build is not None

    md = _markdown()
    env: dict = {}
    tokens = md.parse(match.group(2), env)
    blocks: dict[str, list] = {kind: [] for kind in DATA_BLOCKS}
    sections: dict[str, str] = {}
    for heading, body in _split_sections(tokens, build_allowed, fail):
        key = HEADINGS[heading]
        if not body and not draft:
            fail(f"section is empty: {heading}")
        prose = []
        for token in body:
            kind = token.info.strip().split(" ")[0] if token.type == "fence" else None
            if kind not in DATA_BLOCKS:
                prose.append(token)
                continue
            if DATA_BLOCKS[kind] != key:
                fail(f"a {kind} block belongs in {TITLES[DATA_BLOCKS[kind]]}, not {heading}")
            try:
                blocks[kind].append(load_yaml(token.content))
            except (yaml.YAMLError, ValueError) as exc:
                fail(f"{heading}: {kind} block is not valid YAML: {exc}")
        sections[key] = md.renderer.render(prose, md.options, env)

    for kind in ("stage", "frameworks", "check"):
        if len(blocks[kind]) > 1:
            fail(f"only one {kind} block is allowed, found {len(blocks[kind])}")
    stage = blocks["stage"][0] if blocks["stage"] else None
    if stage is not None and not isinstance(stage, dict):
        fail("the stage block must be a YAML mapping")
    stage = stage or None                          # an empty block is no block
    if stage is None and not draft:
        fail("missing stage block: Watch it run needs one fenced stage block (lowercase ```stage)")
    check_items = _check_items(blocks["check"][0] if blocks["check"] else None, draft, fail)
    framework_keys = _framework_keys(blocks["frameworks"][0] if blocks["frameworks"] else None,
                                     frameworks, draft, fail)

    return Lesson(
        id=meta["id"], slug=meta["slug"], title=meta["title"], summary=meta["summary"], tier=meta["tier"],
        minutes=meta["minutes"], prerequisites=list(meta["prerequisites"]), build=meta["build"], draft=draft,
        terms=meta["terms"], sources=meta["sources"], sections=sections, stage_block=stage,
        code_blocks=_code_blocks(blocks["code"], fail), check_items=check_items,
        framework_keys=framework_keys,
    )
