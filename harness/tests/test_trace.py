import json

import pytest

from shared.trace import TraceWriter, load_trace, to_jsonable
from shared.types import Message, ToolCall, ToolSpec


def test_trace_numbers_events_and_validates(tmp_path):
    t = TraceWriter(tmp_path / "t.jsonl")
    t.emit("user.message", text="hi", tokens=1)
    assert load_trace(tmp_path / "t.jsonl") == [{"seq": 1, "type": "user.message", "text": "hi", "tokens": 1}]
    with pytest.raises(ValueError, match="user.message"):
        t.emit("user.message", text="hi")            # missing tokens
    with pytest.raises(ValueError, match="unknown event type"):
        t.emit("nope")


def test_rejected_event_is_not_recorded_and_does_not_use_a_seq(tmp_path):
    t = TraceWriter(tmp_path / "t.jsonl")
    with pytest.raises(ValueError):
        t.emit("user.message", text="hi", tokens=1, extra=True)
    e = t.emit("assistant.deliver", text="done")
    assert e == {"seq": 1, "type": "assistant.deliver", "text": "done"}
    assert t.events == [e] and load_trace(tmp_path / "t.jsonl") == [e]


def test_seq_cannot_be_passed_in():
    with pytest.raises(ValueError, match="seq"):
        TraceWriter().emit("assistant.deliver", seq=7, text="done")


def test_without_a_path_events_are_kept_in_memory():
    t = TraceWriter()
    t.emit("run.start", system_tokens=10, tools_tokens=0, capacity=200000, origin="hand-written")
    t.emit("run.end", reason="end", turns=1)
    assert [(e["seq"], e["type"]) for e in t.events] == [(1, "run.start"), (2, "run.end")]


def test_lines_are_compact_json_without_timestamps(tmp_path):
    path = tmp_path / "t.jsonl"
    t = TraceWriter(path)
    t.emit("user.message", text="hi", tokens=1)
    t.emit("assistant.deliver", text="bye")
    assert path.read_text() == (
        '{"seq":1,"type":"user.message","text":"hi","tokens":1}\n'
        '{"seq":2,"type":"assistant.deliver","text":"bye"}\n'
    )


def test_a_new_writer_replaces_an_old_trace_file(tmp_path):
    path = tmp_path / "t.jsonl"
    TraceWriter(path).emit("assistant.deliver", text="old")
    TraceWriter(path).emit("assistant.deliver", text="new")
    assert load_trace(path) == [{"seq": 1, "type": "assistant.deliver", "text": "new"}]


def test_emit_converts_dataclasses_and_tuples():
    t = TraceWriter()
    e = t.emit("model.response", stop="tool_call", text="",
               tool_calls=(ToolCall("c1", "read_file", {"path": "a.py"}),), tokens_out=5)
    assert e["tool_calls"] == [{"id": "c1", "name": "read_file", "args": {"path": "a.py"}}]
    json.dumps(e)


def test_to_jsonable_turns_messages_and_specs_into_plain_values():
    m = Message("assistant", "x", tool_calls=(ToolCall("c1", "f", {"a": (1, 2)}),))
    assert to_jsonable([m, ToolSpec("f", "d", {"type": "object"})]) == [
        {"role": "assistant", "text": "x", "tool_calls": [{"id": "c1", "name": "f", "args": {"a": [1, 2]}}],
         "tool_call_id": None, "ok": True},
        {"name": "f", "description": "d", "parameters": {"type": "object"}},
    ]


def test_schema_is_found_from_any_working_directory(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    assert TraceWriter().emit("assistant.deliver", text="ok")["seq"] == 1
