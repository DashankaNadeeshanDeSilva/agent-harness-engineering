import re
from pathlib import Path

import pytest

from coursebuild.regions import (
    RegionError,
    build_code_block,
    extract_region,
    highlight_lines,
    resolve_lines,
    resolve_stage_code,
)

ROOT = Path(__file__).resolve().parents[3]
AGENT = ROOT / "harness/stages/v01_loop/agent.py"


def write(tmp_path, text, name="a.py"):
    f = tmp_path / name
    f.write_text(text)
    return f


def rejects(fn, *args, message, **kwargs):
    with pytest.raises(RegionError) as info:
        fn(*args, **kwargs)
    assert message in str(info.value)
    return str(info.value)


# extract_region


def test_extract_dedents_and_drops_markers(tmp_path):
    f = tmp_path / "a.py"; f.write_text("def f():\n    # region: body\n    x = 1\n    return x\n    # endregion\n")
    assert extract_region(f, "body") == ["x = 1", "return x"]


def test_extract_keeps_inner_indentation_and_blank_lines(tmp_path):
    f = write(tmp_path, "# region: body\nif x:\n    y = 1\n\nz = 2\n# endregion\n")
    assert extract_region(f, "body") == ["if x:", "    y = 1", "", "z = 2"]


def test_real_regions_exist():
    assert any("provider.complete(" in l for l in extract_region(ROOT / "harness/stages/v01_loop/agent.py", "run-loop"))
    assert extract_region(ROOT / "harness/stages/v01_loop/agent.py", "execute-tool")


def test_region_not_found(tmp_path):
    f = write(tmp_path, "# region: body\nx = 1\n# endregion\n")
    rejects(extract_region, f, "x", message="region 'x' not found in")


def test_region_appears_twice(tmp_path):
    f = write(tmp_path, "# region: body\nx = 1\n# endregion\n# region: body\ny = 2\n# endregion\n")
    rejects(extract_region, f, "body", message="region 'body' appears 2 times")


def test_region_never_closed(tmp_path):
    f = write(tmp_path, "# region: body\nx = 1\n")
    rejects(extract_region, f, "body", message="region 'body' is never closed")


def test_region_holding_another_marker(tmp_path):
    f = write(tmp_path, "# region: body\nx = 1\n# region: inner\ny = 2\n# endregion\n# endregion\n")
    rejects(extract_region, f, "body", message="region 'body' in")
    rejects(extract_region, f, "body", message="contains another region marker")


def test_region_that_is_empty(tmp_path):
    f = write(tmp_path, "# region: body\n\n# endregion\n")
    rejects(extract_region, f, "body", message="is empty")


def test_build_code_block_needs_a_known_language(tmp_path):
    (tmp_path / "harness").mkdir()
    write(tmp_path / "harness", "# region: r\nx\n# endregion\n", name="a.rb")
    rejects(build_code_block, {"id": "x", "file": "harness/a.rb", "region": "r"}, root=tmp_path,
            message="no language for '.rb' files")


def test_region_name_is_matched_whole(tmp_path):
    f = write(tmp_path, "# region: body-two\nx = 1\n# endregion\n")
    rejects(extract_region, f, "body", message="region 'body' not found in")


# resolve_lines


def test_resolve():
    lines = ["a = 1", "while True:", "    r = call()", "    break"]
    assert resolve_lines(lines, {"match": "call()"}) == [[3, 3]]
    assert resolve_lines(lines, {"from": "while", "to": "break"}) == [[2, 4]]
    assert resolve_lines(lines, [{"match": "a = 1"}, {"match": "break"}]) == [[1, 1], [4, 4]]


def test_resolve_match_on_two_lines():
    rejects(resolve_lines, ["x = call()", "y = call()"], {"match": "call()"}, message="'call()' matches 2 lines")


def test_resolve_match_on_no_line():
    rejects(resolve_lines, ["x = 1"], {"match": "nope"}, message="'nope' matches no line")


def test_resolve_to_before_from():
    rejects(resolve_lines, ["a", "b", "c"], {"from": "c", "to": "a"}, message="'to' comes before 'from'")


def test_resolve_from_must_match_exactly_one_line():
    rejects(resolve_lines, ["x = 1", "y = 2"], {"from": "nope", "to": "y"}, message="'nope' matches no line")


def test_resolve_rejects_a_ref_of_another_shape():
    rejects(resolve_lines, ["x = 1"], {"line": 1}, message="a code ref is")
    rejects(resolve_lines, ["x = 1"], [], message="a code ref is")


# highlight_lines


def test_highlight_uses_classes_not_styles():
    out = highlight_lines(["x = 1"], "python")
    assert len(out) == 1 and "<span class=" in out[0] and "style=" not in out[0]


def test_highlight_keeps_one_balanced_line_per_source_line():
    lines = ['s = """first', "second", 'third"""', "", "# a comment <b>", "y = s"]
    out = highlight_lines(lines, "python")
    assert len(out) == len(lines)
    for html in out:
        assert html.count("<span") == html.count("</span>"), html
    assert "&lt;b&gt;" in out[4] and "<b>" not in out[4]
    assert re.sub(r"<[^>]+>", "", out[1]) == "second"


# build_code_block


def test_build_code_block_from_a_real_region():
    built = build_code_block({"id": "tool", "file": "harness/stages/v01_loop/agent.py", "region": "execute-tool"},
                             root=ROOT)
    assert {k: built[k] for k in ("id", "file", "region", "language")} == {
        "id": "tool", "file": "harness/stages/v01_loop/agent.py", "region": "execute-tool", "language": "python"}
    assert len(built["lines"]) == len(extract_region(AGENT, "execute-tool"))


def test_build_code_block_only_reads_the_harness():
    rejects(build_code_block, {"id": "x", "file": "course/build/coursebuild/stage.py", "region": "r"}, root=ROOT,
            message="must be a file under harness/")
    rejects(build_code_block, {"id": "x", "file": "harness/../course/build/coursebuild/stage.py", "region": "r"},
            root=ROOT, message="must be a file under harness/")


def test_build_code_block_names_a_missing_file():
    rejects(build_code_block, {"id": "x", "file": "harness/nope.py", "region": "r"}, root=ROOT,
            message="file not found: harness/nope.py")


# resolve_stage_code


def stage_with(code, variant_code=None):
    step = {"id": "ask", "code": code}
    variants = [] if variant_code is None else [{"id": "v", "label": "V", "steps": [{"id": "ask", "code": variant_code}]}]
    return {"steps": [step], "variants": variants}


def test_resolve_stage_code_turns_refs_into_ranges():
    code = {"loop": ["a = 1", "while True:", "    break"]}
    stage = stage_with({"loop": {"from": "while", "to": "break"}}, variant_code={"loop": {"match": "a = 1"}})
    out = resolve_stage_code(stage, code)
    assert out["steps"][0]["code"] == {"loop": [[2, 3]]}
    assert out["variants"][0]["steps"][0]["code"] == {"loop": [[1, 1]]}
    assert stage["steps"][0]["code"] == {"loop": {"from": "while", "to": "break"}}     # the input is not changed


def test_unknown_code_block():
    rejects(resolve_stage_code, stage_with({"zzz": {"match": "x"}}), {"loop": ["x"]}, message="unknown code block 'zzz'")


def test_stage_code_errors_name_the_step_and_variant():
    message = rejects(resolve_stage_code, stage_with({}, variant_code={"loop": {"match": "nope"}}), {"loop": ["x"]},
                      message="'nope' matches no line")
    assert message.startswith("variant 'v': step 'ask': code block 'loop': ")
