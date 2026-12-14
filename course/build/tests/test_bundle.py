import subprocess
from pathlib import Path

import pytest

from coursebuild.bundle import bundle_js, lint_modules

ROOT = Path(__file__).resolve().parents[3]


def write(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)


def run_node(path: Path) -> subprocess.CompletedProcess:
    return subprocess.run(["node", str(path)], capture_output=True, text=True)


def test_bundle_runs_under_node(tmp_path):
    write(tmp_path / "a.js", "export function two() { return 2; }\n")
    write(tmp_path / "sub/b.js", "import { two } from '../a.js';\nconst hidden = 1;\nexport const four = two() * 2;\n")
    write(tmp_path / "main.js", "import { four } from './sub/b.js';\nconst hidden = 9;\nconsole.log(four + hidden);\n")
    write(tmp_path / "a.test.js", "throw new Error('tests must not be bundled');\n")
    out = tmp_path / "app.js"; out.write_text(bundle_js(tmp_path))
    assert subprocess.run(["node", str(out)], capture_output=True, text=True).stdout.strip() == "13"


def test_bundle_is_one_strict_classic_script_keyed_by_path(tmp_path):
    write(tmp_path / "core/dom.js", "export function h() { return 1; }\nexport class Box {}\n")
    write(tmp_path / "main.js", "import { h, Box } from './core/dom.js';\nconsole.log(h(), typeof Box);\n")
    code = bundle_js(tmp_path)
    assert code.startswith("(function () { 'use strict';")
    assert "__m['core/dom.js'] = (function () {" in code and "return { h, Box };" in code
    assert "import " not in code and "export " not in code
    assert code.index("__m['core/dom.js']") < code.index("__m['main.js']")
    out = tmp_path / "app.js"; out.write_text(code)
    assert run_node(out).stdout.strip() == "1 function"


def test_multi_line_imports_and_dependency_order(tmp_path):
    write(tmp_path / "c.js", "export const C = 'c';\n")
    write(tmp_path / "b.js", "import { C } from './c.js';\nexport const B = 'b' + C;\n")
    write(tmp_path / "main.js", "import {\n  B,\n  C,\n} from './b.js';\n")
    with pytest.raises(ValueError, match="'C'"):          # b.js does not export C
        bundle_js(tmp_path)
    write(tmp_path / "main.js", "import {\n  B,\n} from './b.js';\nimport { C } from './c.js';\nconsole.log(B + C);\n")
    code = bundle_js(tmp_path)
    assert [code.index(f"__m['{m}']") for m in ("c.js", "b.js", "main.js")] == sorted(
        code.index(f"__m['{m}']") for m in ("c.js", "b.js", "main.js"))
    out = tmp_path / "app.js"; out.write_text(code)
    assert run_node(out).stdout.strip() == "bcc"


def test_comment_then_export_on_one_line(tmp_path):                  # issue b
    write(tmp_path / "a.js", "/* helper */ export function two() { return 2; }\n")
    write(tmp_path / "main.js", "import { two } from './a.js';\nconsole.log(two());\n")
    out = tmp_path / "app.js"; out.write_text(bundle_js(tmp_path))
    assert run_node(out).stdout.strip() == "2"


def test_no_comment_reaches_the_bundle(tmp_path):
    write(tmp_path / "a.js", "/**\n * Doc block.\n */\nexport const A = 'kept // in a string'; // gone\n")
    write(tmp_path / "main.js", "import { A } from './a.js';\n/* gone too */ console.log(A);\n")
    code = bundle_js(tmp_path)
    assert "Doc block" not in code and "gone" not in code and "kept // in a string" in code
    out = tmp_path / "app.js"; out.write_text(code)
    assert run_node(out).stdout.strip() == "kept // in a string"


def test_minified_bundle_runs_and_is_smaller(tmp_path):
    write(tmp_path / "a.js", "export function two() {\n    // two\n    return 2;\n}\n")
    write(tmp_path / "main.js", "import { two } from './a.js';\n\n\nconsole.log(`t ${two()}`);\n")
    small = bundle_js(tmp_path, minify=True)
    assert len(small) < len(bundle_js(tmp_path)) and "\n\n" not in small and "    " not in small
    out = tmp_path / "app.js"; out.write_text(small)
    assert run_node(out).stdout.strip() == "t 2"


def test_only_reachable_modules_are_emitted(tmp_path):
    write(tmp_path / "main.js", "console.log('hi');\n")
    write(tmp_path / "unused.js", "export const x = 1;\n")
    assert "unused.js" not in bundle_js(tmp_path)


def test_bundle_is_deterministic(tmp_path):
    write(tmp_path / "a.js", "export const A = 1;\n")
    write(tmp_path / "b.js", "export const B = 2;\n")
    write(tmp_path / "main.js", "import { B } from './b.js';\nimport { A } from './a.js';\nconsole.log(A + B);\n")
    assert bundle_js(tmp_path) == bundle_js(tmp_path)


def test_missing_module_is_an_error(tmp_path):
    write(tmp_path / "main.js", "import { x } from './nope.js';\n")
    with pytest.raises(ValueError, match="nope.js"):
        bundle_js(tmp_path)


def test_cycle_is_an_error_naming_the_files(tmp_path):
    write(tmp_path / "a.js", "import { b } from './b.js';\nexport const a = 1;\n")
    write(tmp_path / "b.js", "import { a } from './a.js';\nexport const b = 2;\n")
    write(tmp_path / "main.js", "import { a } from './a.js';\n")
    with pytest.raises(ValueError, match="import cycle") as info:
        bundle_js(tmp_path)
    assert "a.js" in str(info.value) and "b.js" in str(info.value)


def test_bundle_refuses_a_module_that_breaks_the_rules(tmp_path):
    write(tmp_path / "main.js", "export default 1;\n")
    with pytest.raises(ValueError, match="default export"):
        bundle_js(tmp_path)


@pytest.mark.parametrize("source, message", [
    ("export default function f() {}\n", "default export"),
    ("import * as a from './a.js';\n", "import *"),
    ("import { map } from 'lodash';\n", "bare import 'lodash'"),
    ("const m = await import('./a.js');\n", "dynamic import"),
    ("const one = 1;\nexport { one };\n", "export { }"),
])
def test_lint_finds_one_problem(tmp_path, source, message):
    write(tmp_path / "a.js", "export const a = 1;\n")
    write(tmp_path / "m.js", source)
    problems = lint_modules(tmp_path)
    assert len(problems) == 1 and message in problems[0] and problems[0].startswith("m.js:")


def test_lint_sees_code_after_a_block_comment(tmp_path):
    write(tmp_path / "a.js", "/* x */ export default 1;\n")
    assert any("default export" in p for p in lint_modules(tmp_path))


def test_lint_keeps_line_numbers_after_a_block_comment(tmp_path):
    write(tmp_path / "a.js", "/* one\n   two */\nexport default 1;\n")
    problems = lint_modules(tmp_path)
    assert len(problems) == 1 and problems[0].startswith("a.js: line 3:")


def test_lint_reports_an_unterminated_template(tmp_path):
    write(tmp_path / "a.js", "export const a = 1;\nconst t = `open\n")
    problems = lint_modules(tmp_path)
    assert len(problems) == 1 and problems[0].startswith("a.js: line 2:") and "unterminated" in problems[0]


def test_lint_skips_test_files_and_passes_good_modules(tmp_path):
    write(tmp_path / "a.js", "// export default here is only a comment\nexport function f() {}\n")
    write(tmp_path / "b.js", "import {\n  f,\n} from './a.js';\nexport const g = f;\n")
    write(tmp_path / "a.test.js", "import assert from 'node:assert/strict';\nexport default 1;\n")
    assert lint_modules(tmp_path) == []


def test_lint_passes_the_course_runtime():
    assert lint_modules(ROOT / "course/src") == []
