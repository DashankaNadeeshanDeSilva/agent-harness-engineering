"""The trace writer: numbered events, each checked against schema/trace-events.schema.json."""

import dataclasses
import json
from functools import cache
from pathlib import Path
from typing import Any

# harness/shared/trace.py -> the repository root, whatever the working directory is.
SCHEMA_PATH = Path(__file__).resolve().parents[2] / "schema" / "trace-events.schema.json"


@cache
def _validators() -> dict:
    """One validator per event type, built from that type's branch of the schema."""
    # jsonschema is a dev dependency; `uv run` installs the dev group by default.
    from jsonschema import Draft202012Validator

    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    Draft202012Validator.check_schema(schema)
    return {b["properties"]["type"]["const"]: Draft202012Validator(b) for b in schema["oneOf"]}


def to_jsonable(obj: Any) -> Any:
    """Dataclasses become dicts, tuples and lists become lists, dict keys become strings."""
    if dataclasses.is_dataclass(obj) and not isinstance(obj, type):
        return {f.name: to_jsonable(getattr(obj, f.name)) for f in dataclasses.fields(obj)}
    if isinstance(obj, (list, tuple)):
        return [to_jsonable(v) for v in obj]
    if isinstance(obj, dict):
        return {str(k): to_jsonable(v) for k, v in obj.items()}
    if obj is None or isinstance(obj, (str, int, float, bool)):
        return obj
    raise TypeError(f"cannot put a {type(obj).__name__} in a trace event")


class TraceWriter:
    def __init__(self, path: Path | None = None):
        self.path = Path(path) if path is not None else None
        self.events: list[dict] = []
        if self.path is not None:
            self.path.write_text("", encoding="utf-8")

    def emit(self, type: str, **fields) -> dict:
        validators = _validators()
        if type not in validators:
            raise ValueError(f"unknown event type: {type!r}")
        if "seq" in fields:
            raise ValueError("seq is numbered by the trace writer and cannot be passed in")
        event = {"seq": len(self.events) + 1, "type": type, **to_jsonable(fields)}
        errors = sorted(e.message for e in validators[type].iter_errors(event))
        if errors:
            raise ValueError(f"invalid {type} event: {'; '.join(errors)}")
        self.events.append(event)
        if self.path is not None:
            with self.path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(event, ensure_ascii=False, separators=(",", ":")) + "\n")
        return event


def load_trace(path: Path) -> list[dict]:
    return [json.loads(line) for line in Path(path).read_text(encoding="utf-8").splitlines() if line.strip()]
