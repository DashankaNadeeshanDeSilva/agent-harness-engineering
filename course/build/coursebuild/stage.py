"""Compile a lesson's authored `stage` block into the compiled stage of the Shared Contracts.

Steps take events from a golden trace (`take: N`) or give them inline (`events:`). `compile_stage` leaves code
refs as authored; `compile_lesson_stage` resolves them to line ranges in the lesson's code blocks.
"""

import json
import re
from functools import cache
from pathlib import Path

from jsonschema import Draft202012Validator
from jsonschema.exceptions import best_match

from .regions import build_code_block, extract_region, resolve_stage_code

# Exactly the keys of RENDERERS in course/src/lesson/stage.js: the build accepts only what the runtime can draw.
RENDERERS = ("sequence", "window")
# A trace's run.start origin, or "authored" when any step of the stage or of a variant gives inline events.
ORIGINS = ("hand-written", "recorded", "live", "authored")
ROLES = ("problem", "technique", "solution", "trade-off", "insight")
BUILT_IN_METRICS = ("model_calls", "tool_calls", "window_tokens", "window_fill")
METRIC_FORMATS = ("int", "pct", "usd")
MIN_STEPS, MAX_STEPS = 6, 10
SCHEMA_PATH = Path("schema/trace-events.schema.json")
SEQ_KEY = re.compile(r"[0-9]+")

_text = {"type": "string", "minLength": 1}

STEP_SCHEMA = {
    "type": "object",
    "required": ["id", "name", "role", "caption"],
    "additionalProperties": False,
    "properties": {
        "id": {"type": "string", "pattern": r"^[a-z0-9]+(-[a-z0-9]+)*$"},
        "name": _text,
        "role": {"type": "string"},
        "caption": _text,
        "take": {"type": "integer", "minimum": 1},
        "events": {"type": "array", "minItems": 1, "items": {"type": "object"}},
        "labels": {"type": "object"},
        "values": {"type": "object"},
        "changed": {"type": ["array", "null"], "items": _text},
        "code": {"type": "object"},
    },
}

VARIANT_SCHEMA = {
    "type": "object",
    "required": ["id", "label", "steps"],
    "additionalProperties": False,
    "properties": {"id": STEP_SCHEMA["properties"]["id"], "label": _text, "trace": _text,
                   "steps": {"type": "array", "items": {"type": "object"}}},
}

STAGE_SCHEMA = {
    "type": "object",
    "required": ["renderers", "metrics", "steps"],
    "additionalProperties": False,
    "properties": {
        "renderers": {"type": "array", "minItems": 1, "items": {"type": "string"}},
        "metrics": {"type": "array", "items": {"type": ["string", "object"]}},
        "trace": _text,
        "steps": {"type": "array", "items": {"type": "object"}},
        "variants": {"type": "array", "items": {"type": "object"}},
    },
}

CUSTOM_METRIC_SCHEMA = {
    "type": "object",
    "required": ["id", "label", "format"],
    "additionalProperties": False,
    "properties": {"id": {"type": "string", "pattern": r"^[a-z][a-z0-9_]*$"}, "label": _text,
                   "format": {"type": "string"}},
}


class StageError(Exception):
    pass


def _fail(message: str):
    raise StageError(message)


def _schema_problem(schema: dict, instance) -> str | None:
    error = best_match(Draft202012Validator(schema).iter_errors(instance))
    if error is None:
        return None
    where = "/".join(str(p) for p in error.absolute_path)
    return f"{where}: {error.message}" if where else error.message


@cache
def _event_validator(root: Path) -> Draft202012Validator:
    path = root / SCHEMA_PATH
    try:
        return Draft202012Validator(json.loads(path.read_text(encoding="utf-8")))
    except FileNotFoundError:
        _fail(f"trace event schema not found: {path}")


def _event_problem(root: Path, event: dict) -> str | None:
    """Validate an event against the whole schema; explain a failure by the branch for its type."""
    validator = _event_validator(root)
    errors = list(validator.iter_errors(event))
    if not errors:
        return None
    branches = validator.schema["oneOf"]
    types = [b.get("properties", {}).get("type", {}).get("const") for b in branches]
    for error in errors:
        if error.validator != "oneOf":
            continue
        if event.get("type") not in types:
            return f"unknown event type {event.get('type')!r}"
        index = types.index(event["type"])
        sub = best_match(e for e in error.context if e.relative_schema_path[0] == index)
        if sub is not None:
            where = "/".join(str(p) for p in sub.absolute_path)
            return f"{where}: {sub.message}" if where else sub.message
    return best_match(errors).message


def _load_trace(root: Path, relative: str) -> list[dict]:
    path = root / relative
    if not path.is_file():
        _fail(f"trace not found: {relative}")
    events = []
    for n, line in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip():
            continue
        try:
            event = json.loads(line)
        except json.JSONDecodeError as exc:
            _fail(f"trace {relative} line {n} is not valid JSON: {exc}")
        if not isinstance(event, dict):
            _fail(f"trace {relative} line {n} is not a JSON object")
        problem = _event_problem(root, event)
        if problem:
            _fail(f"trace {relative}: event {event.get('seq', n)} is not valid: {problem}")
        if event["seq"] != len(events) + 1:
            _fail(f"trace {relative}: line {n} has seq {event['seq']}, expected {len(events) + 1}")
        events.append(event)
    if not events or events[0]["type"] != "run.start":
        _fail(f"trace {relative}: the first event must be run.start")
    return events


def _metrics(raw: list) -> tuple[list, set[str]]:
    seen, custom = set(), set()
    for metric in raw:
        if isinstance(metric, str):
            if metric not in BUILT_IN_METRICS:
                _fail(f"unknown metric {metric!r}: a built-in metric is one of {', '.join(BUILT_IN_METRICS)}")
            mid = metric
        else:
            problem = _schema_problem(CUSTOM_METRIC_SCHEMA, metric)
            if problem:
                _fail(f"custom metric: {problem}")
            mid = metric["id"]
            if mid in BUILT_IN_METRICS:
                _fail(f"custom metric {mid!r} has the id of a built-in metric")
            if metric["format"] not in METRIC_FORMATS:
                _fail(f"custom metric {mid!r}: unknown format {metric['format']!r}, "
                      f"expected one of {', '.join(METRIC_FORMATS)}")
            custom.add(mid)
        if mid in seen:
            _fail(f"duplicate metric {mid!r}")
        seen.add(mid)
    return raw, custom


def _compile_step(raw: dict, n: int, cursor: dict, trace: list[dict] | None, root: Path,
                  custom_metrics: set[str]) -> dict:
    label = repr(raw["id"]) if isinstance(raw.get("id"), str) else str(n)

    def fail(message: str):
        _fail(f"step {label}: {message}")

    problem = _schema_problem(STEP_SCHEMA, raw)
    if problem:
        fail(problem)
    if raw["role"] not in ROLES:
        fail(f"unknown role {raw['role']!r}, expected one of {', '.join(ROLES)}")
    if ("take" in raw) == ("events" in raw):
        fail("give either take: N or inline events:, not both or neither")

    if "take" in raw:
        if trace is None:
            fail("take needs a trace")
        remaining = len(trace) - cursor["used"]
        if raw["take"] > remaining:
            _fail(f"step {label} takes {raw['take']} events but only {remaining} remain in the trace")
        events = [dict(e) for e in trace[cursor["used"]:cursor["used"] + raw["take"]]]
        if events[0]["seq"] <= cursor["seq"]:
            fail(f"trace event {events[0]['seq']} comes after inline event {cursor['seq']}: "
                 "put inline events after the trace's events")
        cursor["used"] += raw["take"]
    else:
        events = []
        for given in raw["events"]:
            seq = cursor["seq"] + len(events) + 1
            if "seq" in given and given["seq"] != seq:
                fail(f"event has seq {given['seq']!r}, expected {seq}: inline events continue from the last")
            event = {"seq": seq, **{k: v for k, v in given.items() if k != "seq"}}
            problem = _event_problem(root, event)
            if problem:
                fail(f"event {seq} is not valid: {problem}")
            events.append(event)
    cursor["seq"] = events[-1]["seq"]

    seqs = {e["seq"] for e in events}
    labels = {}
    for key, text in (raw.get("labels") or {}).items():
        if not (isinstance(key, int) and not isinstance(key, bool)) and not (isinstance(key, str) and SEQ_KEY.fullmatch(key)):
            fail(f"labels are keyed by an event's seq, not {key!r}")
        if int(key) not in seqs:
            fail(f"label for event {int(key)}, which is not in this step")
        if not isinstance(text, str) or not text:
            fail(f"label for event {int(key)} must be text")
        labels[str(int(key))] = text
    values = raw.get("values") or {}
    for key, value in values.items():
        if key not in custom_metrics:
            fail(f"value for {key!r}, which is not a custom metric of this stage")
        if isinstance(value, bool) or not isinstance(value, int | float):
            fail(f"value for {key!r} must be a number, not {value!r}")

    return {"id": raw["id"], "name": raw["name"], "role": raw["role"], "caption": raw["caption"],
            "events": events, "labels": labels, "values": dict(values), "changed": raw.get("changed"),
            "code": raw.get("code") or {}}


def _check_compaction(steps: list[dict]):
    """Every context.compact replaces at least one block, and only blocks in the window at that point.

    Follows the block ids of `windowAfter` in course/src/core/run.js.
    """
    window: list[str] = []
    for event in (e for s in steps for e in s["events"]):
        eid = f"e{event['seq']}"
        kind = event["type"]
        if kind == "run.start":
            window += [bid for bid, key in (("system", "system_tokens"), ("tools", "tools_tokens")) if event[key] > 0]
        elif kind in ("user.message", "model.response", "tool.result", "context.append"):
            window.append(eid)
        elif kind == "context.compact":
            if not event["replaced"]:
                _fail(f"context.compact {eid} replaces nothing")
            for bid in event["replaced"]:
                if bid not in window:
                    _fail(f"context.compact {eid} replaces {bid!r}, which is not in the window at that point")
            window = [bid for bid in window if bid not in event["replaced"]] + [eid]


def _compile_run(raw: dict, root: Path, draft: bool, custom_metrics: set[str]) -> tuple[list[dict], str, str | None]:
    """Compile the steps of the stage or of a variant. Returns (steps, origin, trace_origin): origin is the
    trace's origin, or "authored" when any step gives inline events; trace_origin is the trace's run.start
    origin, or None for a run with no trace."""
    trace = _load_trace(root, raw["trace"]) if "trace" in raw else None
    steps_raw = raw["steps"]
    if not steps_raw:
        _fail("a stage needs at least one step")
    if not draft and not MIN_STEPS <= len(steps_raw) <= MAX_STEPS:
        _fail(f"a stage has {MIN_STEPS} to {MAX_STEPS} steps, this one has {len(steps_raw)}")
    cursor = {"used": 0, "seq": 0}
    steps, ids = [], set()
    for n, step in enumerate(steps_raw, 1):
        if isinstance(step.get("id"), str):
            if step["id"] in ids:
                _fail(f"duplicate step id {step['id']!r}")
            ids.add(step["id"])
        steps.append(_compile_step(step, n, cursor, trace, root, custom_metrics))
    first = steps[0]["events"][0]["type"]
    if first != "run.start":
        _fail(f"the first event of a run must be run.start, not {first!r}")
    if trace is not None and cursor["used"] < len(trace):
        unused = len(trace) - cursor["used"]
        _fail(f"{unused} event{'s' if unused != 1 else ''} of the trace {'are' if unused != 1 else 'is'} not used: "
              f"the steps take {cursor['used']} of {len(trace)}")
    _check_compaction(steps)
    trace_origin = trace[0]["origin"] if trace is not None else None
    authored = trace is None or any("events" in step for step in steps_raw)
    return steps, "authored" if authored else trace_origin, trace_origin


def compile_stage(block: dict, *, root: Path, draft: bool = False) -> dict:
    """Compile an authored stage block. Raises StageError with a message naming what is wrong."""
    root = Path(root).resolve()
    if not isinstance(block, dict):
        _fail("the stage block must be a mapping")
    problem = _schema_problem(STAGE_SCHEMA, block)
    if problem:
        _fail(problem)
    for renderer in block["renderers"]:
        if renderer not in RENDERERS:
            _fail(f"unknown renderer {renderer!r}: the course runtime has {', '.join(RENDERERS)}")
    if len(block["renderers"]) > 2:
        _fail(f"a stage has at most two renderers, this one has {len(block['renderers'])}")
    if len(set(block["renderers"])) != len(block["renderers"]):
        _fail("a renderer is listed twice")
    metrics, custom = _metrics(block["metrics"])

    steps, origin, trace_origin = _compile_run(block, root, draft, custom)

    variants, variant_ids, variant_origins = [], set(), []
    for n, raw in enumerate(block.get("variants") or [], 1):
        label = repr(raw["id"]) if isinstance(raw.get("id"), str) else str(n)
        try:
            problem = _schema_problem(VARIANT_SCHEMA, raw)
            if problem:
                _fail(problem)
            if raw["id"] in variant_ids:
                _fail("duplicate variant id")
            variant_ids.add(raw["id"])
            variant_steps, variant_origin, variant_trace_origin = _compile_run(raw, root, draft, custom)
            # Two traces of different origins never share a stage, whatever inline steps either run adds.
            if None not in (trace_origin, variant_trace_origin) and variant_trace_origin != trace_origin:
                _fail(f"its origin {variant_trace_origin!r} differs from the stage's {trace_origin!r}")
            variant_origins.append(variant_origin)
        except StageError as exc:
            raise StageError(f"variant {label}: {exc}") from None
        variants.append({"id": raw["id"], "label": raw["label"], "steps": variant_steps})

    if "authored" in variant_origins:
        origin = "authored"
    return {"renderers": list(block["renderers"]), "origin": origin, "metrics": metrics, "steps": steps,
            "variants": variants}


def compile_lesson_stage(lesson, *, root: Path) -> tuple[dict | None, list[dict]]:
    """Compile a parsed lesson's stage and build its code blocks; the stage's code refs become line ranges.

    Returns (stage, code_blocks); stage is None for a draft with no stage block. Raises StageError for the
    stage and RegionError (from .regions) for a code block or a code ref.
    """
    root = Path(root).resolve()
    blocks = [build_code_block(block, root=root) for block in lesson.code_blocks]
    if lesson.stage_block is None:
        return None, blocks
    stage = compile_stage(lesson.stage_block, root=root, draft=lesson.draft)
    code = {block["id"]: extract_region(root / block["file"], block["region"]) for block in lesson.code_blocks}
    return resolve_stage_code(stage, code), blocks
