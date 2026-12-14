from pathlib import Path

from coursebuild.lesson import parse_lesson
from coursebuild.stage import compile_stage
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
    assert lesson.code_blocks == [] and lesson.check_items == [] and lesson.framework_keys == []
