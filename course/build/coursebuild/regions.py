"""Code shown in a lesson: named regions of harness files, highlighted, and the line refs that point into them.

A region is the lines between `# region: <name>` and the next `# endregion` in a file under `harness/`.
A ref is `{match: text}` (the one line containing it), `{from: text, to: text}` (inclusive), or a list of
those. Refs are text, so they survive lines moving; each text must match exactly one line of the region.
"""

import re
import textwrap
from collections.abc import Mapping
from pathlib import Path

from pygments import highlight
from pygments.formatters import HtmlFormatter
from pygments.lexers import get_lexer_by_name

LANGUAGES = {".py": "python"}
HARNESS = "harness"
MARKER = re.compile(r"^\s*# region: (?P<name>\S+)\s*$")
END = re.compile(r"^\s*# endregion\s*$")


class RegionError(Exception):
    pass


def extract_region(path: Path, name: str) -> list[str]:
    """The lines of region `name` in `path`, dedented, with its markers removed."""
    lines = Path(path).read_text(encoding="utf-8").splitlines()
    starts = [i for i, line in enumerate(lines) if (m := MARKER.match(line)) and m["name"] == name]
    if not starts:
        raise RegionError(f"region {name!r} not found in {path}")
    if len(starts) > 1:
        raise RegionError(f"region {name!r} appears {len(starts)} times in {path}")
    body = []
    for line in lines[starts[0] + 1:]:
        if END.match(line):
            break
        if MARKER.match(line):
            raise RegionError(f"region {name!r} in {path} contains another region marker: {line.strip()}")
        body.append(line)
    else:
        raise RegionError(f"region {name!r} is never closed in {path}")
    if not any(line.strip() for line in body):
        raise RegionError(f"region {name!r} in {path} is empty")
    return textwrap.dedent("\n".join(body)).split("\n")


def highlight_lines(lines: list[str], language: str) -> list[str]:
    """One HTML string per line, with Pygments CSS classes and no inline styles.

    Pygments' HTML formatter closes and reopens a token's span at each newline, so a string or comment
    that spans lines leaves every line with balanced tags.
    """
    lexer = get_lexer_by_name(language, stripnl=False)
    html = highlight("\n".join(lines) + "\n", lexer, HtmlFormatter(nowrap=True))
    out = html.split("\n")
    if out and out[-1] == "":
        out.pop()
    if len(out) != len(lines):
        raise RegionError(f"highlighting gave {len(out)} lines for {len(lines)} lines of {language}")
    return out


def _lines_matching(lines: list[str], text) -> int:
    if not isinstance(text, str) or not text:
        raise RegionError(f"a code ref's text must be a non-empty string, not {text!r}")
    found = [n for n, line in enumerate(lines, 1) if text in line]
    if not found:
        raise RegionError(f"{text!r} matches no line")
    if len(found) > 1:
        raise RegionError(f"{text!r} matches {len(found)} lines ({', '.join(map(str, found))}): "
                          "make the text longer so it matches one")
    return found[0]


def resolve_lines(lines: list[str], ref) -> list[list[int]]:
    """Turn a ref into 1-based inclusive line ranges inside `lines`."""
    refs = ref if isinstance(ref, list) else [ref]
    if not refs:
        raise RegionError("a code ref is {match: text}, {from: text, to: text} or a list of them, not an empty list")
    ranges = []
    for one in refs:
        if isinstance(one, dict) and one.keys() == {"match"}:
            n = _lines_matching(lines, one["match"])
            ranges.append([n, n])
        elif isinstance(one, dict) and one.keys() == {"from", "to"}:
            start, end = _lines_matching(lines, one["from"]), _lines_matching(lines, one["to"])
            if end < start:
                raise RegionError(f"'to' comes before 'from': {one['to']!r} is line {end}, "
                                  f"{one['from']!r} is line {start}")
            ranges.append([start, end])
        else:
            raise RegionError(f"a code ref is {{match: text}}, {{from: text, to: text}} or a list of them, not {one!r}")
    return ranges


def build_code_block(block: dict, *, root: Path) -> dict:
    """A lesson's code block `{id, file, region}`, with its region highlighted line by line."""
    root = Path(root).resolve()
    label = f"code block {block['id']!r}"
    path = (root / block["file"]).resolve()
    if not path.is_relative_to(root / HARNESS):
        raise RegionError(f"{label}: {block['file']!r} must be a file under {HARNESS}/: "
                          "lesson code comes only from harness regions")
    if not path.is_file():
        raise RegionError(f"{label}: file not found: {block['file']}")
    language = LANGUAGES.get(path.suffix)
    if language is None:
        raise RegionError(f"{label}: no language for {path.suffix!r} files, expected one of {', '.join(LANGUAGES)}")
    try:
        lines = highlight_lines(extract_region(path, block["region"]), language)
    except RegionError as exc:
        raise RegionError(f"{label}: {exc}") from None
    return {"id": block["id"], "file": block["file"], "region": block["region"], "language": language,
            "lines": lines}


def _resolve_steps(steps: list[dict], code: Mapping[str, list[str]], prefix: str) -> list[dict]:
    resolved = []
    for step in steps:
        where = f"{prefix}step {step['id']!r}"
        refs = {}
        for block_id, ref in (step.get("code") or {}).items():
            if block_id not in code:
                known = ", ".join(map(repr, code)) or "none"
                raise RegionError(f"{where}: unknown code block {block_id!r}, the lesson declares {known}")
            try:
                refs[block_id] = resolve_lines(code[block_id], ref)
            except RegionError as exc:
                raise RegionError(f"{where}: code block {block_id!r}: {exc}") from None
        resolved.append({**step, "code": refs})
    return resolved


def resolve_stage_code(stage: dict, code: Mapping[str, list[str]]) -> dict:
    """A copy of a compiled stage whose steps' code refs are line ranges. `code` maps block id to its lines."""
    variants = [{**variant, "steps": _resolve_steps(variant["steps"], code, f"variant {variant['id']!r}: ")}
                for variant in stage.get("variants") or []]
    return {**stage, "steps": _resolve_steps(stage["steps"], code, ""), "variants": variants}
