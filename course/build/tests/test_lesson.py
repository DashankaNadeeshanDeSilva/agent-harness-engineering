from pathlib import Path

import pytest

from coursebuild.lesson import LessonError, parse_lesson
from coursebuild.syllabus import load_syllabus
from coursebuild.volatile import VolatileError, load_frameworks

ROOT = Path(__file__).resolve().parents[3]
FIXTURES = Path(__file__).parent / "fixtures"
LESSONS = FIXTURES / "lessons"

syllabus = load_syllabus(ROOT / "course/syllabus.yaml")
frameworks = load_frameworks(FIXTURES / "volatile/frameworks.yaml")

KEYS = ["problem", "watch", "hood", "try", "production", "frameworks", "check", "build"]


def parse(path):
    return parse_lesson(path, syllabus, frameworks)


def variant(tmp_path, *replacements, base="good.md"):
    """Copy a fixture lesson with each (old, new) replaced exactly once; return its path."""
    text = (LESSONS / base).read_text(encoding="utf-8")
    for old, new in replacements:
        assert text.count(old) == 1, f"{old!r} must occur once in {base}"
        text = text.replace(old, new)
    path = tmp_path / base
    path.write_text(text, encoding="utf-8")
    return path


def rejects(path, message):
    with pytest.raises(LessonError) as info:
        parse(path)
    assert message in str(info.value)
    assert str(info.value).startswith(f"{path}: ")
    return info.value


def section(name, body):
    return f"## {name}\n\n{body}\n\n"


# --- The valid fixtures -----------------------------------------------------------------------

def test_good_lesson_parses_with_eight_sections():
    lesson = parse(LESSONS / "good.md")
    assert list(lesson.sections) == KEYS
    assert (lesson.id, lesson.slug, lesson.tier, lesson.minutes, lesson.build, lesson.draft) == (
        "02.2", "from-one-call-to-a-loop", "core", 10, "v1", False)
    assert lesson.prerequisites == ["01.3"]
    assert lesson.sources == [{"title": "Example source", "org": "Example Org",
                               "date": "2026-11-30", "url": "https://example.com/source"}]
    assert lesson.terms == [{"term": "tool call", "definition": "A request from the model to run a tool."}]


def test_data_blocks_are_parsed_and_removed_from_the_html():
    lesson = parse(LESSONS / "good.md")
    assert lesson.stage_block["trace"] == "harness/traces/v01_slugify.jsonl"
    assert lesson.stage_block["steps"][0]["id"] == "ask"
    assert lesson.code_blocks == [{"id": "loop", "file": "harness/stages/v01_loop/agent.py", "region": "run-loop"}]
    assert [item["id"] for item in lesson.check_items] == ["q1", "q2"]
    assert lesson.check_items[1]["before"] == "run-tool"
    for html in lesson.sections.values():
        assert "language-stage" not in html and "language-code" not in html
        assert "language-frameworks" not in html and "language-check" not in html
    assert "<p>Step through the run.</p>" in lesson.sections["watch"]
    assert lesson.sections["check"] == ""


def test_other_fenced_blocks_stay_in_the_prose_as_code():
    html = parse(LESSONS / "good.md").sections["hood"]
    assert '<pre><code class="language-python">' in html and "this stays in the prose" in html


def test_framework_keys_are_sorted_by_entry_name():
    # names: loop.bravo "Beacon Kit", loop.delta "Delta Runner", loop.alpha "Zephyr Agents"
    assert parse(LESSONS / "good.md").framework_keys == ["loop.bravo", "loop.delta", "loop.alpha"]


def test_lesson_without_a_build_stage_has_seven_sections():
    lesson = parse(LESSONS / "no-build.md")
    assert list(lesson.sections) == KEYS[:-1] and lesson.build is None
    assert lesson.stage_block["renderers"] == ["graph"]


def test_draft_without_sources_checks_or_frameworks_parses():
    lesson = parse(LESSONS / "draft.md")
    assert lesson.draft is True
    assert (lesson.sources, lesson.check_items, lesson.framework_keys) == ([], [], [])
    assert list(lesson.sections) == KEYS and lesson.sections["watch"] == ""
    assert lesson.stage_block is None


# --- One test per rule in the plan's error table -----------------------------------------------

def test_title_must_match_the_syllabus(tmp_path):
    rejects(variant(tmp_path, ("title: From one call to a loop", "title: From one call to many")),
            "title does not match the syllabus")


def test_tier_must_match_the_syllabus(tmp_path):
    rejects(variant(tmp_path, ("tier: core", "tier: depth")), "tier does not match the syllabus")


def test_slug_must_match_the_pattern(tmp_path):
    rejects(variant(tmp_path, ("slug: from-one-call-to-a-loop", "slug: From_One")), "slug must match")


def test_slug_must_not_end_in_a_step_suffix(tmp_path):
    rejects(variant(tmp_path, ("slug: from-one-call-to-a-loop", "slug: loop-s2")),
            "slug must not end in -s<number>")


@pytest.mark.parametrize("slug", ["settings", "sidebar", "customize", "upgrade", "downloads"])
def test_slug_is_not_a_reserved_word(tmp_path, slug):
    rejects(variant(tmp_path, ("slug: from-one-call-to-a-loop", f"slug: {slug}")), "slug is reserved")


def test_slug_must_not_start_with_comment(tmp_path):
    rejects(variant(tmp_path, ("slug: from-one-call-to-a-loop", "slug: comment-loop")), "slug is reserved")


@pytest.mark.parametrize("minutes", [6, 13, 20])
def test_minutes_between_7_and_12(tmp_path, minutes):
    rejects(variant(tmp_path, ("minutes: 10", f"minutes: {minutes}")), "minutes must be between 7 and 12")


def test_summary_at_most_160_characters(tmp_path):
    long = "x" * 200
    rejects(variant(tmp_path, ("summary: One model call cannot use a tool's result. A loop can.", f"summary: {long}")),
            "summary must be at most 160 characters")


def test_summary_of_160_characters_is_allowed(tmp_path):
    exact = "x" * 160
    path = variant(tmp_path, ("summary: One model call cannot use a tool's result. A loop can.", f"summary: {exact}"))
    assert parse(path).summary == exact


def test_sections_in_order(tmp_path):
    try_it = section("Try it", "Predict, then press the switch.")
    production = section("In production", "Loops that never stop cost money.")
    rejects(variant(tmp_path, (try_it + production, production + try_it)), "sections out of order")


def test_missing_section(tmp_path):
    rejects(variant(tmp_path, ("## Check\n", "## Not a check\n")), "unknown section: Not a check")
    rejects(variant(tmp_path, ("## Check\n", "")), "missing section: Check")


def test_build_step_required_when_the_syllabus_has_a_build(tmp_path):
    rejects(variant(tmp_path, (section("Build step", "Build the loop in harness stage v1.").rstrip() + "\n", "")),
            "missing section: Build step")


def test_build_step_not_allowed_without_a_syllabus_build(tmp_path):
    path = tmp_path / "no-build.md"
    path.write_text((LESSONS / "no-build.md").read_text(encoding="utf-8") + "\n## Build step\n\nNothing.\n",
                    encoding="utf-8")
    rejects(path, "Build step is not allowed")


def test_build_must_match_the_syllabus(tmp_path):
    rejects(variant(tmp_path, ("build: v1", "build: v2")), "build does not match the syllabus")


def test_at_least_one_source(tmp_path):
    rejects(variant(tmp_path, (
        '  - {title: Example source, org: Example Org, date: 2026-11-30, url: "https://example.com/source"}\n', ""),
        ("sources:\n", "sources: []\n")), "at least one source")


def test_source_url_must_be_https(tmp_path):
    rejects(variant(tmp_path, ('"https://example.com/source"', '"http://example.com/source"')),
            "source url must be https")


def test_frameworks_from_at_least_three_vendors(tmp_path):
    rejects(variant(tmp_path, ("keys: [loop.delta, loop.alpha, loop.bravo]",
                               "keys: [loop.bravo, loop.bravo-two, loop.alpha]")), "at least three vendors")


def test_unknown_framework_key(tmp_path):
    rejects(variant(tmp_path, ("keys: [loop.delta, loop.alpha, loop.bravo]",
                               "keys: [loop.delta, loop.alpha, loop.nope]")), "unknown framework key")


def test_choose_item_needs_a_correct_option(tmp_path):
    rejects(variant(tmp_path, ("{text: A reply with no tool call, correct: true,",
                               "{text: A reply with no tool call, correct: false,")), "needs a correct option")


def test_raw_html_in_prose_is_escaped(tmp_path):
    lesson = parse(variant(tmp_path, ("A single call stops after one reply.",
                                      "A single call stops. <script>alert(1)</script>")))
    assert "&lt;script&gt;" in lesson.sections["problem"]
    assert all("<script" not in html for html in lesson.sections.values())


# --- Rules the plan's Step 3 and this task's notes add ------------------------------------------

def test_empty_section_body(tmp_path):
    rejects(variant(tmp_path, ("Loops that never stop cost money.\n", "")), "section is empty: In production")


def test_draft_still_applies_every_other_rule(tmp_path):
    rejects(variant(tmp_path, ("minutes: 10", "minutes: 20"), base="draft.md"), "minutes must be between 7 and 12")
    rejects(variant(tmp_path, ("## Check\n", ""), base="draft.md"), "missing section: Check")


def test_draft_still_rejects_an_unknown_framework_key(tmp_path):
    rejects(variant(tmp_path, ("## In the frameworks\n", "## In the frameworks\n\n```frameworks\nkeys: [loop.nope]\n```\n"),
                    base="draft.md"), "unknown framework key")


def test_id_must_be_in_the_syllabus(tmp_path):
    rejects(variant(tmp_path, ('id: "02.2"', 'id: "99.9"')), "id 99.9 is not in the syllabus")


def test_front_matter_is_required(tmp_path):
    path = tmp_path / "bare.md"
    path.write_text("## The problem\n\nNo front matter.\n", encoding="utf-8")
    rejects(path, "front matter")


def test_front_matter_is_checked_against_the_schema(tmp_path):
    rejects(variant(tmp_path, ("prerequisites: [\"01.3\"]\n", "")), "front matter")
    rejects(variant(tmp_path, ("minutes: 10", "minutes: ten")), "front matter")
    rejects(variant(tmp_path, ("build: v1", "build: v1\ncolour: blue")), "front matter")


def test_text_before_the_first_section(tmp_path):
    rejects(variant(tmp_path, ("---\n\n## The problem", "---\n\nStray words.\n\n## The problem")),
            "text before the first section")


def test_duplicate_section(tmp_path):
    rejects(variant(tmp_path, ("## Try it\n", "## Try it\n\nOnce.\n\n## Try it\n")), "duplicate section: Try it")


@pytest.mark.parametrize("old, new, message", [
    ("## Try it\n", "## Try it\n\n```check\n[]\n```\n", "a check block belongs in Check"),
    ("## The problem\n", "## The problem\n\n```stage\nsteps: []\n```\n", "a stage block belongs in Watch it run"),
    ("## Try it\n", "## Try it\n\n```code\n{id: a, file: b, region: c}\n```\n", "a code block belongs in Under the hood"),
    ("## Check\n", "## Check\n\n```frameworks\nkeys: []\n```\n", "a frameworks block belongs in In the frameworks"),
])
def test_data_block_in_the_wrong_section(tmp_path, old, new, message):
    rejects(variant(tmp_path, (old, new)), message)


def test_only_one_stage_block(tmp_path):
    rejects(variant(tmp_path, ("Step through the run.\n", "Step through the run.\n\n```stage\nsteps: []\n```\n")),
            "only one stage block")


def test_data_block_must_be_valid_yaml(tmp_path):
    rejects(variant(tmp_path, ("keys: [loop.delta, loop.alpha, loop.bravo]", "keys: [loop.delta")),
            "frameworks block is not valid YAML")


def test_code_block_needs_id_file_and_region(tmp_path):
    rejects(variant(tmp_path, ("{id: loop, file: harness/stages/v01_loop/agent.py, region: run-loop}",
                               "{id: loop, file: harness/stages/v01_loop/agent.py}")), "code block")


def test_check_item_options_need_a_why(tmp_path):
    rejects(variant(tmp_path, (", why: A tool result goes back to the model.}", "}")), "check item 'q1'")


def test_predict_item_needs_before(tmp_path):
    rejects(variant(tmp_path, ("  before: run-tool\n", "")), "check item 'q2'")


def test_single_answer_item_has_one_correct_option(tmp_path):
    rejects(variant(tmp_path, ("{text: A tool result, correct: false,", "{text: A tool result, correct: true,")),
            "has 2 correct options but multiple is false")


def test_duplicate_check_item_id(tmp_path):
    rejects(variant(tmp_path, ("- id: q2\n", "- id: q1\n")), "duplicate check item id 'q1'")


def test_check_needs_items_unless_draft(tmp_path):
    start = "```check\n"
    text = (LESSONS / "good.md").read_text(encoding="utf-8")
    block = text[text.index(start):text.index("```\n", text.index(start) + len(start)) + 4]
    rejects(variant(tmp_path, (block, "Answer the questions.\n")), "at least one check item")


# --- volatile.load_frameworks -------------------------------------------------------------------

def test_load_frameworks_reads_entries_with_dates_as_text():
    assert frameworks["loop.alpha"] == {"vendor": "Vendor A", "name": "Zephyr Agents",
                                        "text": "Caps the loop with a turn limit.", "as_of": "2026-12-01",
                                        "source": "https://example.com/zephyr"}


def test_load_frameworks_empty_file_is_an_empty_mapping(tmp_path):
    path = tmp_path / "frameworks.yaml"
    path.write_text("# key: {vendor, name, text, as_of: YYYY-MM-DD, source: https://...}\n{}\n")
    assert load_frameworks(path) == {}


@pytest.mark.parametrize("old, new, message", [
    ("source: https://example.com/delta", "source: http://example.com/delta", "loop.delta"),
    ("  vendor: Vendor D\n", "", "loop.delta"),
    ("as_of: 2026-12-01\n  source: https://example.com/delta", "as_of: soon\n  source: https://example.com/delta",
     "loop.delta"),
])
def test_load_frameworks_rejects_a_bad_entry(tmp_path, old, new, message):
    text = (FIXTURES / "volatile/frameworks.yaml").read_text(encoding="utf-8")
    assert text.count(old) == 1
    path = tmp_path / "frameworks.yaml"
    path.write_text(text.replace(old, new), encoding="utf-8")
    with pytest.raises(VolatileError) as info:
        load_frameworks(path)
    assert str(info.value).startswith(f"{path}: ") and message in str(info.value)


# --- Review findings on Task 7 ------------------------------------------------------------------

SOURCE = '  - {title: Example source, org: Example Org, date: 2026-11-30, url: "https://example.com/source"}\n'
STAGE = ("```stage\nrenderers: [sequence, window]\nmetrics: [model_calls]\ntrace: harness/traces/v01_slugify.jsonl\n"
         "steps:\n  - {id: ask, name: You ask, role: problem, take: 2, caption: \"You ask.\"}\n```\n")


@pytest.mark.parametrize("date", ["2026-13-45", "2026-02-30", '"2026-99-99"', "soon"])
def test_source_date_must_be_a_real_date(tmp_path, date):
    rejects(variant(tmp_path, ("date: 2026-11-30", f"date: {date}")), "source 1: date must be a real date")


@pytest.mark.parametrize("date", ['"2026"', "2026-11", '"2026-11-30"'])
def test_source_date_may_be_a_year_or_a_month(tmp_path, date):
    assert parse(variant(tmp_path, ("date: 2026-11-30", f"date: {date}"))).sources[0]["date"] == date.strip('"')


@pytest.mark.parametrize("old, new, message", [
    ("minutes: 10", "minutes: !!int ten", "front matter is not valid YAML"),
    ("multiple: false", "multiple: !!int no", "check block is not valid YAML"),
])
def test_yaml_value_errors_become_lesson_errors(tmp_path, old, new, message):
    rejects(variant(tmp_path, (old, new)), message)


@pytest.mark.parametrize("url", ['"https://example.com/source\\n"', '"https://example.com/a source"',
                                 '"https:// example.com"', '"https://"'])
def test_source_url_must_have_no_whitespace(tmp_path, url):
    rejects(variant(tmp_path, ('"https://example.com/source"', url)), "source url must be https")


def test_stage_block_required_unless_draft(tmp_path):
    rejects(variant(tmp_path, (STAGE, "")), "missing stage block")


def test_mistyped_stage_fence_is_a_missing_stage_block(tmp_path):
    rejects(variant(tmp_path, (STAGE, STAGE.replace("```stage", "```Stage"))), "missing stage block")


@pytest.mark.parametrize("empty", ["```stage\n```\n", "```stage\n{}\n```\n"])
def test_empty_stage_block_is_a_missing_stage_block(tmp_path, empty):
    rejects(variant(tmp_path, (STAGE, empty)), "missing stage block")


def test_unknown_prerequisite(tmp_path):
    rejects(variant(tmp_path, ('prerequisites: ["01.3"]', 'prerequisites: ["01.3", "99.9"]')),
            "unknown prerequisite '99.9'")


def test_lesson_cannot_be_its_own_prerequisite(tmp_path):
    rejects(variant(tmp_path, ('prerequisites: ["01.3"]', 'prerequisites: ["02.2"]')),
            "lists itself as a prerequisite")


def test_draft_still_checks_prerequisites(tmp_path):
    rejects(variant(tmp_path, ('prerequisites: ["01.3"]', 'prerequisites: ["99.9"]'), base="draft.md"),
            "unknown prerequisite '99.9'")


@pytest.mark.parametrize("minutes, message", [("10.0", "minutes must be a whole number"), ("true", "minutes")])
def test_minutes_must_be_an_integer(tmp_path, minutes, message):
    rejects(variant(tmp_path, ("minutes: 10", f"minutes: {minutes}")), message)


def frameworks_variant(tmp_path, old, new):
    text = (FIXTURES / "volatile/frameworks.yaml").read_text(encoding="utf-8")
    assert text.count(old) == 1
    path = tmp_path / "frameworks.yaml"
    path.write_text(text.replace(old, new), encoding="utf-8")
    return path


DELTA_AS_OF = "as_of: 2026-12-01\n  source: https://example.com/delta"


@pytest.mark.parametrize("old, new, message", [
    (DELTA_AS_OF, DELTA_AS_OF.replace("2026-12-01", "2026-02-30"), "loop.delta: as_of must be a real date"),
    (DELTA_AS_OF, DELTA_AS_OF.replace("2026-12-01", "2026-13-45"), "loop.delta: as_of must be a real date"),
    (DELTA_AS_OF, DELTA_AS_OF.replace("2026-12-01", '"2026-99-99"'), "loop.delta: as_of must be a real date"),
    (DELTA_AS_OF, DELTA_AS_OF.replace("2026-12-01", '"20261201"'), "loop.delta: as_of must be a real date"),
    ("source: https://example.com/delta", 'source: "https://example.com/delta\\n"', "loop.delta: source must be"),
    ("source: https://example.com/delta", 'source: "https://example.com/de lta"', "loop.delta: source must be"),
    ("text: Runs the loop", "text: !!int Runs the loop", "not valid YAML"),
])
def test_load_frameworks_rejects_bad_dates_and_urls(tmp_path, old, new, message):
    path = frameworks_variant(tmp_path, old, new)
    with pytest.raises(VolatileError) as info:
        load_frameworks(path)
    assert str(info.value).startswith(f"{path}: ") and message in str(info.value)
