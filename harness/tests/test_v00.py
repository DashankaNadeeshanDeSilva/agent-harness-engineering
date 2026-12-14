"""Stage v0: one model call, no loop and no tools."""

from pathlib import Path

from conftest import reply, write_fixture
from shared.scripted import ScriptedProvider
from shared.trace import TraceWriter, load_trace
from stages.v00_single_call.__main__ import main
from stages.v00_single_call.call import READ_FILE_SPEC, single_call
from stages.v01_loop.tools import read_file_tool

HARNESS = Path(__file__).resolve().parents[1]
FIXTURES = HARNESS / "fixtures"
TRACES = HARNESS / "traces"
PROMPT = "What does slugify do?"


def test_single_call_returns_reply_and_emits_five_events():
    t = TraceWriter()
    r = single_call(ScriptedProvider(FIXTURES / "v00_single_call.json"), PROMPT, trace=t)
    assert r.stop == "end" and r.text
    assert [e["type"] for e in t.events] == ["run.start", "user.message", "model.request", "model.response", "run.end"]
    assert t.events[2]["tokens_in"] == t.events[0]["system_tokens"] + t.events[1]["tokens"]


def test_golden_trace_matches():
    t = TraceWriter()
    single_call(ScriptedProvider(FIXTURES / "v00_single_call.json"), PROMPT, trace=t)
    assert t.events == load_trace(TRACES / "v00_single_call.jsonl")


def test_fixture_is_hand_written_and_says_so():
    p = ScriptedProvider(FIXTURES / "v00_single_call.json")
    assert p.origin == "hand-written" and "hand-written" in p.note


def test_exhausted_fixture_exits_cleanly(tmp_path, capsys):
    fx = write_fixture(tmp_path, [])
    assert main(["--fixture", str(fx), PROMPT]) == 2
    assert "asked for reply 1" in capsys.readouterr().err


def test_mismatched_fixture_exits_cleanly(tmp_path, capsys):
    fx = write_fixture(tmp_path, [reply("end", "x", expect_last_role="tool")])
    assert main(["--fixture", str(fx), PROMPT]) == 2
    assert "expected the last message to be from 'tool'" in capsys.readouterr().err


def test_tool_call_reply_ends_the_run_with_stop_reason_tool_call():
    t = TraceWriter()
    r = single_call(ScriptedProvider(FIXTURES / "v00_tool_call.json"), PROMPT, tools=(READ_FILE_SPEC,), trace=t)
    assert r.stop == "tool_call" and r.tool_calls[0].name == "read_file"
    assert t.events[-1] == {"seq": 5, "type": "run.end", "reason": "tool_call", "turns": 1}
    assert t.events[0]["tools_tokens"] > 0
    assert t.events == load_trace(TRACES / "v00_tool_call.jsonl")


def test_cli_shows_the_requested_call_unanswered(capsys):
    assert main(["--fixture", str(FIXTURES / "v00_tool_call.json"), "--offer-read-file", PROMPT]) == 0
    out = capsys.readouterr().out
    assert 'Unanswered tool call: read_file {"path": "slug/utils.py"}' in out and out.rstrip().endswith("stopped: tool_call")


def test_read_file_spec_matches_v1s_read_file(tmp_path):
    assert READ_FILE_SPEC == read_file_tool(tmp_path).spec


def test_tool_call_fixture_is_hand_written_and_says_so():
    p = ScriptedProvider(FIXTURES / "v00_tool_call.json")
    assert p.origin == "hand-written" and "hand-written" in p.note
