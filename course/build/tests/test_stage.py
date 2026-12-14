from pathlib import Path

import pytest

from coursebuild.stage import StageError, compile_stage

ROOT = Path(__file__).resolve().parents[3]
SLUGIFY = "harness/traces/v01_slugify.jsonl"           # 14 events
MISSING = "harness/traces/v01_missing_file.jsonl"      # 18 events
NINE = [2, 1, 1, 2, 1, 3, 1, 1, 2]                     # takes that use the 14 slugify events


def step(id, **fields):
    return {"id": id, "name": f"Step {id}", "role": "technique", "caption": f"Caption of {id}.", **fields}


def block(**fields):
    return {"renderers": ["sequence", "window"], "metrics": ["model_calls", "tool_calls", "window_tokens"],
            **fields}


def takes(*sizes, prefix="s"):
    return [step(f"{prefix}{i}", take=n) for i, n in enumerate(sizes)]


def rejects(stage_block, message, **kwargs):
    with pytest.raises(StageError) as info:
        compile_stage(stage_block, root=ROOT, **kwargs)
    assert message in str(info.value)
    return str(info.value)


def inline_events():
    """Six valid hand-written events, one per step, with no seq: the compiler numbers them."""
    return [
        [{"type": "run.start", "system_tokens": 10, "tools_tokens": 0, "capacity": 1000, "origin": "recorded"}],
        [{"type": "user.message", "text": "Hi", "tokens": 1}],
        [{"type": "model.request", "tokens_in": 11, "cached_tokens": 0, "messages": [], "tools": []}],
        [{"type": "model.response", "stop": "end", "text": "Hello", "tool_calls": [], "tokens_out": 2}],
        [{"type": "assistant.deliver", "text": "Hello"}],
        [{"type": "run.end", "reason": "end", "turns": 1}],
    ]


def test_take_consumes_the_trace_in_order():
    rest = [step(f"s{i}", take=n) for i, n in enumerate([1, 2, 1, 3, 1, 1, 2])]      # 11 more events, 14 in all
    st = compile_stage(block(trace=SLUGIFY, steps=[step("a", take=2), step("b", take=1), *rest]), root=ROOT)
    assert [e["seq"] for e in st["steps"][0]["events"]] == [1, 2] and st["steps"][1]["events"][0]["type"] == "model.request"
    assert st["origin"] == "hand-written"


def test_compiled_stage_has_every_contract_field_with_defaults():
    st = compile_stage(block(trace=SLUGIFY, steps=takes(*NINE)), root=ROOT)
    assert list(st) == ["renderers", "origin", "metrics", "steps", "variants"]
    assert st["renderers"] == ["sequence", "window"] and st["variants"] == []
    first = st["steps"][0]
    assert list(first) == ["id", "name", "role", "caption", "events", "labels", "values", "changed", "code"]
    assert (first["labels"], first["values"], first["changed"], first["code"]) == ({}, {}, None, {})
    assert [e["seq"] for s in st["steps"] for e in s["events"]] == list(range(1, 15))


def test_authored_optional_fields_are_kept():
    steps = takes(*NINE)
    steps[1] |= {"labels": {3: "the whole window"}, "changed": ["window sent"],
                 "code": {"loop": {"match": "provider.complete("}}, "values": {"cost": 0.25}}
    metrics = ["model_calls", {"id": "cost", "label": "Cost", "format": "usd"}]
    st = compile_stage(block(trace=SLUGIFY, metrics=metrics, steps=steps), root=ROOT)
    second = st["steps"][1]
    assert second["labels"] == {"3": "the whole window"}
    assert second["changed"] == ["window sent"] and second["values"] == {"cost": 0.25}
    assert second["code"] == {"loop": {"match": "provider.complete("}}
    assert st["metrics"] == metrics


def test_inline_events_continue_the_seq_after_the_trace():
    extra = step("extra", events=[{"type": "assistant.deliver", "text": "Again"}])
    st = compile_stage(block(trace=SLUGIFY, steps=[*takes(*NINE), extra]), root=ROOT)
    assert st["steps"][-1]["events"] == [{"seq": 15, "type": "assistant.deliver", "text": "Again"}]


def test_inline_only_stage_is_hand_written_and_numbered_from_one():
    steps = [step(f"s{i}", events=events) for i, events in enumerate(inline_events())]
    st = compile_stage(block(steps=steps), root=ROOT)
    assert st["origin"] == "hand-written"         # even though the inline run.start says recorded
    assert [s["events"][0]["seq"] for s in st["steps"]] == [1, 2, 3, 4, 5, 6]


def test_variant_compiles_from_its_own_trace():
    variant = {"id": "missing-file", "label": "The file is missing", "trace": MISSING,
               "steps": takes(2, 1, 1, 2, 1, 3, 4, 2, 2, prefix="v")}
    st = compile_stage(block(trace=SLUGIFY, steps=takes(*NINE), variants=[variant]), root=ROOT)
    assert list(st["variants"][0]) == ["id", "label", "steps"]
    assert sum(len(s["events"]) for s in st["variants"][0]["steps"]) == 18


# One test per error message (plan Task 8 Step 1).

def test_take_past_the_end_of_the_trace():
    rejects(block(trace=SLUGIFY, steps=takes(2, 1, 1, 2, 1, 3, 1, 1, 3)), "takes 3 events but only 2 remain")


def test_unused_trace_events():
    rejects(block(trace=SLUGIFY, steps=takes(2, 1, 1, 2, 1, 3, 1, 1)), "2 events of the trace are not used")


def test_unknown_role():
    steps = takes(*NINE)
    steps[0]["role"] = "fix"
    rejects(block(trace=SLUGIFY, steps=steps), "unknown role 'fix'")


def test_duplicate_step_id():
    rejects(block(trace=SLUGIFY, steps=[step("a", take=2), step("a", take=1), *takes(1, 2, 1, 3, 1, 1, 2)]),
            "duplicate step id 'a'")


def test_step_count_and_draft():
    short = block(trace=SLUGIFY, steps=takes(2, 3, 4, 5))
    rejects(short, "a stage has 6 to 10 steps, this one has 4")
    assert len(compile_stage(short, root=ROOT, draft=True)["steps"]) == 4


def test_unknown_renderer():
    rejects(block(renderers=["sequence", "chart3d"], trace=SLUGIFY, steps=takes(*NINE)), "unknown renderer 'chart3d'")


def test_at_most_two_renderers():
    rejects(block(renderers=["sequence", "window", "graph"], trace=SLUGIFY, steps=takes(*NINE)), "at most two renderers")


def test_unknown_metric():
    rejects(block(metrics=["model_calls", "speed"], trace=SLUGIFY, steps=takes(*NINE)), "unknown metric 'speed'")


def test_inline_event_missing_a_field():
    events = inline_events()
    events[3] = [{"type": "user.message", "text": "No tokens field"}]
    message = rejects(block(steps=[step(f"s{i}", events=e) for i, e in enumerate(events)]), "event 4 is not valid: ")
    assert "'tokens' is a required property" in message


def test_variant_errors_are_prefixed():
    steps = takes(*NINE)
    bad = takes(2, 1, 1, 2, 1, 3, 4, 2, 2, prefix="v")
    bad[0]["role"] = "fix"
    variant = {"id": "x", "label": "X", "trace": MISSING, "steps": bad}
    rejects(block(trace=SLUGIFY, steps=steps, variants=[variant]), "variant 'x': step 'v0': unknown role 'fix'")


def test_trace_not_found():
    rejects(block(trace="harness/traces/nope.jsonl", steps=takes(*NINE)), "trace not found")
