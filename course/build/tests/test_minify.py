import shutil
import subprocess
from pathlib import Path

import pytest

from coursebuild.budgets import SHELL_BUDGET, SHELL_FILES
from coursebuild.bundle import bundle_js
from coursebuild.minify import blank_js_comments, js_spans, minify_css, minify_js
from coursebuild.site import build_site

ROOT = Path(__file__).resolve().parents[3]


def node_eval(tmp_path: Path, source: str) -> str:
    path = tmp_path / "eval.js"
    path.write_text(source)
    result = subprocess.run(["node", str(path)], capture_output=True, text=True)
    assert result.returncode == 0, result.stderr
    return result.stdout


TRICKY = r'''
const url = 'https://example.com/a//b'; // trailing comment
const s = "/* not a comment */", q = 'it\'s // fine';
const t = `line one
    indented // kept
${'}'} ${`nested ${1 + 1}`}`;
const re = /\/\/[^/]*\/(x|y)/g, cls = /[/*]+/, two = [/a/, /b/].length;
const d = (10 / 2) / 5;
let i = 4; const f = i++ / 2;
/* block
   comment */
console.log(JSON.stringify([url, s, q, t, re.source, cls.source, two, d, f]));
'''


def kinds(source: str) -> list[tuple[str, str]]:
    return [(kind, source[start:end]) for kind, start, end in js_spans(source)]


def test_spans_cover_the_source_in_order():
    spans = js_spans(TRICKY)
    assert spans[0][1] == 0 and spans[-1][2] == len(TRICKY)
    assert all(a[2] == b[1] for a, b in zip(spans, spans[1:]))
    assert {kind for kind, _, _ in spans} == {"code", "string", "template", "regex", "comment"}


def test_spans_tell_regex_from_division():
    assert ("regex", "/b/g") in kinds("x = a / 2; y = /b/g;")
    assert [k for k, _ in kinds("i++ / 2 / 3")] == ["code"]
    assert [k for k, _ in kinds("x-- / 2")] == ["code"]
    assert ("regex", "/x/") in kinds("return /x/.test(s)")
    assert ("regex", "/[/]/") in kinds("a = b ? /[/]/ : c")
    assert [k for k, _ in kinds("f(a) / g[1] / h")] == ["code"]


def test_a_template_is_one_span_with_its_nested_parts():
    source = "a = `x ${ {b: '}'}.b + `y ${`z`}` } w`; c = 1;"
    assert ("template", "`x ${ {b: '}'}.b + `y ${`z`}` } w`") in kinds(source)


def test_blank_js_comments_keeps_length_and_newlines():
    source = "a(); /* one\n two */ b(); // three\nc('/* no */');\n"
    blank = blank_js_comments(source)
    assert len(blank) == len(source) and blank.count("\n") == source.count("\n")
    assert "one" not in blank and "three" not in blank and "c('/* no */');" in blank
    assert blank.index("b();") == source.index("b();")


def test_minify_keeps_strings_templates_regexes_and_urls(tmp_path):
    assert node_eval(tmp_path, minify_js(TRICKY)) == node_eval(tmp_path, TRICKY)
    small = minify_js(TRICKY)
    assert "trailing comment" not in small and "block" not in small and "\n    indented // kept" in small


def test_minify_drops_blank_lines_and_indentation_but_keeps_newlines():
    assert minify_js("function f() {\n\n    return   1;   \n}\n\n\nf()\n") == "function f() {\nreturn 1;\n}\nf()"


def test_a_comment_between_tokens_still_separates_them(tmp_path):
    source = "const a = 1, b = 2;\nconsole.log(typeof/* x */a, a/* y */+b);\n"
    assert node_eval(tmp_path, minify_js(source)) == node_eval(tmp_path, source)


def test_a_block_comment_with_a_newline_keeps_asi(tmp_path):
    source = "function f() { return /*\n*/ 1; }\nconsole.log(f());\n"
    assert node_eval(tmp_path, minify_js(source)) == node_eval(tmp_path, source)


def test_unterminated_template_is_an_error():
    with pytest.raises(ValueError, match="line 2"):
        minify_js("const a = 1;\nconst t = `open\n")


@pytest.mark.parametrize("source, line", [
    ("a = 'open\n", 1),
    ("a = 1;\n\nb = \"open", 3),
    ("a = 1;\n/* open\n", 2),
    ("a = 1;\nb = /open\n", 2),
    ("a = 1;\nb = /x\\\n/;\n", 2),                          # a regex cannot escape a newline
    ("a = `x ${ 'open }`\n", 1),
])
def test_unterminated_string_comment_or_regex_is_an_error(source, line):
    with pytest.raises(ValueError, match=f"line {line}"):
        js_spans(source)


def test_minify_css_keeps_strings_and_urls():
    css = "/* c */\n.a::before {\n  content: '/* x */';\n}\n.b { background: url(https://x.test/a.png); }\n"
    assert minify_css(css) == ".a::before {\ncontent: '/* x */';\n}\n.b { background: url(https://x.test/a.png); }"


def test_minified_sources_pass_the_js_suite(tmp_path):
    build_site(ROOT, ROOT / "course/dist")                       # the JS tests read course/dist, as make build does
    mirror = tmp_path / "repo"
    shutil.copytree(ROOT / "course/src", mirror / "course/src")
    for name in ("course/dist", "course/package.json", "schema", "harness"):
        (mirror / name).parent.mkdir(parents=True, exist_ok=True)
        (mirror / name).symlink_to(ROOT / name)
    for path in (mirror / "course/src").rglob("*.js"):
        if not path.name.endswith(".test.js"):
            path.write_text(minify_js(path.read_text()))
    tests = sorted(str(p) for p in (mirror / "course/src").rglob("*.test.js"))
    assert subprocess.run(["node", "--test", *tests], cwd=mirror, capture_output=True).returncode == 0


def test_built_shell_is_minified_and_under_budget(tmp_path):
    report = build_site(ROOT, tmp_path)
    assert sum(report["files"][f] for f in SHELL_FILES) < SHELL_BUDGET
    assert report["files"]["app.js"] < 0.9 * len(bundle_js(ROOT / "course/src").encode())
    assert subprocess.run(["node", "--check", str(tmp_path / "app.js")]).returncode == 0
