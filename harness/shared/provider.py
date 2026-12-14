"""What the harness needs from a model provider."""

from typing import Protocol, Sequence

from shared.types import Message, ModelResponse, ToolSpec


class Provider(Protocol):
    context_window: int
    origin: str  # "hand-written", "recorded" or "live"

    def complete(self, messages: Sequence[Message], tools: Sequence[ToolSpec] = ()) -> ModelResponse: ...
