"""Lint the course runtime's ES modules and bundle them into one classic script.

The module rules keep the source easy to bundle without a JavaScript parser: imports are
`import { a, b } from './relative.js';` only (on one line or several), exports are `export function`,
`export const` or `export class` only. Files ending `.test.js` are skipped everywhere. Modules are read with
their comments blanked to spaces, so code after a comment on the same line is seen and no comment is bundled.
"""

from __future__ import annotations

import posixpath
import re
from dataclasses import dataclass, field
from pathlib import Path

from .minify import blank_js_comments, minify_js

TEST_SUFFIX = ".test.js"
IDENTIFIER = re.compile(r"[A-Za-z_$][\w$]*")
IMPORT_START = re.compile(r"import(?=[\s{*'\"])")
IMPORT = re.compile(r"import\s*\{(?P<names>[^}]*)\}\s*from\s*(?P<q>['\"])(?P<spec>[^'\"]+)(?P=q)\s*;")
EXPORT_START = re.compile(r"export(?=[\s{*])")
EXPORT = re.compile(r"export\s+(?:function|const|class)\s+(?P<name>[A-Za-z_$][\w$]*)")
DYNAMIC_IMPORT = re.compile(r"\bimport\s*\(")
IMPORT_FORM = "imports must be written import { a, b } from './file.js';"
EXPORT_FORM = "exports must be export function, export const or export class"


@dataclass
class Import:
    line: int                 # 1-based line of the statement's first line
    names: list[str]
    spec: str


@dataclass
class Module:
    path: str                 # relative to the source folder, with forward slashes
    lines: list[str]
    imports: list[Import] = field(default_factory=list)
    exports: list[str] = field(default_factory=list)
    problems: list[str] = field(default_factory=list)
    spans: dict[int, int] = field(default_factory=dict)   # import first line index -> last line index


def _parse_import(module: Module, first: int, text: str) -> None:
    def problem(message: str) -> None:
        module.problems.append(f"{module.path}: line {first + 1}: {message}")

    if re.match(r"import\s*\*", text):
        return problem("import * is not allowed; " + IMPORT_FORM)
    match = IMPORT.fullmatch(text)
    if not match:
        return problem(IMPORT_FORM)
    spec = match["spec"]
    if not spec.startswith(("./", "../")):
        return problem(f"bare import {spec!r} is not allowed; import a relative './file.js'")
    if not spec.endswith(".js"):
        return problem(f"import {spec!r} must name a .js file")
    names = [n.strip() for n in match["names"].split(",") if n.strip()]
    if not names or not all(IDENTIFIER.fullmatch(n) for n in names):
        return problem("import names must be plain identifiers, with no 'as'; " + IMPORT_FORM)
    module.imports.append(Import(line=first + 1, names=names, spec=spec))


def _parse(src: Path, path: Path) -> Module:
    rel = path.relative_to(src).as_posix()
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    try:
        text = blank_js_comments(text)
    except ValueError as exc:
        return Module(path=rel, lines=text.split("\n"), problems=[f"{rel}: {exc}"])
    module = Module(path=rel, lines=text.split("\n"))
    lines = module.lines
    i = 0
    while i < len(lines):
        stripped = lines[i].strip()
        if not stripped:
            i += 1
            continue
        if DYNAMIC_IMPORT.search(stripped):
            module.problems.append(f"{rel}: line {i + 1}: dynamic import() is not allowed")
        if IMPORT_START.match(stripped):
            last = i
            while not lines[last].rstrip().endswith(";") and last + 1 < len(lines):
                last += 1
            module.spans[i] = last
            _parse_import(module, i, " ".join(l.strip() for l in lines[i:last + 1]))
            i = last + 1
            continue
        if EXPORT_START.match(stripped):
            match = EXPORT.match(stripped)
            if re.match(r"export\s+default\b", stripped):
                module.problems.append(f"{rel}: line {i + 1}: default export is not allowed; {EXPORT_FORM}")
            elif re.match(r"export\s*\{", stripped):
                module.problems.append(f"{rel}: line {i + 1}: export {{ }} is not allowed; {EXPORT_FORM}")
            elif match:
                module.exports.append(match["name"])
            else:
                module.problems.append(f"{rel}: line {i + 1}: {EXPORT_FORM}")
        i += 1
    return module


def _sources(src: Path) -> list[Path]:
    return sorted(p for p in Path(src).rglob("*.js") if p.is_file() and not p.name.endswith(TEST_SUFFIX))


def lint_modules(src: Path) -> list[str]:
    """Every rule broken in `src/**/*.js` (test files skipped), as "path: line N: message"; empty when clean."""
    src = Path(src)
    return [problem for path in _sources(src) for problem in _parse(src, path).problems]


def _resolve(src: Path, module: Module, imp: Import) -> str:
    target = posixpath.normpath(posixpath.join(posixpath.dirname(module.path), imp.spec))
    where = f"{module.path}: line {imp.line}"
    if target.startswith("../"):
        raise ValueError(f"{where}: {imp.spec!r} is outside the source folder")
    if not (src / target).is_file():
        raise ValueError(f"{where}: {imp.spec!r} not found ({target})")
    if target.endswith(TEST_SUFFIX):
        raise ValueError(f"{where}: {imp.spec!r} is a test file and is never bundled")
    return target


def _js_string(text: str) -> str:
    return "'" + text.replace("\\", "\\\\").replace("'", "\\'") + "'"


def _emit(module: Module, targets: dict[int, str]) -> str:
    out = []
    i = 0
    while i < len(module.lines):
        if i in module.spans:
            imp = next(m for m in module.imports if m.line == i + 1)
            out.append(f"const {{ {', '.join(imp.names)} }} = __m[{_js_string(targets[i])}];")
            i = module.spans[i] + 1
            continue
        out.append(re.sub(r"^(\s*)export\s+(?=function|const|class)", r"\1", module.lines[i], count=1))
        i += 1
    body = "\n".join(out).rstrip("\n")
    exports = f"{{ {', '.join(module.exports)} }}" if module.exports else "{}"
    return f"__m[{_js_string(module.path)}] = (function () {{\n{body}\nreturn {exports};\n}})();\n"


def bundle_js(src: Path, entry: str = "main.js", *, minify: bool = False) -> str:
    """The modules reachable from `entry`, each after what it imports, as one strict classic script; with
    minify, whitespace is stripped as `minify_js` does.

    Raises ValueError for a missing module, a name a module does not export, an import cycle, or a
    reachable module that breaks the module rules.
    """
    src = Path(src)
    modules: dict[str, Module] = {}
    targets: dict[str, dict[int, str]] = {}
    order: list[str] = []
    state: dict[str, str] = {}             # path -> "visiting" | "done"
    stack: list[str] = []

    def visit(path: str) -> None:
        if state.get(path) == "done":
            return
        if state.get(path) == "visiting":
            cycle = stack[stack.index(path):] + [path]
            raise ValueError(f"{path}: import cycle: {' -> '.join(cycle)}")
        state[path] = "visiting"
        stack.append(path)
        module = modules[path] = _parse(src, src / path)
        if module.problems:
            raise ValueError("\n".join(module.problems))
        targets[path] = {}
        for imp in module.imports:
            target = _resolve(src, module, imp)
            targets[path][imp.line - 1] = target
            visit(target)
            missing = [n for n in imp.names if n not in modules[target].exports]
            if missing:
                raise ValueError(f"{path}: line {imp.line}: {', '.join(repr(n) for n in missing)} "
                                 f"not exported by {target}")
        stack.pop()
        state[path] = "done"
        order.append(path)

    if not (src / entry).is_file():
        raise ValueError(f"{entry}: entry module not found in {src}")
    visit(entry)
    script = ("(function () { 'use strict'; const __m = {};\n"
              + "".join(_emit(modules[p], targets[p]) for p in order)
              + "})();\n")
    return minify_js(script) + "\n" if minify else script
