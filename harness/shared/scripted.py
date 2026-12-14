"""A provider that replays model replies from a fixture file. It is the only provider."""

import json
from pathlib import Path
from typing import Sequence

from shared.tokens import message_tokens, tools_tokens
from shared.types import Message, ModelResponse, ToolCall, ToolSpec


class ScriptExhausted(Exception):
    """The harness asked for more replies than the fixture holds."""


class ScriptMismatch(Exception):
    """The conversation is not in the state the fixture's next reply expects."""


class ScriptedProvider:
    def __init__(self, path: Path):
        self.path = Path(path)
        data = json.loads(self.path.read_text(encoding="utf-8"))
        self.origin: str = data["origin"]
        self.note: str = data.get("note", "")
        self.context_window: int = data["context_window"]
        self._responses: list[dict] = data["responses"]
        self._next = 0

    def complete(self, messages: Sequence[Message], tools: Sequence[ToolSpec] = ()) -> ModelResponse:
        n = len(self._responses)
        if self._next >= n:
            raise ScriptExhausted(
                f"{self.path.name} has {n} {'reply' if n == 1 else 'replies'}; "
                f"the harness asked for reply {self._next + 1}"
            )
        script = self._responses[self._next]
        expected = script.get("expect_last_role")
        got = messages[-1].role if messages else None
        if expected is not None and got != expected:
            raise ScriptMismatch(
                f"{self.path.name} reply {self._next + 1}: "
                f"expected the last message to be from {expected!r}, got {got!r}"
            )
        self._next += 1
        calls = tuple(ToolCall(c["id"], c["name"], c["args"]) for c in script.get("tool_calls", []))
        text = script.get("text", "")
        return ModelResponse(
            stop=script["stop"],
            text=text,
            tool_calls=calls,
            tokens_in=sum(message_tokens(m) for m in messages) + tools_tokens(tools),
            tokens_out=message_tokens(Message("assistant", text, tool_calls=calls)),
        )
