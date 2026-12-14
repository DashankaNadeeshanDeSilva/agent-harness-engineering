import pytest

from conftest import reply, tool_reply, write_fixture
from shared.provider import Provider
from shared.scripted import ScriptedProvider, ScriptExhausted, ScriptMismatch
from shared.tokens import message_tokens, tools_tokens
from shared.types import Message, ModelResponse, ToolCall, ToolSpec


def test_scripted_replies_in_order_and_counts_tokens(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [reply("end", "hello there")]))
    r = p.complete([Message("user", "abcdefgh")])
    assert (r.stop, r.text, r.tokens_in, r.tokens_out) == ("end", "hello there", 2, 3)
    assert p.origin == "hand-written" and p.context_window == 200000


def test_scripted_exhausted_names_fixture_and_count(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [reply("end", "x")], name="one.json"))
    p.complete([Message("user", "a")])
    with pytest.raises(ScriptExhausted, match=r"one\.json has 1 repl(y|ies); the harness asked for reply 2"):
        p.complete([Message("user", "a")])


def test_scripted_exhausted_uses_plural_and_never_index_error(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [reply("end", "x"), reply("end", "y")], name="two.json"))
    p.complete([Message("user", "a")])
    p.complete([Message("user", "a")])
    with pytest.raises(ScriptExhausted, match=r"two\.json has 2 replies; the harness asked for reply 3"):
        p.complete([Message("user", "a")])


def test_scripted_mismatch(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [reply("end", "x", expect_last_role="tool")]))
    with pytest.raises(ScriptMismatch, match="expected the last message to be from 'tool', got 'user'"):
        p.complete([Message("user", "a")])


def test_expected_last_role_that_matches_is_accepted(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [reply("end", "x", expect_last_role="user")]))
    assert p.complete([Message("user", "a")]).text == "x"


def test_tool_reply_returns_tool_calls_and_counts_them(tmp_path):
    p = ScriptedProvider(write_fixture(tmp_path, [tool_reply("read_file", {"path": "slug/utils.py"})]))
    tools = [ToolSpec("read_file", "Read a file.", {"type": "object"})]
    messages = [Message("system", "Be brief."), Message("user", "Why?")]
    r = p.complete(messages, tools)
    calls = (ToolCall("c1", "read_file", {"path": "slug/utils.py"}),)
    assert isinstance(r, ModelResponse)
    assert (r.stop, r.tool_calls, r.cached_tokens) == ("tool_call", calls, 0)
    assert r.tokens_in == sum(message_tokens(m) for m in messages) + tools_tokens(tools)
    assert r.tokens_out == message_tokens(Message("assistant", "", tool_calls=calls))


def test_scripted_provider_satisfies_the_provider_protocol(tmp_path):
    p: Provider = ScriptedProvider(write_fixture(tmp_path, [reply("end", "x")], context_window=1000))
    assert p.context_window == 1000 and p.origin == "hand-written"
