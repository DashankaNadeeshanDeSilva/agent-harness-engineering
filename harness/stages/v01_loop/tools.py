"""The tools the v1 agent can use. There is one: read_file, confined to a workspace folder."""

from dataclasses import dataclass
from pathlib import Path
from typing import Callable

from shared.types import ToolSpec


class ToolError(Exception):
    """A tool could not do what it was asked. The loop sends the message to the model."""


@dataclass(frozen=True)
class Tool:
    """What the model sees (`spec`) and the function the harness runs (`fn`)."""

    spec: ToolSpec
    fn: Callable[..., str]


def read_file_tool(workspace: Path) -> Tool:
    root = Path(workspace).resolve()

    def read_file(path: str) -> str:
        # resolve() follows symlinks and removes "..", so the containment check sees the real target.
        target = (root / path).resolve()
        if not target.is_relative_to(root):
            raise ToolError(f"path is outside the workspace: {path}")
        if not target.exists():
            raise ToolError(f"no such file: {path}")
        if not target.is_file():
            raise ToolError(f"not a file: {path}")
        return target.read_text(encoding="utf-8")

    spec = ToolSpec(
        name="read_file",
        description="Read a text file in the repository and return its contents.",
        parameters={
            "type": "object",
            "properties": {"path": {"type": "string", "description": "Path relative to the repository root."}},
            "required": ["path"],
        },
    )
    return Tool(spec, read_file)
