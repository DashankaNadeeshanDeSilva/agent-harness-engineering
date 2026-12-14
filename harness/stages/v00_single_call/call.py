"""One model call: the smallest thing a harness does."""

from typing import Sequence

from shared.provider import Provider
from shared.tokens import message_tokens, tools_tokens
from shared.trace import TraceWriter, to_jsonable
from shared.types import Message, ModelResponse, ToolSpec

SYSTEM = (
    "You answer questions about a small code repository. "
    "Keep your answers short, and say so when you are not sure."
)


def single_call(
    provider: Provider,
    prompt: str,
    *,
    system: str = SYSTEM,
    tools: Sequence[ToolSpec] = (),
    trace: TraceWriter | None = None,
) -> ModelResponse:
    emit = trace.emit if trace is not None else (lambda type, **fields: None)
    # region: single-call
    system_message = Message("system", system)
    user_message = Message("user", prompt)
    emit("run.start", system_tokens=message_tokens(system_message), tools_tokens=tools_tokens(tools),
         capacity=provider.context_window, origin=provider.origin)
    emit("user.message", text=prompt, tokens=message_tokens(user_message))

    messages = [system_message, user_message]
    r = provider.complete(messages, tools)
    # The request is recorded after the call: the provider reports how many tokens it read with its reply.
    emit("model.request", tokens_in=r.tokens_in, cached_tokens=r.cached_tokens,
         messages=to_jsonable(messages), tools=to_jsonable(tools))
    emit("model.response", stop=r.stop, text=r.text, tool_calls=to_jsonable(r.tool_calls),
         tokens_out=r.tokens_out)
    emit("run.end", reason=r.stop, turns=1)
    return r
    # endregion
