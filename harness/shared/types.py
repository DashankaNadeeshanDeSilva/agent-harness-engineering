"""The values that pass between the harness and a model. All are frozen dataclasses."""

from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class ToolCall:
    """The model asks the harness to run the tool `name` with `args`."""

    id: str
    name: str
    args: dict


@dataclass(frozen=True)
class Message:
    """One entry in the conversation. A `tool` message answers the call `tool_call_id`."""

    role: Literal["system", "user", "assistant", "tool"]
    text: str = ""
    tool_calls: tuple[ToolCall, ...] = ()
    tool_call_id: str | None = None
    ok: bool = True


@dataclass(frozen=True)
class ToolSpec:
    """A tool as the model sees it: a name, what it does, and a JSON Schema for its arguments."""

    name: str
    description: str
    parameters: dict


@dataclass(frozen=True)
class ModelResponse:
    """One reply from the model, with the token counts of the call that produced it."""

    stop: Literal["end", "tool_call", "max_tokens", "refusal"]
    text: str
    tool_calls: tuple[ToolCall, ...]
    tokens_in: int
    tokens_out: int
    cached_tokens: int = 0
