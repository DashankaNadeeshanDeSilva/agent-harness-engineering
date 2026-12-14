import html
import json
import re
from pathlib import Path

from coursebuild.lesson import parse_lesson
from coursebuild.regions import extract_region
from coursebuild.site import build_site
from coursebuild.stage import compile_lesson_stage, compile_stage
from coursebuild.syllabus import load_syllabus
from coursebuild.volatile import load_frameworks

ROOT = Path(__file__).resolve().parents[3]
LESSON = ROOT / "course/lessons/m02/02-2-from-one-call-to-a-loop.md"

syllabus = load_syllabus(ROOT / "course/syllabus.yaml")
frameworks = load_frameworks(ROOT / "course/volatile/frameworks.yaml")


def test_lesson_02_2_stage_compiles():
    lesson = parse_lesson(LESSON, syllabus, frameworks)
    st = compile_stage(lesson.stage_block, root=ROOT, draft=lesson.draft)
    assert [s["id"] for s in st["steps"]] == ["ask", "send", "tool-call", "run-tool", "send-again", "second-tool", "send-third", "answer", "deliver"]
    assert [len(s["events"]) for s in st["steps"]] == [2, 1, 1, 2, 1, 3, 1, 1, 2]
    assert st["variants"][0]["id"] == "missing-file" and sum(len(s["events"]) for s in st["variants"][0]["steps"]) == 18


def test_lesson_02_2_front_matter_and_roles():
    lesson = parse_lesson(LESSON, syllabus, frameworks)
    assert (lesson.id, lesson.slug, lesson.tier, lesson.minutes) == ("02.2", "from-one-call-to-a-loop", "core", 11)
    assert (lesson.prerequisites, lesson.build) == (["01.3"], "v1")
    st = compile_stage(lesson.stage_block, root=ROOT, draft=lesson.draft)
    assert [s["role"] for s in st["steps"]] == ["problem", "technique", "technique", "technique", "insight",
                                                "technique", "trade-off", "solution", "insight"]
    assert st["origin"] == "hand-written"


def test_lesson_02_2_uses_the_board():
    lesson = parse_lesson(LESSON, syllabus, frameworks)
    st = compile_stage(lesson.stage_block, root=ROOT, draft=lesson.draft)
    assert st["renderers"] == ["board"] and st["origin"] == "hand-written"


def test_lesson_02_2_variant_has_a_run_tool_step_and_a_full_step_count():
    lesson = parse_lesson(LESSON, syllabus, frameworks)
    st = compile_stage(lesson.stage_block, root=ROOT, draft=False)     # the 6-to-10 rule holds without draft too
    variant = st["variants"][0]
    assert variant["label"] == "The file is missing"
    assert 6 <= len(variant["steps"]) <= 10 and "run-tool" in [s["id"] for s in variant["steps"]]


def test_lesson_02_2_is_complete():
    lesson = parse_lesson(LESSON, syllabus, frameworks)
    assert lesson.draft is False and len(lesson.framework_keys) >= 3 and len(lesson.sources) >= 3
    assert [c["kind"] for c in lesson.check_items] == ["predict", "choose", "choose"]
    assert {t["term"] for t in lesson.terms} >= {"agent loop", "turn", "tool call", "tool result", "observation", "stop condition", "turn limit"}
    assert "Draft" not in "".join(lesson.sections.values())


def test_lesson_02_2_check_items_replace_the_placeholders():
    lesson = parse_lesson(LESSON, syllabus, frameworks)
    predict, single, several = lesson.check_items
    assert predict["before"] == "run-tool"
    assert (predict["multiple"], single["multiple"], several["multiple"]) == (False, False, True)
    # New ids, so progress saved against Task 18's placeholder items cannot mark these done.
    assert not {c["id"] for c in lesson.check_items} & {"who-runs", "next-step"}
    assert [o["correct"] for o in several["options"]].count(True) == 3
    assert all(key.startswith("loop.") for key in lesson.framework_keys)


def test_lesson_02_2_declares_the_two_code_blocks():
    lesson = parse_lesson(LESSON, syllabus, frameworks)
    assert lesson.code_blocks == [
        {"id": "loop", "file": "harness/stages/v01_loop/agent.py", "region": "run-loop"},
        {"id": "tool", "file": "harness/stages/v01_loop/agent.py", "region": "execute-tool"},
    ]


def covered(ranges, lines, text):
    """Whether one of the ranges covers the one line of `lines` containing `text`."""
    [n] = [i for i, line in enumerate(lines, 1) if text in line]
    return any(start <= n <= end for start, end in ranges)


def test_lesson_02_2_every_step_points_at_the_code_its_events_run():
    lesson = parse_lesson(LESSON, syllabus, frameworks)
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
    lesson = parse_lesson(LESSON, syllabus, frameworks)
    stage, _ = compile_lesson_stage(lesson, root=ROOT)
    run_tool = next(s for s in stage["variants"][0]["steps"] if s["id"] == "run-tool")
    tool = extract_region(ROOT / "harness/stages/v01_loop/agent.py", "execute-tool")
    assert covered(run_tool["code"]["tool"], tool, 'return Message("tool", str(error)')


# Learner-facing words in the 02.2 bundle before the shorter rewrite (owner decision 6), measured
# on 2026-12-14 at commit 12e9b95 on strip-board.
BASELINE = 2823


def learner_words(bundle):
    """Words a learner reads: section HTML (tags stripped), every caption of every run, every check
    prompt, option text and why, every term definition and every framework text."""
    texts = list(bundle["sections"].values())
    runs = [bundle["stage"]["steps"]] + [v["steps"] for v in bundle["stage"]["variants"]]
    texts += [step["caption"] for steps in runs for step in steps]
    for check in bundle["checks"]:
        texts.append(check["prompt"])
        texts += [part for option in check["options"] for part in (option["text"], option["why"])]
    texts += [term["definition"] for term in bundle["terms"]]
    texts += [entry["text"] for entry in bundle["frameworks"]]
    return sum(len(html.unescape(re.sub(r"<[^>]+>", " ", text)).split()) for text in texts)


def test_lesson_02_2_is_shorter_and_complete(tmp_path):
    build_site(ROOT, tmp_path)                   # test-build runs before make build, so build here
    bundle = json.loads((tmp_path / "data/lessons/02-2.json").read_text())
    assert learner_words(bundle) < BASELINE
    assert bundle["draft"] is False and [c["kind"] for c in bundle["checks"]] == ["predict", "choose", "choose"]
    assert [s["id"] for s in bundle["stage"]["steps"]] == ["ask", "send", "tool-call", "run-tool", "send-again", "second-tool", "send-third", "answer", "deliver"]
    assert not re.search(r"\blanes?\b|\barrows?\b|metrics strip|what[- ]changed", json.dumps(bundle["sections"]), re.I)


def test_lesson_02_2_uses_every_term_in_its_prose(tmp_path):
    # The page marks a term's first use only inside one text node, outside code and links, as
    # terms.js does; a term split across a line break is never marked.
    build_site(ROOT, tmp_path)
    bundle = json.loads((tmp_path / "data/lessons/02-2.json").read_text())
    prose = " ".join(re.sub(r"<(code|pre|a|kbd|h\d)[^>]*>.*?</\1>", " ", html_text, flags=re.S)
                     for html_text in bundle["sections"].values())
    prose = html.unescape(re.sub(r"<[^>]+>", " ", prose))
    for term in bundle["terms"]:
        assert re.search(rf"(?<!\w){re.escape(term['term'])}s?(?!\w)", prose, re.I), term["term"]
