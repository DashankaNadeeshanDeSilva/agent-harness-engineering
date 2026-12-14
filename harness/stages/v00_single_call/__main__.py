"""Command line: uv run python -m stages.v00_single_call [--fixture PATH] [--trace PATH] "prompt"."""

import argparse
import sys
from pathlib import Path

from shared.scripted import ScriptedProvider, ScriptExhausted, ScriptMismatch
from shared.trace import TraceWriter
from stages.v00_single_call.call import single_call

HARNESS = Path(__file__).resolve().parents[2]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m stages.v00_single_call",
                                     description="Send one prompt to the scripted model and print its reply.")
    parser.add_argument("--fixture", type=Path, default=HARNESS / "fixtures" / "v00_single_call.json",
                        help="scripted replies to play (default: fixtures/v00_single_call.json)")
    parser.add_argument("--trace", type=Path, help="write the trace events to this JSONL file")
    parser.add_argument("prompt")
    args = parser.parse_args(argv)

    trace = TraceWriter(args.trace) if args.trace else None
    try:
        r = single_call(ScriptedProvider(args.fixture), args.prompt, trace=trace)
    except (ScriptExhausted, ScriptMismatch) as e:
        print(e, file=sys.stderr)
        return 2
    print(r.text)
    return 0


if __name__ == "__main__":
    sys.exit(main())
