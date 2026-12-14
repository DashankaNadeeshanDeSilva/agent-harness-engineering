# Syllabus (draft 1, 2026-12-13)

The machine-readable source is `course/syllabus.yaml`. If the two disagree, the YAML is right.

130 lessons in 6 parts and 19 modules. This is the lesson-level draft that goes with
`docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`.

## How to read the tables

- **Tier** places each lesson in the hierarchy.
  - **Core** (64 lessons): the spine. Finishing these means you can build, reason about and run a
    production agent.
  - **Depth** (45): production detail on top of the core.
  - **Specialist** (21): narrow or fast-moving topics, taken as needed.
- **Stage** is the renderer, or pair of renderers, shown in "Watch it run" (design document,
  section 8.3). `code` in this column means the code view is itself the main stage. Every lesson
  with a Build entry also shows code in "Under the hood", whatever its stage.
- **Lab** names the hands-on exercise, if the lesson has one.
- **Build** is the companion-harness stage the lesson contributes to.

Tier, stage and lab assignments are a first pass. They are confirmed module by module when each
module's research brief is written.

Lesson ids are stable: `02.4` is module 02, lesson 4.

## Part 1 · Foundations (12)

### 01 The model call

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 01.1 | Tokens and the context window | Core | window | Text to tokens, with a running count | v0 |
| 01.2 | Messages, roles and the stateless call | Core | sequence | | v0 |
| 01.3 | Tool calls on the wire | Core | sequence + inspector | Same call in three provider dialects | v0 |
| 01.4 | Stop reasons, refusals and truncation | Core | graph (decision) | | v0 |
| 01.5 | Streaming | Depth | timeline | | |
| 01.6 | Thinking, effort and structured output | Depth | sequence + inspector | | |

### 02 The agent loop

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 02.1 | Model, harness, framework and runtime | Core | graph | | |
| 02.2 | From one call to a loop | Core | sequence + window | Step a run and fail a tool | v1 |
| 02.3 | Workflows versus agents: the five patterns | Core | graph | | |
| 02.4 | Stop conditions and budgets | Core | sequence | Turn and token limits | v1 |
| 02.5 | Errors as observations | Core | sequence | | v1 |
| 02.6 | When not to build an agent | Core | chart | | |

## Part 2 · The harness core (24)

### 03 Tools

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 03.1 | Designing tools for a model | Core | sequence + inspector | Pick the better of two tool designs | v2 |
| 03.2 | Schemas, descriptions and strict mode | Core | inspector | | v2 |
| 03.3 | Error messages the model can act on | Core | sequence | | v2 |
| 03.4 | Result size, truncation and pagination | Core | window | Result size against window fill | v2 |
| 03.5 | Parallel tool calls | Depth | timeline | | |
| 03.6 | The core set: read, edit, run, search | Core | sequence + code | | v2 |
| 03.7 | Tool search and deferred loading | Depth | window | Tool count against tokens | |
| 03.8 | Code execution and programmatic tool calling | Depth | sequence + window | | |

### 04 Context engineering

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 04.1 | Anatomy of the window | Core | window | | v3 |
| 04.2 | Assembling the system prompt | Core | window + code | | v3 |
| 04.3 | Instruction files and agent-readable repos | Core | graph + window | | v3 |
| 04.4 | Context rot | Core | chart | Recall against window fill | |
| 04.5 | Compaction | Core | window | Context budget | v3 |
| 04.6 | Clearing old tool results | Depth | window | | |
| 04.7 | Just-in-time retrieval versus RAG | Core | sequence | | |
| 04.8 | Prompt caching and cache-friendly layout | Core | window + chart | Place the cache breakpoints | v3 |
| 04.9 | Isolation through sub-agents | Depth | graph (tree) + window | | |

### 05 Memory, state and planning

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 05.1 | Session transcripts, resume and fork | Core | timeline + code | | v4 |
| 05.2 | File-based memory | Core | sequence + window | | v4 |
| 05.3 | Retrieval-backed memory | Depth | graph | | |
| 05.4 | Layered memory and offline consolidation | Specialist | timeline | | |
| 05.5 | Task lists | Core | sequence | | v4 |
| 05.6 | Plan mode | Depth | graph (decision) | | |
| 05.7 | Verification loops with a separate evaluator | Core | graph | | v4 |

## Part 3 · Extending and composing (24)

### 06 Skills, hooks and plugins

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 06.1 | Progressive disclosure | Core | window | Load on demand against load up front | v5 |
| 06.2 | Skills | Core | sequence + window | | v5 |
| 06.3 | Hooks on the loop | Core | sequence | | v5 |
| 06.4 | Commands and plugins | Depth | graph | | |
| 06.5 | Layered configuration | Depth | graph (decision) | | |

### 07 Protocols

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 07.1 | MCP architecture | Core | graph | | v6 |
| 07.2 | The stateless MCP revision and what it removed | Depth | sequence | | |
| 07.3 | MCP tools, resources and prompts | Core | sequence + inspector | | v6 |
| 07.4 | Authorization for MCP servers | Depth | sequence | | |
| 07.5 | A2A between agents | Depth | sequence | | |
| 07.6 | ACP for editors and AG-UI for front ends | Specialist | sequence | | |
| 07.7 | Agent payments and identity | Specialist | sequence | | |

### 08 Sub-agents and multi-agent systems

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 08.1 | Why split work | Core | graph (tree) + window | | v7 |
| 08.2 | Orchestrator and workers | Core | graph (tree) | | v7 |
| 08.3 | Parallel fan-out | Core | timeline | Token cost against wall-clock time | v7 |
| 08.4 | Handoffs | Depth | sequence | | |
| 08.5 | Teams, shared state and model-written workflows | Specialist | graph | | |
| 08.6 | Briefing and hand-back | Core | inspector + window | | v7 |
| 08.7 | When more agents make it worse | Core | chart | | |

### 09 Acting on the world

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 09.1 | Code execution sandboxes | Core | graph | | |
| 09.2 | Computer use | Depth | sequence | | |
| 09.3 | Browser use | Depth | sequence | | |
| 09.4 | File systems and worktrees | Depth | graph | | |
| 09.5 | Voice and realtime | Specialist | timeline | | |

## Part 4 · Trust (12)

### 10 Permissions and sandboxing

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 10.1 | Permission modes | Core | graph (decision) | | v8 |
| 10.2 | Allow and deny rules | Core | graph (decision) | Write rules and test commands against them | v8 |
| 10.3 | Approval prompts and approval fatigue | Core | sequence | | v8 |
| 10.4 | Classifier-based auto approval | Depth | chart | Catch rate against false blocks | |
| 10.5 | OS sandboxes, containers and microVMs | Core | graph | | v8 |
| 10.6 | Network egress and secrets | Core | graph | | v8 |

### 11 Agent security

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 11.1 | Prompt injection | Core | sequence | | |
| 11.2 | The lethal trifecta | Core | graph | Toggle the three conditions | |
| 11.3 | Exfiltration channels | Depth | graph | | |
| 11.4 | The supply chain for skills, MCP servers and plugins | Depth | graph | | |
| 11.5 | Guardrails | Depth | graph (decision) | | |
| 11.6 | Human in the loop | Core | sequence | | |

## Part 5 · Production (33)

### 12 Evals

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 12.1 | Why agent evals differ | Core | graph | | |
| 12.2 | Building a task suite | Core | code | | v9 |
| 12.3 | Code, model and human graders | Core | graph (decision) | Grade transcripts, then compare with a model grader | v9 |
| 12.4 | Outcome versus trajectory | Depth | timeline | | |
| 12.5 | Variance and repeated runs | Core | chart | Pass rate across repeated runs | v9 |
| 12.6 | Public benchmarks and where they break | Depth | chart | | |
| 12.7 | Simulated users and online metrics | Specialist | sequence | | |
| 12.8 | Eval-driven development | Core | graph | | |

### 13 Observability and debugging

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 13.1 | Traces and spans | Core | timeline | | v9 |
| 13.2 | OpenTelemetry conventions for model calls | Depth | inspector | | v9 |
| 13.3 | Reading a transcript | Core | sequence + ledger | Find the bug in this transcript | |
| 13.4 | Failure taxonomies | Depth | chart | | |
| 13.5 | Replay | Depth | timeline | | |

### 14 Durable runtime

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 14.1 | Long-running, scheduled and always-on agents | Core | timeline | | |
| 14.2 | Checkpoint and resume | Core | timeline | Crash a run mid-tool and resume it | v10 |
| 14.3 | Durable execution engines | Depth | graph + timeline | | |
| 14.4 | Idempotent tools and retries | Core | sequence | Retry with and without an idempotency key | v10 |
| 14.5 | Timeouts and rate limits | Depth | graph (fleet) | | |
| 14.6 | Queues and scheduling | Depth | graph (fleet) | | |
| 14.7 | Streaming to clients | Depth | sequence | | |

### 15 Cost, latency and scale

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 15.1 | Token economics and hard budgets | Core | chart | Cost of a session by turn | v10 |
| 15.2 | Cache economics | Core | chart | Cache hit rate against cost | |
| 15.3 | Model routing and effort | Depth | chart | Cost and latency for a mixed workload | |
| 15.4 | Latency budgets | Depth | timeline | | |
| 15.5 | Concurrency limits | Depth | graph (fleet) | | |
| 15.6 | Multi-tenancy | Specialist | graph | | |

### 16 Shipping and operating

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 16.1 | Hosting: self-run or managed | Core | graph | | v10 |
| 16.2 | Agent identity and delegated authorization | Depth | sequence | | |
| 16.3 | Versioning and rolling out prompts, tools and models | Core | timeline | | |
| 16.4 | Per-model tuning and migrations | Depth | chart | | |
| 16.5 | Removing scaffolding as models improve | Depth | graph | | |
| 16.6 | Harness regressions and incident response | Core | timeline | | |
| 16.7 | Agent UX | Depth | sequence | | |

## Part 6 · The field (25)

Vendors are listed alphabetically inside each lesson. No framework or product is the default.

### 17 Frameworks

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 17.1 | The map: framework, runtime or harness | Core | graph | | |
| 17.2 | Claude Agent SDK and Managed Agents | Specialist | graph + code | | |
| 17.3 | Google ADK | Specialist | graph + code | | |
| 17.4 | LangGraph and Deep Agents | Specialist | graph + code | | |
| 17.5 | Microsoft Agent Framework, CrewAI and Strands | Specialist | graph + code | | |
| 17.6 | OpenAI Agents SDK | Specialist | graph + code | | |
| 17.7 | Pydantic AI | Specialist | graph + code | | |
| 17.8 | Vercel AI SDK and Mastra | Specialist | graph + code | | |
| 17.9 | Durable execution: Temporal and its peers | Specialist | timeline + code | | |
| 17.10 | One agent written in five frameworks | Depth | code | | |

### 18 Harness teardowns

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 18.1 | What eleven production harnesses share | Core | graph | | |
| 18.2 | Claude Code | Specialist | graph | | |
| 18.3 | Codex CLI | Specialist | graph | | |
| 18.4 | Cursor | Specialist | graph | | |
| 18.5 | Gemini CLI | Specialist | graph | | |
| 18.6 | OpenCode and Pi | Specialist | graph | | |
| 18.7 | The 100-line floor: mini-SWE-agent | Depth | code | | |

### 19 Design reviews

Each review runs requirements, harness design, the hard part, evals, then operations.

| Id | Lesson | Tier | Stage | Lab | Build |
|---|---|---|---|---|---|
| 19.1 | A coding agent | Core | graph | | |
| 19.2 | A support agent | Core | graph | | |
| 19.3 | A deep research agent | Depth | graph | | |
| 19.4 | A data analyst agent | Depth | graph | | |
| 19.5 | A browser automation agent | Depth | graph | | |
| 19.6 | An on-call agent | Depth | graph | | |
| 19.7 | A voice agent | Specialist | timeline | | |
| 19.8 | A personal assistant with memory | Depth | graph | | |

## Totals

| Part | Lessons | Core | Depth | Specialist |
|---|---|---|---|---|
| 1 Foundations | 12 | 10 | 2 | 0 |
| 2 The harness core | 24 | 16 | 7 | 1 |
| 3 Extending and composing | 24 | 11 | 9 | 4 |
| 4 Trust | 12 | 8 | 4 | 0 |
| 5 Production | 33 | 15 | 16 | 2 |
| 6 The field | 25 | 4 | 7 | 14 |
| **All** | **130** | **64** | **45** | **21** |

Labs: 23 lessons in this draft. The target is at least 40; more are added as module research
briefs identify topics where changing an input teaches something. Separately, every Core lesson
gets at least one what-if switch on its stage (design document, section 8).

## Companion harness stages

| Stage | Adds | Modules |
|---|---|---|
| v0 | A single model call through a provider adapter | 01 |
| v1 | The loop, one tool, stop conditions | 02 |
| v2 | Real tools: read, edit, run a command, search | 03 |
| v3 | Context management: prompt assembly, compaction, caching | 04 |
| v4 | Transcripts, resume, file memory, task list, verification | 05 |
| v5 | Hooks and skills | 06 |
| v6 | An MCP client | 07 |
| v7 | Sub-agents | 08 |
| v8 | Permissions and a sandbox | 10, 11 |
| v9 | An eval suite and tracing | 12, 13 |
| v10 | Checkpointing, budgets, a deployable service | 14, 15, 16 |
