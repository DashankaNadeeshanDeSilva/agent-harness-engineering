import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

from coursebuild.budgets import check_budgets
from coursebuild.site import BuildError, build_site, fonts_url
from coursebuild.syllabus import load_syllabus

ROOT = Path(__file__).resolve().parents[3]
LESSON_02_2 = ROOT / "course/lessons/m02/02-2-from-one-call-to-a-loop.md"
BUILD_DIR = ROOT / "course/build"


def test_build_site(tmp_path):
    report = build_site(ROOT, tmp_path)
    index = json.loads((tmp_path / "data/index.json").read_text())
    assert index["counts"]["lessons"] == 130
    bundle = json.loads((tmp_path / "data/lessons/02-2.json").read_text())
    assert bundle["draft"] is False and len(bundle["stage"]["steps"]) == 9 and bundle["code"]["loop"]["lines"]
    html = (tmp_path / "index.html").read_text()
    assert '<meta name="claude:search"' in html and 'src="app.js"' in html
    assert subprocess.run(["node", "--check", str(tmp_path / "app.js")]).returncode == 0
    assert report["lessons"] == ["02.2"]
    assert report["files"]["data/lessons/02-2.json"] == (tmp_path / "data/lessons/02-2.json").stat().st_size


def as_draft(text: str) -> str:
    """Lesson 02.2's text marked as a draft again, for the tests of --strict."""
    return text.replace("build: v1\n", "build: v1\ndraft: true\n", 1)


def test_strict_refuses_drafts(tmp_path):
    root = fake_root(tmp_path / "root")
    add_lesson(root, "m02/02-2-from-one-call-to-a-loop.md", as_draft(LESSON_02_2.read_text()))
    with pytest.raises(BuildError, match="02.2 is a draft"): build_site(root, tmp_path / "out", strict=True)


def test_strict_builds_the_finished_lesson(tmp_path):
    assert build_site(ROOT, tmp_path, strict=True)["lessons"] == ["02.2"]


def test_lesson_bundle_shape(tmp_path):
    build_site(ROOT, tmp_path)
    bundle = json.loads((tmp_path / "data/lessons/02-2.json").read_text())
    assert list(bundle) == ["id", "slug", "title", "summary", "tier", "minutes", "prerequisites", "build", "draft",
                            "terms", "sources", "sections", "stage", "code", "checks", "frameworks"]
    assert set(bundle["code"]["loop"]) == {"file", "region", "language", "lines"}
    assert bundle["code"]["loop"]["region"] == "run-loop"
    names = [f["name"] for f in bundle["frameworks"]]
    assert len(names) >= 3 and names == sorted(names, key=str.casefold)
    assert [(c["id"], c["kind"], c.get("before")) for c in bundle["checks"]] == [
        ("after-tool-call", "predict", "run-tool"), ("model-memory", "choose", None), ("loop-ends", "choose", None)]
    assert all(isinstance(r[0], int) for s in bundle["stage"]["steps"] for rs in s["code"].values() for r in rs)
    entry = next(l for p in json.loads((tmp_path / "data/index.json").read_text())["parts"]
                 for m in p["modules"] for l in m["lessons"] if l["id"] == "02.2")
    assert (entry["available"], entry["slug"], entry["draft"]) == (True, "from-one-call-to-a-loop", False)


def test_index_html(tmp_path):
    build_site(ROOT, tmp_path)
    html = (tmp_path / "index.html").read_text()
    assert html.startswith("<!DOCTYPE html>") and "<title>Agent harness course</title>" in html
    assert html.index("<title>") < html.index('<meta name="claude:search"')
    assert 'href="https://fonts.googleapis.com/css2?family=' in html and "display=swap" in html
    assert '<link rel="stylesheet" href="styles.css">' in html and '<div id="app"></div>' in html
    assert '<script src="app.js" defer></script>' in html


def test_styles_put_tokens_first(tmp_path):
    root = fake_root(tmp_path / "root")
    styles = root / "course/src/styles"
    (styles / "a.css").write_text(".a{}\n")
    (styles / "z.css").write_text(".z{}\n")
    build_site(root, tmp_path / "out")
    css = (tmp_path / "out/styles.css").read_text()
    assert css.index("--page") < css.index(".a{}") < css.index(".z{}")
    assert "/*" not in css                                 # no file headers, no comments


def test_unminified_build_keeps_the_layout(tmp_path):
    build_site(ROOT, tmp_path / "small")
    build_site(ROOT, tmp_path / "plain", minify=False)
    small, plain = ((tmp_path / d / "app.js").read_text() for d in ("small", "plain"))
    assert len(small) < len(plain) and "\n    " in plain
    assert "/* tokens.css */" not in (tmp_path / "plain/styles.css").read_text()       # no file headers


def test_budgets_are_measured_on_the_minified_build_only(tmp_path, monkeypatch):
    import coursebuild.budgets as budgets
    monkeypatch.setattr(budgets, "SHELL_BUDGET", 1_000)       # every build is now over
    build_site(ROOT, tmp_path / "plain", minify=False)        # unminified: written, not checked
    assert (tmp_path / "plain/app.js").is_file()
    with pytest.raises(BuildError) as info:
        build_site(ROOT, tmp_path / "small")
    assert "over budget" in str(info.value)


def test_app_js_renders_from_main(tmp_path):
    build_site(ROOT, tmp_path)
    app = (tmp_path / "app.js").read_text()
    assert "__m['core/dom.js']" in app and "__m['main.js']" in app
    assert "__m['lesson/stage.js']" in app and "__m['core/player.js']" in app   # reachable since Task 14
    assert ".test.js'] = " not in app                     # test modules are never bundled
    assert "The course data did not load." in app


def test_the_build_is_deterministic(tmp_path):
    build_site(ROOT, tmp_path / "a")
    build_site(ROOT, tmp_path / "b")
    for path in sorted((tmp_path / "a").rglob("*")):
        if path.is_file():
            assert path.read_bytes() == (tmp_path / "b" / path.relative_to(tmp_path / "a")).read_bytes(), path


def test_a_stale_lesson_bundle_is_removed(tmp_path):
    (tmp_path / "data/lessons").mkdir(parents=True)
    (tmp_path / "data/lessons/99-9.json").write_text("{}")
    build_site(ROOT, tmp_path)
    assert not (tmp_path / "data/lessons/99-9.json").exists()


# Budgets ------------------------------------------------------------------------------------------

def test_lesson_bundle_over_budget(tmp_path):
    (tmp_path / "data/lessons").mkdir(parents=True)
    (tmp_path / "data/lessons/x.json").write_bytes(b" " * 61_000)
    problems = check_budgets(tmp_path)
    assert len(problems) == 1 and "over budget" in problems[0] and problems[0].startswith("data/lessons/x.json:")


def test_index_and_shell_over_budget(tmp_path):
    (tmp_path / "data").mkdir()
    (tmp_path / "data/index.json").write_bytes(b" " * 100_000)
    for name in ("index.html", "app.js", "styles.css"):
        (tmp_path / name).write_bytes(b" " * 70_000)
    problems = check_budgets(tmp_path)
    assert len(problems) == 2
    assert problems[0].startswith("data/index.json:") and "over budget" in problems[0]
    assert "index.html + app.js + styles.css" in problems[1] and "210,000" in problems[1]


def test_within_budget(tmp_path):
    (tmp_path / "data/lessons").mkdir(parents=True)
    (tmp_path / "data/lessons/x.json").write_bytes(b" " * 59_999)
    (tmp_path / "app.js").write_bytes(b" " * 199_999)
    assert check_budgets(tmp_path) == []


# Every problem in one error ----------------------------------------------------------------------

def fake_root(root: Path) -> Path:
    """A copy of the parts of the repository the build reads, with no lessons."""
    skip = shutil.ignore_patterns(".venv", "__pycache__", ".pytest_cache", "*.test.js")
    for part in ("harness", "schema", "course/src", "course/volatile"):
        shutil.copytree(ROOT / part, root / part, ignore=skip)
    shutil.copy(ROOT / "course/syllabus.yaml", root / "course/syllabus.yaml")
    (root / "course/lessons").mkdir()
    return root


def add_lesson(root: Path, name: str, text: str) -> None:
    path = root / "course/lessons" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)


def draft_lesson(lesson_id: str, slug: str) -> str:
    ref = load_syllabus(ROOT / "course/syllabus.yaml").lesson(lesson_id)
    headings = ["The problem", "Watch it run", "Under the hood", "Try it", "In production", "In the frameworks",
                "Check"] + (["Build step"] if ref.build else [])
    body = "".join(f"## {h}\n\nDraft.\n\n" for h in headings)
    return (f'---\nid: "{lesson_id}"\nslug: {slug}\ntitle: {json.dumps(ref.title)}\nsummary: "x"\n'
            f"tier: {ref.tier}\nminutes: 10\nprerequisites: []\nbuild: {ref.build or 'null'}\ndraft: true\n"
            f"terms: []\nsources: []\n---\n\n{body}")


def test_every_problem_is_reported_at_once(tmp_path):
    root = fake_root(tmp_path / "root")
    text = LESSON_02_2.read_text()
    add_lesson(root, "m02/a-title.md", text.replace('title: "From one call to a loop"', 'title: "Wrong"'))
    add_lesson(root, "m02/b-role.md", text.replace("role: problem", "role: fix", 1))
    add_lesson(root, "m03/c-region.md", text.replace("region: run-loop", "region: no-such-region"))
    with pytest.raises(BuildError) as info:
        build_site(root, tmp_path / "out")
    lines = str(info.value).splitlines()
    assert any(l.startswith("course/lessons/m02/a-title.md: title does not match") for l in lines), lines
    assert any(l.startswith("course/lessons/m02/b-role.md: ") and "unknown role 'fix'" in l for l in lines), lines
    assert any(l.startswith("course/lessons/m03/c-region.md: ") and "no-such-region" in l for l in lines), lines
    assert not (tmp_path / "out").exists()                # nothing is written when the build fails


def with_predict(text: str, *items: tuple[str, str]) -> str:
    """Lesson 02.2 with its Check section holding one predict item per (id, before)."""
    block = "".join(f"- id: {item_id}\n  kind: predict\n  before: {before}\n  prompt: What comes next?\n"
                    f"  multiple: false\n  options:\n    - {{text: a, correct: true, why: A}}\n"
                    f"    - {{text: b, correct: false, why: B}}\n" for item_id, before in items)
    head, rest = text.split("## Check\n", 1)
    return f"{head}## Check\n\n```check\n{block}```\n\n## Build step{rest.split('## Build step', 1)[1]}"


def test_a_predict_item_must_name_a_step_that_is_not_the_first(tmp_path):
    root = fake_root(tmp_path / "root")
    add_lesson(root, "m02/bad.md", with_predict(LESSON_02_2.read_text(), ("q", "nope"), ("r", "ask")))
    with pytest.raises(BuildError) as info:
        build_site(root, tmp_path / "out")
    lines = str(info.value).splitlines()
    assert "course/lessons/m02/bad.md: predict item 'q': no step 'nope'" in lines, lines
    assert any(l.startswith("course/lessons/m02/bad.md: predict item 'r': 'ask' is the first step") for l in lines), lines
    assert not (tmp_path / "out").exists()


def test_a_predict_item_before_a_later_step_builds(tmp_path):
    root = fake_root(tmp_path / "root")
    add_lesson(root, "m02/ok.md", with_predict(LESSON_02_2.read_text(), ("q", "run-tool")))
    build_site(root, tmp_path / "out")
    bundle = json.loads((tmp_path / "out/data/lessons/02-2.json").read_text())
    assert [(c["id"], c["kind"], c["before"]) for c in bundle["checks"]] == [("q", "predict", "run-tool")]


def test_lint_problems_are_reported_with_their_path(tmp_path):
    root = fake_root(tmp_path / "root")
    (root / "course/src/core/bad.js").write_text("export default 1;\n")
    with pytest.raises(BuildError, match=r"course/src/core/bad\.js: line 1: default export"):
        build_site(root, tmp_path / "out")


def test_duplicate_ids_and_slugs_are_refused(tmp_path):
    root = fake_root(tmp_path / "root")
    add_lesson(root, "m02/one.md", draft_lesson("02.1", "same-slug"))
    add_lesson(root, "m02/two.md", draft_lesson("02.1", "other-slug"))
    add_lesson(root, "m02/three.md", draft_lesson("02.3", "same-slug"))
    with pytest.raises(BuildError) as info:
        build_site(root, tmp_path / "out")
    message = str(info.value)
    assert "course/lessons/m02/two.md: lesson 02.1 is also in course/lessons/m02/one.md" in message
    assert "course/lessons/m02/three.md: slug 'same-slug' is also used by course/lessons/m02/one.md" in message


# The command ------------------------------------------------------------------------------------

def run_build(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run([sys.executable, "-m", "coursebuild", "build", *args], cwd=BUILD_DIR,
                          capture_output=True, text=True)


def test_command_prints_a_size_table(tmp_path):
    result = run_build("--root", str(ROOT), "--out", str(tmp_path))
    assert result.returncode == 0, result.stderr
    assert "data/lessons/02-2.json" in result.stdout and "60,000" in result.stdout and "200,000" in result.stdout


def test_command_strict_fails_with_one_line_per_problem(tmp_path):
    root = fake_root(tmp_path / "root")
    add_lesson(root, "m02/02-2-from-one-call-to-a-loop.md", as_draft(LESSON_02_2.read_text()))
    result = run_build("--root", str(root), "--out", str(tmp_path / "out"), "--strict")
    assert result.returncode == 1
    assert "course/lessons/m02/02-2-from-one-call-to-a-loop.md: lesson 02.2 is a draft" in result.stderr


def test_fonts_url():
    assert fonts_url() == (
        "https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600"
        "&family=Instrument+Sans:ital,wdth,wght@0,75..100,400..700;1,100,400"
        "&family=Red+Hat+Mono:wght@400;500&display=swap"
    )


def test_no_arrow_or_approx_glyph_reaches_the_learner(tmp_path):
    build_site(ROOT, tmp_path)
    for path in [tmp_path / "app.js", tmp_path / "styles.css", *sorted((tmp_path / "data").rglob("*.json"))]:
        text = path.read_text(encoding="utf-8")
        for glyph in ("\u2192", "\u2248", "\\u2192", "\\u2248"):
            assert glyph not in text, (path.name, glyph)
