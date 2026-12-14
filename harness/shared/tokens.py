"""Token estimates at four characters per token. They are estimates, not a tokenizer's counts."""

import json
import math
from dataclasses import asdict
from typing import Sequence

from shared.types import Message, ToolSpec


def estimate_tokens(text: str) -> int:
    return math.ceil(len(text) / 4)


def message_tokens(message: Message) -> int:
    """The message text, plus each tool call's name and its arguments as sorted JSON."""
    parts = [message.text]
    for call in message.tool_calls:
        parts += [call.name, json.dumps(call.args, sort_keys=True)]
    return estimate_tokens("".join(parts))


def tools_tokens(tools: Sequence[ToolSpec]) -> int:
    return sum(estimate_tokens(json.dumps(asdict(tool), sort_keys=True)) for tool in tools)
