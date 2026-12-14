"""python -m coursebuild build --root PATH [--out PATH] [--strict]"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from .budgets import size_table
from .site import BuildError, build_site


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m coursebuild")
    commands = parser.add_subparsers(dest="command", required=True)
    build = commands.add_parser("build", help="build the course site")
    build.add_argument("--root", type=Path, required=True, help="the repository root")
    build.add_argument("--out", type=Path, help="the output folder (default: ROOT/course/dist)")
    build.add_argument("--strict", action="store_true", help="also fail on any lesson with draft: true")
    args = parser.parse_args(argv)

    out = args.out if args.out is not None else args.root / "course/dist"
    try:
        report = build_site(args.root, out, strict=args.strict)
    except BuildError as exc:
        print(str(exc), file=sys.stderr)
        return 1
    print(size_table(report["files"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
