"""Run stage v1 from the command line, from harness/:

    uv run python -m stages.v01_loop [--fixture PATH] [--trace PATH] [--max-turns N] "prompt"

It prints the answer, then one line such as "3 model calls, 2 tool calls, stopped: end".
Replies come from a fixture file; nothing calls a model provider.
"""

import argparse
import sys
from pathlib import Path

from shared.scripted import ScriptedProvider, ScriptExhausted, ScriptMismatch
from shared.trace import TraceWriter
from stages.v01_loop.agent import run_agent
from stages.v01_loop.tools import read_file_tool

HARNESS = Path(__file__).resolve().parents[2]
WORKSPACE = HARNESS / "workspace_sample"
DEFAULT_FIXTURE = HARNESS / "fixtures" / "v01_slugify.json"


def plural(n: int, word: str) -> str:
    return f"{n} {word}" if n == 1 else f"{n} {word}s"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m stages.v01_loop", description="Run the v1 agent loop.")
    parser.add_argument("--fixture", type=Path, default=DEFAULT_FIXTURE, help="scripted replies to play")
    parser.add_argument("--trace", type=Path, help="write the run's events to this JSONL file")
    parser.add_argument("--max-turns", type=int, default=10, help="most model calls in one run")
    parser.add_argument("prompt")
    args = parser.parse_args(argv)

    tools = {"read_file": read_file_tool(WORKSPACE)}
    try:
        result = run_agent(ScriptedProvider(args.fixture), tools, args.prompt,
                           max_turns=args.max_turns, trace=TraceWriter(args.trace))
    except (ScriptExhausted, ScriptMismatch) as error:
        print(error, file=sys.stderr)
        return 2

    tool_calls = sum(1 for m in result.messages if m.role == "tool")
    if result.text:
        print(result.text)
    print(f"{plural(result.turns, 'model call')}, {plural(tool_calls, 'tool call')}, stopped: {result.stop}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
