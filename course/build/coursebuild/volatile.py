"""Dated facts under course/volatile/: framework entries for "In the frameworks"."""

import datetime
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator
from jsonschema.exceptions import best_match

FRAMEWORK_SCHEMA = {
    "type": "object",
    "required": ["vendor", "name", "text", "as_of", "source"],
    "additionalProperties": False,
    "properties": {
        "vendor": {"type": "string", "minLength": 1},
        "name": {"type": "string", "minLength": 1},
        "text": {"type": "string", "minLength": 1},
        "as_of": {"type": "string", "pattern": r"^\d{4}-\d{2}-\d{2}$"},
        "source": {"type": "string", "pattern": r"^https://\S+$"},
    },
}
_validator = Draft202012Validator(FRAMEWORK_SCHEMA)


class VolatileError(Exception):
    def __init__(self, path: Path, message: str):
        super().__init__(f"{path}: {message}")
        self.path, self.message = path, message


def dates_as_text(value):
    """YAML reads 2026-12-01 as a date; the course keeps dates as ISO text."""
    if isinstance(value, datetime.date):
        return value.isoformat()
    if isinstance(value, dict):
        return {k: dates_as_text(v) for k, v in value.items()}
    if isinstance(value, list):
        return [dates_as_text(v) for v in value]
    return value


def load_frameworks(path: Path) -> dict[str, dict]:
    try:
        data = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    except yaml.YAMLError as exc:
        raise VolatileError(path, f"not valid YAML: {exc}") from exc
    if data is None:
        return {}
    if not isinstance(data, dict):
        raise VolatileError(path, "must be a mapping of key to framework entry")
    entries = {}
    for key, entry in data.items():
        entry = dates_as_text(entry)
        error = best_match(_validator.iter_errors(entry))
        if error is not None:
            where = "/".join(str(p) for p in error.absolute_path)
            raise VolatileError(path, f"{key}: {where + ': ' if where else ''}{error.message}")
        entries[str(key)] = entry
    return entries
