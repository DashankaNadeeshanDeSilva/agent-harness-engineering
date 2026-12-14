"""Helpers for writing scripted-provider fixtures in tests.

These are plain functions, not pytest fixtures. Test modules import them with
``from conftest import reply, tool_reply, write_fixture``: ``harness/tests`` has no
``__init__.py``, so pytest's default ``prepend`` import mode puts this directory on
``sys.path`` and imports this file as the module ``conftest``.
"""

import json
from pathlib import Path


def reply(stop: str, text: str = "", **kw) -> dict:
    """One scripted reply. Extra keywords (``tool_calls``, ``expect_last_role``) are copied in."""
    return {"stop": stop, "text": text, "tool_calls": [], **kw}


def tool_reply(name: str, args: dict, *, id: str = "c1", text: str = "", **kw) -> dict:
    """A reply that asks for one tool call."""
    return reply("tool_call", text, tool_calls=[{"id": id, "name": name, "args": args}], **kw)


def write_fixture(
    tmp_path: Path,
    responses: list[dict],
    name: str = "fixture.json",
    *,
    origin: str = "hand-written",
    note: str = "test fixture",
    context_window: int = 200000,
) -> Path:
    """Write a fixture file under ``tmp_path`` and return its path."""
    path = tmp_path / name
    path.write_text(
        json.dumps(
            {"origin": origin, "note": note, "context_window": context_window, "responses": responses},
            indent=2,
        )
    )
    return path
