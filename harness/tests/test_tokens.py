import json
from dataclasses import asdict

from shared.tokens import estimate_tokens, message_tokens, tools_tokens
from shared.types import Message, ToolCall, ToolSpec


def test_estimate_tokens():
    assert [estimate_tokens(s) for s in ("", "abcd", "abcde")] == [0, 1, 2]


def test_message_tokens_counts_text_only_for_a_plain_message():
    assert message_tokens(Message("user", "abcdefgh")) == 2


def test_message_tokens_adds_tool_call_names_and_sorted_args():
    call = ToolCall("c1", "read_file", {"path": "a.py", "b": 1})
    text = "ok" + "read_file" + json.dumps({"b": 1, "path": "a.py"}, sort_keys=True)
    assert message_tokens(Message("assistant", "ok", tool_calls=(call,))) == estimate_tokens(text)


def test_tools_tokens_sums_over_each_tool_spec():
    a = ToolSpec("read_file", "Read a file.", {"type": "object"})
    b = ToolSpec("list_dir", "List a folder.", {"type": "object", "properties": {}})
    expected = sum(estimate_tokens(json.dumps(asdict(t), sort_keys=True)) for t in (a, b))
    assert tools_tokens([a, b]) == expected
    assert tools_tokens(()) == 0
