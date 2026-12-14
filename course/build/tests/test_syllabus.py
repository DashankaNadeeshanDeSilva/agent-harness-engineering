import re
from collections import Counter
from pathlib import Path

import pytest

from coursebuild.syllabus import build_index, load_syllabus

ROOT = Path(__file__).resolve().parents[3]

s = load_syllabus(ROOT / "course/syllabus.yaml")


def all_lessons():
    return [l for p in s.parts for m in p.modules for l in m.lessons]


def find(index, id):
    return next(l for p in index["parts"] for m in p["modules"] for l in m["lessons"] if l["id"] == id)


def test_counts():
    s = load_syllabus(ROOT / "course/syllabus.yaml")
    lessons = [l for p in s.parts for m in p.modules for l in m.lessons]
    assert len(lessons) == 130 and len({l.id for l in lessons}) == 130
    assert Counter(l.tier for l in lessons) == {"core": 64, "depth": 45, "specialist": 21}
    assert [len(m.lessons) for p in s.parts for m in p.modules] == [6,6,8,9,7,5,7,7,5,6,6,8,5,7,6,7,10,7,8]


def test_yaml_matches_the_syllabus_document():
    doc = re.findall(r"^\| (\d\d\.\d+) \| (.+?) \| (Core|Depth|Specialist) \|", (ROOT / "docs/syllabus.md").read_text(), re.M)
    assert [(l.id, l.title, l.tier.capitalize()) for l in all_lessons()] == doc


def test_index_marks_written_lessons():
    idx = build_index(s, {"02.2": {"slug": "from-one-call-to-a-loop", "summary": "x", "minutes": 10, "prerequisites": ["01.3"], "draft": False}})
    l = find(idx, "02.2")
    assert (l["available"], l["bundle"]) == (True, "data/lessons/02-2.json")
    assert find(idx, "01.3")["available"] is False and idx["counts"]["lessons"] == 130


def test_index_unwritten_lesson_has_null_fields():
    l = find(build_index(s, {}), "01.3")
    assert l == {"id": "01.3", "title": "Tool calls on the wire", "tier": "core", "available": False,
                 "slug": None, "summary": None, "minutes": None, "prerequisites": [], "draft": None, "bundle": None}


def test_index_counts_by_tier():
    assert build_index(s, {})["counts"] == {"lessons": 130, "core": 64, "depth": 45, "specialist": 21}


def test_lesson_lookup():
    l = s.lesson("02.2")
    assert (l.title, l.tier, l.stage, l.lab, l.build) == (
        "From one call to a loop", "core", ("sequence", "window"), "Step a run and fail a tool", "v1")
    with pytest.raises(KeyError):
        s.lesson("99.9")


def test_stage_drops_the_parenthesised_layout():
    assert s.lesson("01.4").stage == ("graph",)
    assert s.lesson("01.5").lab is None and s.lesson("01.5").build is None


def write_syllabus(tmp_path, lessons):
    rows = "\n".join(f'          - {{id: "{i}", title: "T {i}", tier: {t}, stage: [graph], lab: null, build: null}}'
                     for i, t in lessons)
    path = tmp_path / "syllabus.yaml"
    path.write_text(f"""title: Test
parts:
  - n: 1
    title: P
    modules:
      - id: "01"
        title: M
        lessons:
{rows}
""")
    return path


def test_rejects_a_duplicate_id(tmp_path):
    with pytest.raises(ValueError, match=r"01\.2"):
        load_syllabus(write_syllabus(tmp_path, [("01.1", "core"), ("01.2", "core"), ("01.2", "depth")]))


def test_rejects_a_wrong_module_prefix(tmp_path):
    with pytest.raises(ValueError, match=r"02\.1"):
        load_syllabus(write_syllabus(tmp_path, [("01.1", "core"), ("02.1", "core")]))


def test_rejects_a_bad_tier(tmp_path):
    with pytest.raises(ValueError, match=r"01\.2"):
        load_syllabus(write_syllabus(tmp_path, [("01.1", "core"), ("01.2", "Core")]))
