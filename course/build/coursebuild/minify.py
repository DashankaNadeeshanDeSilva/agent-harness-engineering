"""Strip comments and whitespace from the course's JavaScript and CSS without a parser.

The JavaScript scanner splits source into spans of code, string, template, regex and comment. It tells a
regex from division by the previous significant code (see REGEX_AFTER_PUNCT and REGEX_AFTER_WORD), which is
enough for the course runtime's plain ES modules. Minifying keeps every newline that separates code, so
automatic semicolon insertion reads the result as it read the source.
"""

from __future__ import annotations

import re

REGEX_AFTER_PUNCT = set("(,=:[!&|?{};+-*%<>~^")
REGEX_AFTER_WORD = {"return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case",
                    "do", "else", "yield", "await"}
_START, _VALUE = "start", "value"           # previous significant code: start of input, or a value


class _Unclosed(Exception):
    """A template's `${` reached the end of the input; the template reports it."""


def _line(source: str, pos: int) -> int:
    return source.count("\n", 0, pos) + 1


def _unterminated(source: str, start: int, what: str) -> ValueError:
    return ValueError(f"line {_line(source, start)}: unterminated {what}")


def _is_word(ch: str) -> bool:
    return ch.isalnum() or ch in "_$"


def _string_end(source: str, start: int) -> int:
    quote, i, n = source[start], start + 1, len(source)
    while i < n:
        ch = source[i]
        if ch == "\\":
            i += 2
        elif ch == quote:
            return i + 1
        elif ch == "\n":
            break
        else:
            i += 1
    raise _unterminated(source, start, "string")


def _regex_end(source: str, start: int) -> int:
    i, n, in_class = start + 1, len(source), False
    while i < n:
        ch = source[i]
        if ch == "\\" and source[i + 1:i + 2] != "\n":
            i += 2
            continue
        if ch in "\\\n":
            break
        if in_class:
            in_class = ch != "]"
        elif ch == "[":
            in_class = True
        elif ch == "/":
            i += 1
            while i < n and _is_word(source[i]):       # flags
                i += 1
            return i
        i += 1
    raise _unterminated(source, start, "regex")


def _template_end(source: str, start: int) -> int:
    i, n = start + 1, len(source)
    while i < n:
        ch = source[i]
        if ch == "\\":
            i += 2
        elif ch == "`":
            return i + 1
        elif source.startswith("${", i):
            try:
                _, i = _scan(source, i + 2, nested=True)
            except _Unclosed:
                break
            i += 1                                     # the closing }
        else:
            i += 1
    raise _unterminated(source, start, "template literal")


def _scan(source: str, i: int, *, nested: bool) -> tuple[list[tuple[str, int, int]], int]:
    """Spans from `i`; with nested, stop at the `}` that closes a template's `${` and return its index."""
    spans: list[tuple[str, int, int]] = []
    n, depth, prev, code_start = len(source), 0, _START, i

    def push(kind: str, start: int, end: int) -> None:
        nonlocal code_start
        if code_start < start:
            spans.append(("code", code_start, start))
        spans.append((kind, start, end))
        code_start = end

    while i < n:
        ch = source[i]
        if ch in "'\"":
            end = _string_end(source, i)
            push("string", i, end)
            prev, i = _VALUE, end
        elif ch == "`":
            end = _template_end(source, i)
            push("template", i, end)
            prev, i = _VALUE, end
        elif source.startswith("//", i):
            end = source.find("\n", i)
            end = n if end < 0 else end
            push("comment", i, end)
            i = end
        elif source.startswith("/*", i):
            end = source.find("*/", i + 2)
            if end < 0:
                raise _unterminated(source, i, "comment")
            push("comment", i, end + 2)
            i = end + 2
        elif ch == "/" and (prev == _START or prev in REGEX_AFTER_PUNCT or prev in REGEX_AFTER_WORD):
            end = _regex_end(source, i)
            push("regex", i, end)
            prev, i = _VALUE, end
        elif ch.isspace():
            i += 1
        elif _is_word(ch):
            end = i + 1
            while end < n and _is_word(source[end]):
                end += 1
            word = source[i:end]
            prev, i = (word if word in REGEX_AFTER_WORD else _VALUE), end
        elif ch in "+-" and source.startswith(ch * 2, i):
            prev, i = _VALUE, i + 2                    # ++ and -- end an operand: a / after them divides
        else:
            if ch == "{":
                depth += 1
            elif ch == "}":
                if nested and depth == 0:
                    if code_start < i:
                        spans.append(("code", code_start, i))
                    return spans, i
                depth -= 1
            prev, i = ch, i + 1
    if nested:
        raise _Unclosed
    if code_start < n:
        spans.append(("code", code_start, n))
    return spans, n


def js_spans(source: str) -> list[tuple[str, int, int]]:
    """(kind, start, end) spans covering all of `source` in order; kind is code, string, template, regex or
    comment. Raises ValueError naming the line of an unterminated string, template, regex or comment."""
    return _scan(source, 0, nested=False)[0]


def blank_js_comments(source: str) -> str:
    """`source` with every comment character turned into a space; length and newlines are unchanged."""
    out = []
    for kind, start, end in js_spans(source):
        text = source[start:end]
        out.append(re.sub(r"[^\n]", " ", text) if kind == "comment" else text)
    return "".join(out)


def minify_js(source: str) -> str:
    """Comments removed; in code, lines stripped, runs of spaces collapsed and blank lines dropped. Newlines
    between code are kept (for automatic semicolon insertion); strings, templates and regexes are untouched."""
    parts: list[tuple[bool, str]] = []           # (is code, text), adjacent code merged
    for kind, start, end in js_spans(source):
        text = source[start:end]
        if kind == "comment":
            text = "\n" if "\n" in text else " "       # a comment still separates tokens and lines
            kind = "code"
        if kind == "code" and parts and parts[-1][0]:
            parts[-1] = (True, parts[-1][1] + text)
        else:
            parts.append((kind == "code", text))
    out = []
    for is_code, text in parts:
        if is_code:
            text = re.sub(r"[ \t\f\v\r]+", " ", text)
            text = re.sub(r"\s*\n\s*", "\n", text)
        out.append(text)
    return "".join(out).strip()


def _css_spans(source: str):
    """(is comment, text) pieces of CSS; strings are kept whole so a /* inside one is not a comment."""
    i, n, start = 0, len(source), 0
    while i < n:
        ch = source[i]
        if ch in "'\"":
            i += 1
            while i < n and source[i] not in (ch, "\n"):
                i += 2 if source[i] == "\\" else 1
            i += 1
        elif source.startswith("/*", i):
            if start < i:
                yield False, source[start:i]
            end = source.find("*/", i + 2)
            end = n if end < 0 else end + 2
            yield True, source[i:end]
            i = start = end
        else:
            i += 1
    if start < n:
        yield False, source[start:]


def minify_css(source: str) -> str:
    """`/* */` comments removed outside strings, lines stripped, blank lines dropped."""
    text = "".join(" " if comment else piece for comment, piece in _css_spans(source))
    return "\n".join(line.strip() for line in text.split("\n") if line.strip())
