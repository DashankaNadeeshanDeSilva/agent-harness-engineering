import json
import re
from pathlib import Path

import pytest

from coursebuild.stage import ORIGINS, RENDERERS, StageError, compile_stage

ROOT = Path(__file__).resolve().parents[3]
SLUGIFY = "harness/traces/v01_slugify.jsonl"           # 14 events
MISSING = "harness/traces/v01_missing_file.jsonl"      # 18 events
NINE = [2, 1, 1, 2, 1, 3, 1, 1, 2]                     # takes that use the 14 slugify events


def step(id, **fields):
    return {"id": id, "name": f"Step {id}", "role": "technique", "caption": f"Caption of {id}.", **fields}


def block(**fields):
    return {"renderers": ["board"], "metrics": ["model_calls", "tool_calls", "window_tokens"],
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
    assert st["renderers"] == ["board"] and st["variants"] == []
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


def test_inline_only_stage_is_authored_and_numbered_from_one():
    steps = [step(f"s{i}", events=events) for i, events in enumerate(inline_events())]
    st = compile_stage(block(steps=steps), root=ROOT)
    assert st["origin"] == "authored"             # even though the inline run.start says recorded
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
    rejects(block(renderers=["board", "chart3d"], trace=SLUGIFY, steps=takes(*NINE)), "unknown renderer 'chart3d'")


def test_at_most_two_renderers():
    rejects(block(renderers=["board", "board", "board"], trace=SLUGIFY, steps=takes(*NINE)), "at most two renderers")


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


# Review findings on Task 8: the first event of every run, an empty stage, label keys, and the extra rules.

def write_trace(tmp_path, edit, name="trace.jsonl"):
    """Copy the slugify trace through edit(events) -> events into tmp_path; return its absolute path."""
    events = [json.loads(line) for line in (ROOT / SLUGIFY).read_text(encoding="utf-8").splitlines() if line]
    path = tmp_path / name
    path.write_text("".join(json.dumps(e) + "\n" for e in edit(events)), encoding="utf-8")
    return str(path)


def recorded(events):
    events[0]["origin"] = "recorded"
    return events


def test_origin_is_copied_from_the_trace(tmp_path):
    st = compile_stage(block(trace=write_trace(tmp_path, recorded), steps=takes(*NINE)), root=ROOT)
    assert st["origin"] == "recorded"


def test_inline_run_must_begin_with_run_start():
    steps = [step(f"s{i}", events=e) for i, e in enumerate(inline_events()[1:] + [inline_events()[1]])]
    rejects(block(steps=steps), "the first event of a run must be run.start, not 'user.message'")


def test_inline_variant_must_begin_with_run_start():
    steps = [step(f"v{i}", events=e) for i, e in enumerate(inline_events()[1:] + [inline_events()[1]])]
    variant = {"id": "x", "label": "X", "steps": steps}
    rejects(block(trace=SLUGIFY, steps=takes(*NINE), variants=[variant]),
            "variant 'x': the first event of a run must be run.start")


def test_trace_must_begin_with_run_start(tmp_path):
    trace = write_trace(tmp_path, lambda events: [{**e, "seq": e["seq"] - 1} for e in events[1:]])
    rejects(block(trace=trace, steps=takes(1, 1, 1, 2, 1, 3, 1, 1, 2)), "the first event must be run.start")


def test_a_stage_needs_a_step_even_in_draft():
    rejects(block(steps=[]), "a stage needs at least one step", draft=True)
    variant = {"id": "x", "label": "X", "steps": []}
    rejects(block(trace=SLUGIFY, steps=takes(*NINE), variants=[variant]),
            "variant 'x': a stage needs at least one step", draft=True)


def test_label_key_must_be_ascii_digits():
    steps = takes(*NINE)
    steps[1]["labels"] = {"²": "window"}
    rejects(block(trace=SLUGIFY, steps=steps), "labels are keyed by an event's seq, not '²'")


def test_trace_seq_must_run_from_one(tmp_path):
    def gap(events):
        events[2]["seq"] = 4
        return events
    rejects(block(trace=write_trace(tmp_path, gap), steps=takes(*NINE)), "line 3 has seq 4, expected 3")


def test_take_after_inline_events():
    steps = [step("first", events=inline_events()[0]), *takes(2, 1, 1, 2, 1, 3, 1, 1, 2)]
    rejects(block(trace=SLUGIFY, steps=steps), "put inline events after the trace's events")


def test_inline_seq_must_continue_from_the_last():
    extra = step("extra", events=[{"seq": 20, "type": "assistant.deliver", "text": "Again"}])
    rejects(block(trace=SLUGIFY, steps=[*takes(*NINE), extra]), "event has seq 20, expected 15")


def test_variant_origin_must_match_the_stage(tmp_path):
    variant = {"id": "x", "label": "X", "trace": write_trace(tmp_path, recorded), "steps": takes(*NINE, prefix="v")}
    rejects(block(trace=SLUGIFY, steps=takes(*NINE), variants=[variant]),
            "variant 'x': its origin 'recorded' differs from the stage's 'hand-written'")


def test_label_for_an_event_outside_the_step():
    steps = takes(*NINE)
    steps[1]["labels"] = {"9": "not here"}
    rejects(block(trace=SLUGIFY, steps=steps), "step 's1': label for event 9, which is not in this step")


def test_value_for_a_metric_that_is_not_custom():
    steps = takes(*NINE)
    steps[1]["values"] = {"model_calls": 3}
    rejects(block(trace=SLUGIFY, steps=steps), "value for 'model_calls', which is not a custom metric of this stage")


def test_duplicate_metric_id():
    metrics = [{"id": "cost", "label": "Cost", "format": "usd"}, {"id": "cost", "label": "Cost", "format": "int"}]
    rejects(block(metrics=metrics, trace=SLUGIFY, steps=takes(*NINE)), "duplicate metric 'cost'")


def test_custom_metric_with_a_built_in_id():
    metrics = [{"id": "tool_calls", "label": "Tools", "format": "int"}]
    rejects(block(metrics=metrics, trace=SLUGIFY, steps=takes(*NINE)),
            "custom metric 'tool_calls' has the id of a built-in metric")


def test_step_id_must_match_the_pattern():
    steps = takes(*NINE)
    steps[0]["id"] = "Bad_Id"
    rejects(block(trace=SLUGIFY, steps=steps), "step 'Bad_Id': id: 'Bad_Id' does not match")


# Strip Board plan Task 1: renderers the runtime lacks, the authored origin, compaction ids.

def test_the_build_accepts_only_the_board():
    assert RENDERERS == ("board",)


def test_build_renderers_match_the_runtime_registry():
    js = (ROOT / "course/src/lesson/stage.js").read_text(encoding="utf-8")
    keys = re.search(r"export const RENDERERS = \{([^}]*)\}", js).group(1)
    assert tuple(re.findall(r"(\w+)\s*:", keys)) == RENDERERS


def test_a_renderer_the_runtime_lacks_is_refused():
    for name in ("graph", "code"):
        rejects(block(renderers=[name], trace=SLUGIFY, steps=takes(*NINE)),
                f"unknown renderer '{name}': the course runtime has board")


def test_origins_include_authored():
    assert ORIGINS == ("hand-written", "recorded", "live", "authored")


def test_inline_only_stage_is_authored():
    st = compile_stage(block(steps=[step(f"s{i}", events=e) for i, e in enumerate(inline_events())]), root=ROOT, draft=True)
    assert st["origin"] == "authored"


def test_a_trace_stage_with_one_inline_step_is_authored():
    extra = step("extra", events=[{"type": "assistant.deliver", "text": "Again"}])
    assert compile_stage(block(trace=SLUGIFY, steps=[*takes(*NINE), extra]), root=ROOT, draft=True)["origin"] == "authored"


def test_an_inline_variant_makes_the_stage_authored():
    variant = {"id": "x", "label": "X", "steps": [step(f"v{i}", events=e) for i, e in enumerate(inline_events())]}
    st = compile_stage(block(trace=SLUGIFY, steps=takes(*NINE), variants=[variant]), root=ROOT)
    assert st["origin"] == "authored"


def test_a_trace_variant_of_an_authored_stage_is_not_a_mismatch(tmp_path):
    steps = [step(f"s{i}", events=e) for i, e in enumerate(inline_events())]
    variant = {"id": "x", "label": "X", "trace": write_trace(tmp_path, recorded), "steps": takes(*NINE, prefix="v")}
    assert compile_stage(block(steps=steps, variants=[variant]), root=ROOT)["origin"] == "authored"


def test_a_trace_only_stage_keeps_the_trace_origin():
    variant = {"id": "missing-file", "label": "The file is missing", "trace": MISSING,
               "steps": takes(2, 1, 1, 2, 1, 3, 4, 2, 2, prefix="v")}
    assert compile_stage(block(trace=SLUGIFY, steps=takes(*NINE), variants=[variant]), root=ROOT)["origin"] == "hand-written"


def compact_stage(replaced, *, variant=False):
    """An inline run of six steps: run.start (e1), user.message (e2), model.response (e3), context.compact (e4),
    assistant.deliver (e5), run.end (e6). With variant=True the same run is a variant of the slugify stage."""
    events = [
        [{"type": "run.start", "system_tokens": 10, "tools_tokens": 0, "capacity": 1000, "origin": "hand-written"}],
        [{"type": "user.message", "text": "Hi", "tokens": 1}],
        [{"type": "model.response", "stop": "end", "text": "Hello", "tool_calls": [], "tokens_out": 2}],
        [{"type": "context.compact", "replaced": replaced, "summary_tokens": 1}],
        [{"type": "assistant.deliver", "text": "Hello"}],
        [{"type": "run.end", "reason": "end", "turns": 1}],
    ]
    steps = [step(f"c{i}", events=e) for i, e in enumerate(events)]
    if variant:
        return block(trace=SLUGIFY, steps=takes(*NINE), variants=[{"id": "x", "label": "X", "steps": steps}])
    return block(steps=steps)


def test_compact_must_replace_blocks_in_the_window():
    for replaced, missing in ((["e2", "e9"], "e9"), (["e1"], "e1"), (["e4"], "e4")):
        rejects(compact_stage(replaced), f"context.compact e4 replaces '{missing}', which is not in the window at that point")
    rejects(compact_stage([]), "context.compact e4 replaces nothing")
    assert compile_stage(compact_stage(["e2", "e3"]), root=ROOT, draft=True)["steps"]


def test_compact_in_a_variant_is_checked_too():
    rejects(compact_stage(["e9"], variant=True),
            "variant 'x': context.compact e4 replaces 'e9', which is not in the window at that point")


def test_a_block_replaced_once_is_gone_for_a_later_compact():
    events = [
        [{"type": "run.start", "system_tokens": 0, "tools_tokens": 0, "capacity": 1000, "origin": "hand-written"}],
        [{"type": "user.message", "text": "Hi", "tokens": 1}],
        [{"type": "context.compact", "replaced": ["e2"], "summary_tokens": 1}],
        [{"type": "context.compact", "replaced": ["e2"], "summary_tokens": 1}],
        [{"type": "assistant.deliver", "text": "Hello"}],
        [{"type": "run.end", "reason": "end", "turns": 1}],
    ]
    rejects(block(steps=[step(f"c{i}", events=e) for i, e in enumerate(events)]),
            "context.compact e4 replaces 'e2', which is not in the window at that point")
    events[3] = [{"type": "context.compact", "replaced": ["e3"], "summary_tokens": 1}]
    assert compile_stage(block(steps=[step(f"c{i}", events=e) for i, e in enumerate(events)]), root=ROOT)["steps"]


# Review of Task 1: the variant-origin check compares the traces' origins, whatever inline steps either run adds.

def test_trace_origins_are_compared_even_when_the_variant_adds_an_inline_step(tmp_path):
    extra = step("v-extra", events=[{"type": "assistant.deliver", "text": "Again"}])
    variant = {"id": "x", "label": "X", "trace": write_trace(tmp_path, recorded),
               "steps": [*takes(*NINE, prefix="v"), extra]}
    rejects(block(trace=SLUGIFY, steps=takes(*NINE), variants=[variant]),
            "variant 'x': its origin 'recorded' differs from the stage's 'hand-written'")


def test_trace_origins_are_compared_even_when_the_stage_adds_an_inline_step(tmp_path):
    extra = step("extra", events=[{"type": "assistant.deliver", "text": "Again"}])
    variant = {"id": "x", "label": "X", "trace": write_trace(tmp_path, recorded), "steps": takes(*NINE, prefix="v")}
    rejects(block(trace=SLUGIFY, steps=[*takes(*NINE), extra], variants=[variant]),
            "variant 'x': its origin 'recorded' differs from the stage's 'hand-written'")


def test_matching_trace_origins_with_an_inline_step_are_authored():
    extra = step("v-extra", events=[{"type": "assistant.deliver", "text": "Again"}])
    variant = {"id": "x", "label": "X", "trace": MISSING,
               "steps": [*takes(2, 1, 1, 2, 1, 3, 4, 2, 2, prefix="v"), extra]}
    assert compile_stage(block(trace=SLUGIFY, steps=takes(*NINE), variants=[variant]), root=ROOT)["origin"] == "authored"
