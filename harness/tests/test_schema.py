"""The trace event schema against the Shared Contracts table in the plan."""

import json
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator

SCHEMA_PATH = Path(__file__).resolve().parents[2] / "schema" / "trace-events.schema.json"

SAMPLES = {
    "run.start": {"system_tokens": 40, "tools_tokens": 30, "capacity": 200000, "origin": "hand-written"},
    "user.message": {"text": "Why does test_slugify fail?", "tokens": 7},
    "model.request": {"tokens_in": 77, "cached_tokens": 0,
                      "messages": [{"role": "user", "text": "hi"}], "tools": []},
    "model.response": {"stop": "tool_call", "text": "",
                       "tool_calls": [{"id": "c1", "name": "read_file", "args": {"path": "slug/utils.py"}}],
                       "tokens_out": 9},
    "tool.call": {"id": "c1", "name": "read_file", "args": {"path": "slug/utils.py"}},
    "tool.result": {"id": "c1", "ok": True, "output": "def slugify(s): ...", "tokens": 5},
    "assistant.deliver": {"text": "It does not collapse repeated dashes."},
    "run.end": {"reason": "end", "turns": 3},
    "context.append": {"kind": "tool-result", "label": "Tool result", "tokens": 12},
    "context.compact": {"replaced": ["e3", "e4"], "summary_tokens": 20},
    "permission.decision": {"tool": "run_command", "input": "rm -rf build", "decision": "ask", "rule": None},
}


def event(type_, seq=1, **override):
    return {"seq": seq, "type": type_, **SAMPLES[type_], **override}


@pytest.fixture(scope="module")
def validator():
    schema = json.loads(SCHEMA_PATH.read_text())
    Draft202012Validator.check_schema(schema)
    return Draft202012Validator(schema)


def test_schema_is_draft_2020_12_with_one_closed_branch_per_type():
    schema = json.loads(SCHEMA_PATH.read_text())
    assert schema["$schema"] == "https://json-schema.org/draft/2020-12/schema"
    types = [b["properties"]["type"]["const"] for b in schema["oneOf"]]
    assert sorted(types) == sorted(SAMPLES)
    assert all(b["additionalProperties"] is False for b in schema["oneOf"])


@pytest.mark.parametrize("type_", sorted(SAMPLES))
def test_a_valid_sample_of_each_type_validates(validator, type_):
    validator.validate(event(type_))


@pytest.mark.parametrize("type_", sorted(SAMPLES))
def test_an_extra_field_is_rejected(validator, type_):
    assert not validator.is_valid(event(type_, timestamp="2026-12-14T09:00:00Z"))


@pytest.mark.parametrize("type_", sorted(SAMPLES))
def test_every_listed_field_is_required(validator, type_):
    for field in ["seq", *SAMPLES[type_]]:
        e = event(type_)
        del e[field]
        assert not validator.is_valid(e), f"{type_} without {field} was accepted"


@pytest.mark.parametrize("bad", [
    event("run.start", origin="made-up"),
    event("model.response", stop="done"),
    event("run.end", reason="timeout"),
    event("run.end", reason="tool"),
    event("permission.decision", decision="maybe"),
    event("context.append", kind="purple"),
    event("context.compact", replaced=[3]),
    event("model.response", tool_calls=[{"id": "c1", "name": "f"}]),
    event("model.response", tool_calls=[{"id": "c1", "name": "f", "args": {}, "extra": 1}]),
    event("tool.result", ok="yes"),
    event("user.message", tokens="7"),
    event("user.message", tokens=True),
    event("assistant.deliver", seq=0),
    {"seq": 1, "type": "nope"},
])
def test_wrong_values_are_rejected(validator, bad):
    assert not validator.is_valid(bad)


def test_run_may_end_on_an_unanswered_tool_call(validator):
    validator.validate(event("run.end", reason="tool_call", turns=1))


def test_permission_rule_may_be_a_string(validator):
    validator.validate(event("permission.decision", rule="deny: rm *"))
