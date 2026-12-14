"""Dated facts under course/volatile/: framework entries for "In the frameworks"."""

import datetime
import re
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator
from jsonschema.exceptions import best_match

_text = {"type": "string", "minLength": 1}

FRAMEWORK_SCHEMA = {
    "type": "object",
    "required": ["vendor", "name", "text", "as_of", "source"],
    "additionalProperties": False,
    "properties": {"vendor": _text, "name": _text, "text": _text, "as_of": _text, "source": _text},
}
_validator = Draft202012Validator(FRAMEWORK_SCHEMA)

HTTPS_URL = re.compile(r"https://[^\s/?#]+[^\s]*")
_DATE_FORMS = (
    (re.compile(r"\d{4}-\d{2}-\d{2}"), "%Y-%m-%d"),
    (re.compile(r"\d{4}-\d{2}"), "%Y-%m"),
    (re.compile(r"\d{4}"), "%Y"),
)


class VolatileError(Exception):
    def __init__(self, path: Path, message: str):
        super().__init__(f"{path}: {message}")
        self.path, self.message = path, message


class _TextDateLoader(yaml.SafeLoader):
    """A safe loader that keeps dates as the text written, so a bad date is a validation error."""


_TextDateLoader.add_constructor("tag:yaml.org,2002:timestamp",
                                lambda loader, node: loader.construct_scalar(node))


def load_yaml(text: str):
    """yaml.safe_load, but dates stay text. Raises yaml.YAMLError or ValueError (e.g. `!!int ten`)."""
    return yaml.load(text, Loader=_TextDateLoader)


def is_https_url(value) -> bool:
    """https://, a host, and no whitespace anywhere (a trailing newline included)."""
    return isinstance(value, str) and HTTPS_URL.fullmatch(value) is not None


def is_date(value, *, day_required: bool = True) -> bool:
    """A real calendar date as YYYY-MM-DD, or also YYYY-MM or YYYY when day_required is False."""
    if not isinstance(value, str):
        return False
    forms = _DATE_FORMS[:1] if day_required else _DATE_FORMS
    for pattern, fmt in forms:
        if pattern.fullmatch(value):
            try:
                datetime.datetime.strptime(value, fmt)
            except ValueError:
                return False
            return True
    return False


def load_frameworks(path: Path) -> dict[str, dict]:
    try:
        data = load_yaml(Path(path).read_text(encoding="utf-8"))
    except (yaml.YAMLError, ValueError) as exc:
        raise VolatileError(path, f"not valid YAML: {exc}") from exc
    if data is None:
        return {}
    if not isinstance(data, dict):
        raise VolatileError(path, "must be a mapping of key to framework entry")
    entries = {}
    for key, entry in data.items():
        error = best_match(_validator.iter_errors(entry))
        if error is not None:
            where = "/".join(str(p) for p in error.absolute_path)
            raise VolatileError(path, f"{key}: {where + ': ' if where else ''}{error.message}")
        if not is_date(entry["as_of"]):
            raise VolatileError(path, f"{key}: as_of must be a real date as YYYY-MM-DD, not {entry['as_of']!r}")
        if not is_https_url(entry["source"]):
            raise VolatileError(path, f"{key}: source must be an https URL with no whitespace, "
                                      f"not {entry['source']!r}")
        entries[str(key)] = entry
    return entries
