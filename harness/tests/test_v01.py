import importlib.util
from pathlib import Path

import pytest

from conftest import reply, tool_reply, write_fixture
from shared.scripted import ScriptedProvider
from shared.trace import TraceWriter, load_trace
from shared.types import Message, ToolSpec
from stages.v01_loop.__main__ import main
from stages.v01_loop.agent import run_agent
from stages.v01_loop.tools import Tool, ToolError, read_file_tool

HARNESS = Path(__file__).resolve().parents[1]
FIXTURES = HARNESS / "fixtures"
TRACES = HARNESS / "traces"
WORKSPACE = HARNESS / "workspace_sample"
PROMPT = "Why does test_slugify fail?"


def run(fixture, **kw):
    t = TraceWriter()
    tools = {"read_file": read_file_tool(WORKSPACE)}
    return run_agent(ScriptedProvider(FIXTURES / fixture), tools, PROMPT, trace=t, **kw), t


def test_happy_path_matches_golden():
    r, t = run("v01_slugify.json")
    assert (r.stop, r.turns) == ("end", 3) and "dash" in r.text
    assert t.events == load_trace(TRACES / "v01_slugify.jsonl") and len(t.events) == 14


def test_happy_path_event_order_and_messages():
    r, t = run("v01_slugify.json")
    turn = ["model.request", "model.response", "tool.call", "tool.result"]
    assert [e["type"] for e in t.events] == (
        ["run.start", "user.message"] + turn * 2 + ["model.request", "model.response", "assistant.deliver", "run.end"]
    )
    assert [m.role for m in r.messages] == ["system", "user", "assistant", "tool", "assistant", "tool", "assistant"]
    assert r.messages[-1] == Message("assistant", r.text)
    assert [m.tool_call_id for m in r.messages if m.role == "tool"] == ["c1", "c2"]


def test_tool_error_is_an_observation_and_the_run_recovers():
    r, t = run("v01_missing_file.json")
    results = [e for e in t.events if e["type"] == "tool.result"]
    assert results[0]["ok"] is False and "no such file" in results[0]["output"]
    assert r.stop == "end" and t.events == load_trace(TRACES / "v01_missing_file.jsonl")
    assert len(t.events) == 18


def test_turn_limit_stops_the_loop():
    r, t = run("v01_never_stops.json", max_turns=3)
    assert (r.stop, r.turns) == ("max_turns", 3)
    assert t.events[-1] == {"seq": t.events[-1]["seq"], "type": "run.end", "reason": "max_turns", "turns": 3}
    assert not [e for e in t.events if e["type"] == "assistant.deliver"]


def test_window_accounting_is_consistent():
    _, t = run("v01_slugify.json")
    total = t.events[0]["system_tokens"] + t.events[0]["tools_tokens"]
    for e in t.events[1:]:
        if e["type"] == "model.request":
            assert e["tokens_in"] == total
        total += {"user.message": e.get("tokens"), "model.response": e.get("tokens_out"),
                  "tool.result": e.get("tokens")}.get(e["type"]) or 0


def test_path_outside_workspace_and_unknown_tool_are_observations(tmp_path):
    fx = write_fixture(tmp_path, [tool_reply("read_file", {"path": "../../etc/passwd"}),
                                  tool_reply("delete_all", {}), reply("end", "done")])
    t = TraceWriter()
    run_agent(ScriptedProvider(fx), {"read_file": read_file_tool(WORKSPACE)}, PROMPT, trace=t)
    results = [e for e in t.events if e["type"] == "tool.result"]
    assert [res["ok"] for res in results] == [False, False]
    assert "outside the workspace" in results[0]["output"] and "unknown tool: delete_all" in results[1]["output"]


def test_tool_that_raises_is_an_observation(tmp_path):
    def broken(**_):
        raise RuntimeError("disk on fire")

    tools = {"broken": Tool(ToolSpec("broken", "Always fails.", {"type": "object"}), broken),
             "read_file": read_file_tool(WORKSPACE)}
    fx = write_fixture(tmp_path, [tool_reply("broken", {}), tool_reply("read_file", {}, id="c2"),
                                  reply("end", "done")])
    t = TraceWriter()
    r = run_agent(ScriptedProvider(fx), tools, PROMPT, trace=t)
    results = [e for e in t.events if e["type"] == "tool.result"]
    assert [res["ok"] for res in results] == [False, False]
    assert "disk on fire" in results[0]["output"] and "path" in results[1]["output"]
    assert (r.stop, r.turns) == ("end", 3)


def test_read_file_reads_inside_and_refuses_outside(tmp_path):
    workspace = tmp_path / "ws"
    (workspace / "sub").mkdir(parents=True)
    (workspace / "sub" / "a.txt").write_text("hello\n")
    (tmp_path / "secret.txt").write_text("secret\n")
    (workspace / "link.txt").symlink_to(tmp_path / "secret.txt")
    read = read_file_tool(workspace).fn
    assert read(path="sub/a.txt") == "hello\n"
    assert read(path="sub/../sub/a.txt") == "hello\n"
    for path in ("../secret.txt", "link.txt", str(tmp_path / "secret.txt"), "sub/../../secret.txt"):
        with pytest.raises(ToolError, match=r"^path is outside the workspace: " + path.replace(".", r"\.") + "$"):
            read(path=path)
    with pytest.raises(ToolError, match=r"^no such file: nope\.py$"):
        read(path="nope.py")
    with pytest.raises(ToolError, match=r"^not a file: sub$"):
        read(path="sub")


def test_read_file_spec():
    spec = read_file_tool(WORKSPACE).spec
    assert spec.name == "read_file"
    assert spec.parameters["properties"] == {"path": {"type": "string", "description": spec.parameters["properties"]["path"]["description"]}}
    assert spec.parameters["required"] == ["path"]


def test_exhausted_fixture_exits_cleanly(tmp_path, capsys):
    fx = write_fixture(tmp_path, [tool_reply("read_file", {"path": "slug/utils.py"})])
    assert main(["--fixture", str(fx), PROMPT]) == 2
    assert "asked for reply 2" in capsys.readouterr().err


@pytest.mark.parametrize("fixture, argv, summary", [
    ("v01_slugify.json", [], "3 model calls, 2 tool calls, stopped: end"),
    ("v01_missing_file.json", [], "4 model calls, 3 tool calls, stopped: end"),
    ("v01_never_stops.json", ["--max-turns", "1"], "1 model call, 1 tool call, stopped: max_turns"),
])
def test_command_line_prints_answer_then_summary(capsys, fixture, argv, summary):
    assert main(["--fixture", str(FIXTURES / fixture), *argv, PROMPT]) == 0
    lines = capsys.readouterr().out.splitlines()
    assert lines[-1] == summary
    if summary.endswith("end"):
        assert "dash" in "\n".join(lines[:-1])
    else:
        assert lines == [summary]


def test_command_line_writes_the_golden_trace(tmp_path, capsys):
    out = tmp_path / "t.jsonl"
    assert main(["--fixture", str(FIXTURES / "v01_slugify.json"), "--trace", str(out), PROMPT]) == 0
    assert out.read_text() == (TRACES / "v01_slugify.jsonl").read_text()


def test_fixtures_are_hand_written_with_a_note():
    for name in ("v01_slugify.json", "v01_missing_file.json", "v01_never_stops.json"):
        p = ScriptedProvider(FIXTURES / name)
        assert p.origin == "hand-written" and p.note
    assert len(ScriptedProvider(FIXTURES / "v01_never_stops.json")._responses) == 10


def test_sample_slugify_keeps_repeated_dashes():
    spec = importlib.util.spec_from_file_location("sample_utils", WORKSPACE / "slug" / "utils.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    assert module.slugify("Hello World") == "hello-world"
    assert module.slugify("Hello  World") == "hello--world"


def test_workspace_sample_files_are_short():
    files = [p for p in WORKSPACE.rglob("*") if p.is_file() and "__pycache__" not in p.parts]
    assert len(files) == 4
    for p in files:
        assert len(p.read_text().splitlines()) < 30, p


def region(path, name):
    lines = path.read_text().splitlines()
    start = lines.index(f"    # region: {name}") if f"    # region: {name}" in lines else lines.index(f"# region: {name}")
    end = next(i for i in range(start, len(lines)) if lines[i].strip() == "# endregion")
    return "\n".join(lines[start + 1:end])


def test_regions_the_lesson_shows():
    agent = HARNESS / "stages" / "v01_loop" / "agent.py"
    loop = region(agent, "run-loop")
    assert "provider.complete(" in loop and "while " in loop
    # The whole run, so that every step of the lesson has lines to point at.
    for piece in ('messages = [Message("system"', '"run.start"', '"user.message"',
                  'if stop == "end":', '"assistant.deliver"', '"run.end"'):
        assert piece in loop, piece
    assert "def execute_tool(" in region(agent, "execute-tool")
