from pathlib import Path

from coursebuild.lesson import parse_lesson
from coursebuild.regions import extract_region
from coursebuild.stage import compile_lesson_stage, compile_stage
from coursebuild.syllabus import load_syllabus

ROOT = Path(__file__).resolve().parents[3]
LESSON = ROOT / "course/lessons/m02/02-2-from-one-call-to-a-loop.md"

syllabus = load_syllabus(ROOT / "course/syllabus.yaml")


def test_lesson_02_2_draft_compiles():
    lesson = parse_lesson(LESSON, syllabus, {})
    st = compile_stage(lesson.stage_block, root=ROOT, draft=lesson.draft)
    assert [s["id"] for s in st["steps"]] == ["ask", "send", "tool-call", "run-tool", "send-again", "second-tool", "send-third", "answer", "deliver"]
    assert [len(s["events"]) for s in st["steps"]] == [2, 1, 1, 2, 1, 3, 1, 1, 2]
    assert st["variants"][0]["id"] == "missing-file" and sum(len(s["events"]) for s in st["variants"][0]["steps"]) == 18


def test_lesson_02_2_draft_front_matter_and_roles():
    lesson = parse_lesson(LESSON, syllabus, {})
    assert (lesson.id, lesson.slug, lesson.tier, lesson.minutes) == ("02.2", "from-one-call-to-a-loop", "core", 10)
    assert (lesson.prerequisites, lesson.build, lesson.draft) == (["01.3"], "v1", True)
    st = compile_stage(lesson.stage_block, root=ROOT, draft=lesson.draft)
    assert [s["role"] for s in st["steps"]] == ["problem", "technique", "technique", "technique", "insight",
                                                "technique", "trade-off", "solution", "insight"]
    assert st["renderers"] == ["sequence", "window"] and st["origin"] == "hand-written"


def test_lesson_02_2_variant_has_a_run_tool_step_and_a_full_step_count():
    lesson = parse_lesson(LESSON, syllabus, {})
    st = compile_stage(lesson.stage_block, root=ROOT, draft=False)     # the 6-to-10 rule holds without draft too
    variant = st["variants"][0]
    assert variant["label"] == "The file is missing"
    assert 6 <= len(variant["steps"]) <= 10 and "run-tool" in [s["id"] for s in variant["steps"]]


def test_lesson_02_2_other_sections_are_draft_placeholders():
    lesson = parse_lesson(LESSON, syllabus, {})
    for key in ("problem", "hood", "try", "production", "frameworks", "check", "build"):
        assert lesson.sections[key] == "<p>Draft. Written in Task 19.</p>\n", key
    # Two placeholder check items for Task 18's browser check; Task 19 replaces them.
    assert [(c["id"], c["kind"], c.get("before")) for c in lesson.check_items] == [
        ("who-runs", "choose", None), ("next-step", "predict", "run-tool")]
    assert lesson.framework_keys == []


def test_lesson_02_2_declares_the_two_code_blocks():
    lesson = parse_lesson(LESSON, syllabus, {})
    assert lesson.code_blocks == [
        {"id": "loop", "file": "harness/stages/v01_loop/agent.py", "region": "run-loop"},
        {"id": "tool", "file": "harness/stages/v01_loop/agent.py", "region": "execute-tool"},
    ]


def covered(ranges, lines, text):
    """Whether one of the ranges covers the one line of `lines` containing `text`."""
    [n] = [i for i, line in enumerate(lines, 1) if text in line]
    return any(start <= n <= end for start, end in ranges)


def test_lesson_02_2_every_step_points_at_the_code_its_events_run():
    lesson = parse_lesson(LESSON, syllabus, {})
    stage, blocks = compile_lesson_stage(lesson, root=ROOT)
    assert [b["id"] for b in blocks] == ["loop", "tool"]
    loop = extract_region(ROOT / "harness/stages/v01_loop/agent.py", "run-loop")
    tool = extract_region(ROOT / "harness/stages/v01_loop/agent.py", "execute-tool")
    assert [len(b["lines"]) for b in blocks] == [len(loop), len(tool)]
    runs = [("main", stage["steps"])] + [(v["id"], v["steps"]) for v in stage["variants"]]
    assert [name for name, _ in runs] == ["main", "missing-file"]
    for name, steps in runs:
        for step in steps:
            where = f"{name}/{step['id']}"
            assert step["code"].get("loop"), where
            for event in step["events"]:
                assert covered(step["code"]["loop"], loop, f'trace.emit("{event["type"]}"'), (where, event["type"])
                if event["type"] == "tool.result":
                    assert covered(step["code"]["loop"], loop, "execute_tool(tools, call)"), where
                    success = 'return Message("tool", output'
                    failure = 'except ToolError'
                    assert covered(step["code"]["tool"], tool, success if event["ok"] else failure), where
                    assert not covered(step["code"]["tool"], tool, failure if event["ok"] else success), where
                if event["type"] == "model.response" and event["stop"] != "tool_call":
                    assert covered(step["code"]["loop"], loop, "break"), where
            if not any(e["type"] == "tool.result" for e in step["events"]):
                assert "tool" not in step["code"], where


def test_lesson_02_2_variant_run_tool_points_at_the_error_path():
    lesson = parse_lesson(LESSON, syllabus, {})
    stage, _ = compile_lesson_stage(lesson, root=ROOT)
    run_tool = next(s for s in stage["variants"][0]["steps"] if s["id"] == "run-tool")
    tool = extract_region(ROOT / "harness/stages/v01_loop/agent.py", "execute-tool")
    assert covered(run_tool["code"]["tool"], tool, 'return Message("tool", str(error)')
