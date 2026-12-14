"""Command line: uv run python -m stages.v00_single_call [--fixture PATH] [--trace PATH] [--offer-read-file] "prompt"."""

import argparse
import json
import sys
from pathlib import Path

from shared.scripted import ScriptedProvider, ScriptExhausted, ScriptMismatch
from shared.trace import TraceWriter
from stages.v00_single_call.call import READ_FILE_SPEC, single_call

HARNESS = Path(__file__).resolve().parents[2]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m stages.v00_single_call",
                                     description="Send one prompt to the scripted model and print its reply.")
    parser.add_argument("--fixture", type=Path, default=HARNESS / "fixtures" / "v00_single_call.json",
                        help="scripted replies to play (default: fixtures/v00_single_call.json)")
    parser.add_argument("--trace", type=Path, help="write the trace events to this JSONL file")
    parser.add_argument("--offer-read-file", action="store_true",
                        help="offer the model the read_file tool; v0 does not run it, so a call to it ends the run")
    parser.add_argument("prompt")
    args = parser.parse_args(argv)

    trace = TraceWriter(args.trace) if args.trace else None
    try:
        tools = (READ_FILE_SPEC,) if args.offer_read_file else ()
        r = single_call(ScriptedProvider(args.fixture), args.prompt, tools=tools, trace=trace)
    except (ScriptExhausted, ScriptMismatch) as e:
        print(e, file=sys.stderr)
        return 2
    if r.stop != "tool_call":
        print(r.text)
        return 0
    if r.text:
        print(r.text)
    for call in r.tool_calls:
        print(f"Unanswered tool call: {call.name} {json.dumps(call.args)}")
    print("stopped: tool_call")
    return 0


if __name__ == "__main__":
    sys.exit(main())
