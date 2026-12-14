"""The agent loop: call the model, run the tools it asks for, send the results back, repeat."""

from dataclasses import dataclass
from typing import Mapping

from shared.provider import Provider
from shared.tokens import message_tokens, tools_tokens
from shared.trace import TraceWriter
from shared.types import Message, ToolCall
from stages.v01_loop.tools import Tool, ToolError

SYSTEM = (
    "You are a coding agent working in a small Python repository. "
    "Use the read_file tool to look at the code before you answer. "
    "When you know the answer, reply in plain text without calling a tool."
)


@dataclass(frozen=True)
class RunResult:
    text: str  # the final answer; empty when the turn limit stopped the run
    stop: str  # "end", "max_turns", "max_tokens" or "refusal"
    turns: int  # model calls made
    messages: tuple[Message, ...]  # the whole conversation, system message first


def run_agent(
    provider: Provider,
    tools: Mapping[str, Tool],
    prompt: str,
    *,
    system: str = SYSTEM,
    max_turns: int = 10,
    trace: TraceWriter | None = None,
) -> RunResult:
    trace = trace if trace is not None else TraceWriter()

    # region: run-loop
    specs = [tool.spec for tool in tools.values()]
    messages = [Message("system", system)]
    trace.emit("run.start", system_tokens=message_tokens(messages[0]), tools_tokens=tools_tokens(specs),
               capacity=provider.context_window, origin=provider.origin)
    messages.append(Message("user", prompt))
    trace.emit("user.message", text=prompt, tokens=message_tokens(messages[-1]))

    turns, stop = 0, "max_turns"
    while turns < max_turns:
        turns += 1
        reply = provider.complete(messages, specs)
        # The request is recorded once the reply is back, because the reply reports its token counts.
        trace.emit("model.request", tokens_in=reply.tokens_in, cached_tokens=reply.cached_tokens,
                   messages=messages, tools=specs)
        trace.emit("model.response", stop=reply.stop, text=reply.text,
                   tool_calls=reply.tool_calls, tokens_out=reply.tokens_out)
        messages.append(Message("assistant", reply.text, tool_calls=reply.tool_calls))

        if reply.stop != "tool_call":
            stop = reply.stop  # the model answered, or could not go on
            break

        for call in reply.tool_calls:
            trace.emit("tool.call", id=call.id, name=call.name, args=call.args)
            result = execute_tool(tools, call)
            messages.append(result)
            trace.emit("tool.result", id=call.id, ok=result.ok, output=result.text,
                       tokens=message_tokens(result))

    text = reply.text if stop != "max_turns" else ""
    if stop == "end":
        trace.emit("assistant.deliver", text=text)
    trace.emit("run.end", reason=stop, turns=turns)
    # endregion
    return RunResult(text=text, stop=stop, turns=turns, messages=tuple(messages))


# region: execute-tool
def execute_tool(tools: Mapping[str, Tool], call: ToolCall) -> Message:
    """Run one tool call. A failure is not raised: it becomes a tool message the model can read."""
    tool = tools.get(call.name)
    if tool is None:
        return Message("tool", f"unknown tool: {call.name}", tool_call_id=call.id, ok=False)
    try:
        output = tool.fn(**call.args)
    except ToolError as error:
        return Message("tool", str(error), tool_call_id=call.id, ok=False)
    except Exception as error:  # a bug in the tool, or arguments it cannot take
        return Message("tool", f"{type(error).__name__}: {error}", tool_call_id=call.id, ok=False)
    return Message("tool", output, tool_call_id=call.id)
# endregion
