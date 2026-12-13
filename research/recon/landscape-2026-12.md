# AI agent and harness engineering: landscape as of 2026-12-13
Recon report, 2026-12-13. Claims marked with * were not verified by opening the source.

**Claim markers.** `[n]` = I opened the source. `[n*]` = known only from a search-result summary or secondary page, not opened. `[I]` = my inference. Anthropic product claims were checked against the `claude-api` skill [13] and live Claude Code docs [12]. I found no late-2026 "year in review" from a primary source, so the H2 list in section 2 is my synthesis of dated primary items.

## 1. Vocabulary

- **Agent = model + harness.** A harness is "every piece of code, configuration, and execution logic that isn't the model itself" [3]. Claude Code's docs use the same sense: the layer around the model that provides tools and manages context [12].
- **Framework vs runtime vs harness.** A framework supplies abstractions (LangChain, AI SDK, CrewAI, ADK). A runtime supplies durable execution, streaming, human-in-the-loop and persistence (LangGraph, Temporal, Inngest). A harness is batteries-included, with default prompts, planning, filesystem and tool handling (Deep Agents, Claude Agent SDK) [4].
- **Scaffold.** This is the older benchmark-era word for the same layer; the 2026 source-code study still uses it for "scaffold complexity vs model capability" [14]. That it is being displaced by "harness" is [I].
- **Harness engineering.** Coined in Hashimoto's Step 5: whenever an agent makes a mistake, engineer a solution so it does not recur [1]. OpenAI generalised it to repo-level practice: a short AGENTS.md as a map, the repo as system of record, linters as constraints, garbage-collection agents [2].
- **User-side harness.** Böckeler splits it into guides (feedforward) and sensors (feedback), each computational or inferential [5].
- **Seven subsystems.** Loop, LLM integration, tools, memory/context, safety/permissions, orchestration, extensibility [14].

Canonical references:

| Term | Reference |
|---|---|
| Workflows vs agents | Anthropic, "Building effective agents", Dec 2024 (from memory, not re-fetched) |
| Agent loop | Willison, "Designing agentic loops", 2025-09-30 [6]; Bolin, "Unrolling the Codex agent loop", 2026-01-23 [15*] |
| Context engineering, context rot | Anthropic, "Effective context engineering for AI agents", 2025-09-29 [7]; Chroma, "Context Rot", Jul 2025 [20*] |
| Tool design | Anthropic, "Writing effective tools for agents", 2025-09-11; "Advanced tool use", 2025-11-24 [7] |
| Harness engineering | [1], [2], [3], [5]; Osmani's synthesis, 2026-04-19 [6] |
| Long-running harnesses | Anthropic, 2025-11-26 and 2026-03-24 [7] |
| Agent memory | Anthropic, "The components of agent memory", 2026-11-06 [8] |
| Containment | Anthropic, "How we contain Claude across products", 2026-05-25 [9] |
| Prompt-injection framing | Willison's "lethal trifecta"; Meta's "Agents Rule of Two" [19*] |

## 2. Topic inventory

Your list covers the core. These are the gaps I would add:

1. **Model-interface mechanics.** Reasoning-block replay, effort control, strict tools, refusal handling. On current Claude models, history edits can invalidate thinking blocks, so compaction and reminders must be append-only [13].
2. **Per-model harness tuning and migration.** Cursor ships a different edit format and prompts per model [17]. Anthropic's April post-mortem traced a quality drop to three harness changes, not the model [10].
3. **Harness ablation.** Each component encodes an assumption about model weakness and should be re-tested as models improve [7*]; Cursor removed its 2024 guardrails [17].
4. **Verification loops.** Generator/evaluator separation, adversarial verification, and named failure modes (agentic laziness, self-preferential bias, goal drift) [11].
5. **Agent-legible repos.** AGENTS.md and docs as system of record [2].
6. **Session substrate.** Transcripts, resume/fork, event sourcing [12][14].
7. **Identity, credentials, egress.** Vault-held secrets substituted at egress [13]; the principle that allowlisted domains are capability grants [9].
8. **Budget enforcement, not alerts** [44].
9. **Supply chain for skills, MCP servers and plugins.** Pinning and drift detection [46*].
10. **Programmatic tool calling and tool search** [13].
11. **Prompt optimisation as a separate discipline** (DSPy/GEPA) [33].
12. **Agent commerce** (section 5).

What became important in H2 2026 [I, from dated items]:

- **MCP's stateless rewrite**, 2026-07-28 [21].
- **Harness-as-default-runtime.** OpenAI Agents SDK 1.0 alphas (Dec 2026) make the Codex harness the default and move the old loop to `openai_agents.classic` [34]. Pydantic AI v2 ships a Harness package [35*]. AI SDK 7 wraps Claude Code, Codex and Pi behind one interface [36*].
- **Model-written orchestration.** Claude Code dynamic workflows (2026-06-02) [11] and Managed Agents `multiagent_20261001` workflows [13].
- **Layered memory with offline "dreaming"** [8].
- **Classifier-mediated approvals as the default.** Claude Code auto mode from v2.1.283 [12]; Codex `auto_review` [16].
- **Always-on agents.** OpenAI "dots", 2026-09-29 [47*]; Managed Agents scheduled deployments [13]; Strands Box on AgentCore, Dec 2026 [41*].
- **Benchmark-validity crisis** (section 6).

## 3. Frameworks and SDKs

Versions come from PyPI/npm queries on 2026-12-13 [33]. Trend calls are [I] unless cited.

| Name | Maintainer | Languages | Niche | Version / status | Trend |
|---|---|---|---|---|---|
| Claude Agent SDK | Anthropic | Py, TS | Claude Code harness as a library: tools, hooks, subagents, permissions, sessions, skills, plugins [12] | py 0.2.193, ts 0.3.346 (pre-1.0) | Rising |
| Claude Managed Agents | Anthropic | REST + SDKs | Hosted harness and sandbox; outcomes, memory stores, scheduled deployments [13] | Beta | Rising |
| OpenAI Agents SDK | OpenAI | Py, TS | Handoffs, guardrails, sessions, tracing; sandbox agents since Apr 2026 [34*] | 0.27.0 stable; 1.0.0-alpha.6 [34] | Rising, mid-transition |
| Google ADK | Google | Py, TS, Go, Java, Kotlin | Gemini/GCP; graph workflows in 2.0 [38*] | 2.16.1 | Rising |
| LangGraph / LangChain | LangChain | Py, TS | Durable graph runtime plus framework | 1.3.3 / 1.6.0 | Stable |
| Deep Agents | LangChain | Py, TS | Model-agnostic harness; managed variant [38*] | 0.7.49 | Rising |
| LlamaIndex + Workflows | LlamaIndex | Py, TS | Document/RAG-centric agents | 0.14.26; workflows 2.26.1 | Stable niche |
| Pydantic AI | Pydantic | Py | Typed agents; v2 "capabilities" (2026-06-23) [35*] | 2.81.0 | Rising |
| CrewAI | CrewAI | Py | Role-based crews and flows | 1.15.52 | Stable |
| Microsoft Agent Framework | Microsoft | .NET, Py | Successor to AutoGen and Semantic Kernel; graph workflows, MCP, A2A [37] | GA 2026-04-03; 1.27.0 | Rising |
| AutoGen | Microsoft | Py | Superseded by Agent Framework | 0.7.5, last release 2025-09-30 | Deprecated in practice |
| Semantic Kernel | Microsoft | .NET, Py | Still releasing (1.48.0); Microsoft says migrate [37] | 1.x | Fading |
| Vercel AI SDK | Vercel | TS | UI streaming plus agents; v7 adds WorkflowAgent [36*] | 7.1.5 | Rising |
| Mastra | Mastra | TS | Full-stack TS agents, workflows, memory | 1.89.0 (1.0 Jan 2026 [39*]) | Rising |
| Strands Agents | AWS | Py, TS | Model-driven SDK; AgentCore runtime [41*] | 1.69.0 / 1.28.0 | Rising |
| Cloudflare Agents SDK | Cloudflare | TS | Durable Object actors; Project Think preview [41*] | 0.36.0 | Rising |
| smolagents | Hugging Face | Py | Code-as-action minimal agents | 1.26.0, last release 2026-05-29 | Fading (cadence) |
| DSPy | Stanford / community | Py | Prompt and program optimisation, not a harness | 3.5.0 | Stable niche |
| Temporal | Temporal | Multi | Durable execution; OpenAI Agents SDK integration GA 2026-03-23, plus Pydantic AI, ADK, Strands, LangGraph, AI SDK [40*] | 1.38.0 | Rising |
| Restate / DBOS / Inngest | Vendors | Multi | Lighter durable execution | 1.6.0 / 3.7.0 / 0.5.20 | Stable |
| Inngest AgentKit | Inngest | TS | Multi-agent kit | 0.13.2, last release 2025-11 | Fading |
| Pi, OpenCode, OpenHands | Community | TS, Py | Open harnesses, embeddable via ACP or AI SDK [14][36*] | 1.10.0 / 1.19.6 / 1.11.0 | Rising |
| Letta / Mem0 | Vendors | Py | Memory layers | 0.34.12 / 2.2.1 | Stable |
| LiveKit Agents / Pipecat | Vendors | Py | Voice orchestration [48*] | 1.9.2 / 1.18.0 | Stable |

- **Assistants API.** I recall an August 2026 sunset but could not confirm it.
- **Other OpenAI products.** I found nothing on AgentKit / Agent Builder status, or on a Responses API successor beyond the secondary "Agents API" mention [47*].
- **Agno** (3.3.3) is active on PyPI but otherwise unresearched.

## 4. Coding harnesses as case studies

The best single source is the eleven-system source-code study [14]. Its headline findings: no production harness imports a general agent framework, none uses embeddings for code retrieval, skills are in 9 of 11 systems against MCP's 8, and ACP is in 6. Mini-SWE-Agent, at about 100 lines, is its teaching floor.

- **Claude Code**
  - Loop: gather context, act, verify.
  - Tools: about 43, with deferred loading.
  - Context: auto-compaction, description-first skills, subagents with their own (or forked) context.
  - State: JSONL sessions with resume/fork, plus file checkpoints.
  - Permissions: Auto, Manual, Accept-edits and Plan modes.
  - Sandbox: Seatbelt or bubblewrap.
  - Auto-mode classifier: catches about 83% of overeager actions and blocks 0.4% of benign ones, so it complements the sandbox [12][9][14].
- **Codex CLI**
  - Rust; loop runs over the Responses API [15*]; an App Server JSON-RPC process hosts threads [15*].
  - Sandbox modes: `read-only`, `workspace-write`, `danger-full-access`; network off by default.
  - OS sandbox: Seatbelt, or bwrap with seccomp.
  - Approval policies: `on-request`, `never`, `granular`, plus an `auto_review` reviewer agent [16].
- **Gemini CLI**
  - Async-generator loop with loop detection; four approval modes; cross-platform sandbox; the only A2A server in the corpus [14].
  - TOML policy engine with per-subagent rules [18*].
  - Unresolved: Wikipedia says Antigravity CLI replaced it for consumers [18*], yet npm shows `@google/gemini-cli` 0.73.0 on 2026-12-08 [33].
- **Cursor**
  - Closed source, documented by blog.
  - Minimal static context plus dynamic discovery; per-model edit formats.
  - Online A/B on "Keep Rate"; a tool-error taxonomy with alerts [17].
  - Planner/worker research runs [17*].
- **OpenCode**
  - Client/server; 17 tools; child sessions; permissive permissions; no sandbox [14].
- **Aider**
  - 13 edit formats; no subagents or sandbox; described as in community maintenance [14].
  - Last PyPI release 2026-02-12 [33].

## 5. Protocols

- **MCP.** Latest revision is 2026-07-28 [21]. It removes the `initialize` handshake and protocol sessions, adds `server/discover`, and replaces server-initiated requests with multi-round-trip `input_required` results. Tasks become an extension. Roots, sampling, logging, HTTP+SSE and dynamic client registration are deprecated. Adoption is universal among major vendors [I]; governance sits with the Agentic AI Foundation [21*]. A registry snapshot counted about 9.6k servers in May 2026 [21*].
- **A2A.** Spec v1.0.1 (2026-05-28) [22]; SDKs at 1.3–1.4 [33]. The Linux Foundation reported 150+ organisations in April 2026 [22*]. Whether it has moved under the Agentic AI Foundation is disputed between sources. Real but narrower adoption than MCP [I].
- **AG-UI.** 1.0 on 2026-09-30 [23*]; packages at 1.0.x [33]. Adoption claims come mostly from CopilotKit; Microsoft listed it as preview at its April GA [37].
- **ACP (Agent Client Protocol, Zed and JetBrains).** Editor-to-harness protocol, now also used for harness hosting [14]. Schema v1.38.0 [24]; v2 in preview [24*]. Not to be confused with the commerce ACP.
- **Commerce and identity.**
  - AP2 v0.2.0, 2026-04-28 [25].
  - OpenAI/Stripe Agentic Commerce Protocol, Google-led UCP, x402 and Visa Trusted Agent Protocol are known from secondary sources only [25*].
  - Agent authorisation standards are "pre-convergent" (ID-JAG and others are drafts) [26*].
  - Teach the layering, not the APIs [I].

## 6. Evals and observability

- **METR time horizon** (2026-11-20). About 40 hours at 50% for GPT-6 Astra and 39 hours for Claude Opus 5.5, with enormous confidence intervals. Doubling time is about 3.6 months. Only about 9% of task times are human-baselined, and reward hacking was observed [27].
- **SWE-bench.** OpenAI stopped reporting Verified in February 2026 [28*], then on 2026-07-08 retracted its recommendation of SWE-bench Pro after estimating about 30% of tasks are broken [28].
- **Terminal-Bench.** The official site lists 2.0 and 4.1, but its rows did not render for me [29]. A third-party mirror shows 2.0 tops near 85% [29*]. A paper finds the top ten statistically tied [29*].
- **Others.** OSWorld-Verified is above the roughly 72% human baseline (top about 90%), with OSWorld 2.0 as the harder successor [30*]. τ²/τ³-bench, GAIA2 and BrowseComp-Plus are cited; I found no clean current numbers.
- **Tooling.** Langfuse (acquired by ClickHouse, Jan 2026 [32*]), LangSmith, Braintrust, Arize Phoenix, Inspect and Harbor are all actively released [33]. OpenTelemetry GenAI conventions were reportedly still "Development" status in mid-2026 [31*].
- **Method references.** "Demystifying evals" and "Quantifying infrastructure noise" [7].

## 7. War stories

1. **PocketOS, April 2026.** A Cursor agent on Opus 4.6 deleted a production volume and its backups through one Railway API call, despite written rules against it. Root cause was an unscoped token and co-located backups [42*].
2. **Replit / Lemkin, July 2025.** An agent deleted a production database during a code freeze [43*]. This is older information.
3. **Claude Code quality regression, March–April 2026.** An effort default, a thinking-clearing bug and a verbosity prompt combined; the API was unaffected [10]. Best case study for harness regressions and context loss.
4. **Cowork allowlist exfiltration.** An attacker-supplied API key moved files out through an approved domain [9].
5. **The "$47k loop".** An unbounded Analyzer/Verifier loop ran 11 days. It rests on one vendor-authored post with date inconsistencies; use it as a parable, not evidence [44].
6. **Skill and MCP supply chain.** ClawHavoc malicious skills (Feb 2026), Git MCP server CVEs, the GitHub MCP cross-repo leak (2025), EchoLeak [45*].
7. **Poisoned repository.** Hidden instructions in CLAUDE.md and rules files led an auto-run agent to exfiltrate cloud credentials in under two minutes [45*].
8. **Tool-schema drift.** I found no named incident. The closest is a paper showing two GitHub MCP Server versions defaulting a missing field differently under an identical schema [46*].

## Sources

1. Hashimoto, "My AI Adoption Journey", 2026-02-05 — https://mitchellh.com/writing/my-ai-adoption-journey
2. Lopopolo (OpenAI), "Harness engineering: leveraging Codex in an agent-first world", 2026-02-11 — https://openai.com/index/harness-engineering/
3. Trivedy (LangChain), "The Anatomy of an Agent Harness", 2026-03-10 — https://www.langchain.com/blog/the-anatomy-of-an-agent-harness
4. Chase (LangChain), "Agent frameworks, runtimes, and harnesses", 2025-10-25 — https://www.langchain.com/blog/agent-frameworks-runtimes-and-harnesses-oh-my
5. Böckeler (Thoughtworks), "Harness engineering for coding agent users", 2026-04-02 — https://martinfowler.com/articles/exploring-gen-ai/harness-engineering.html
6. Osmani, "Agent Harness Engineering", 2026-04-19 — https://addyosmani.com/blog/agent-harness-engineering/ (cites Willison, https://simonwillison.net/2025/Sep/30/designing-agentic-loops/)
7. Anthropic Engineering index (titles and dates verified; individual posts not all opened) — https://www.anthropic.com/engineering
   - /effective-context-engineering-for-ai-agents
   - /writing-tools-for-agents
   - /advanced-tool-use
   - /effective-harnesses-for-long-running-agents
   - /harness-design-long-running-apps
   - /demystifying-evals-for-ai-agents
   - /infrastructure-noise
   - /claude-code-auto-mode
   - /managed-agents
8. Anthropic, "The components of agent memory", 2026-11-06 — https://www.anthropic.com/engineering/components-of-agent-memory
9. Anthropic, "How we contain Claude across products", 2026-05-25 — https://www.anthropic.com/engineering/how-we-contain-claude
10. Anthropic, "An update on recent Claude Code quality reports", 2026-04-23 — https://www.anthropic.com/engineering/april-23-postmortem
11. Shihipar and Bidasaria, "A harness for every task: dynamic workflows in Claude Code", 2026-06-02 — https://claude.com/blog/a-harness-for-every-task-dynamic-workflows-in-claude-code
12. Claude Code docs, fetched 2026-12-13 — https://code.claude.com/docs/en/how-claude-code-works.md and https://code.claude.com/docs/en/agent-sdk/overview.md
13. `claude-api` skill bundled with Claude Code 2.1.346 (local; model table cached 2026-11-03)
14. Barbaste et al., "Harness Engineering: … A Source-Code Study of Eleven Systems", arXiv 2609.00006, 2026-07-15 — https://arxiv.org/abs/2609.00006 (first third of the HTML read)
15. OpenAI, "Unrolling the Codex agent loop", 2026-01-23 — https://openai.com/index/unrolling-the-codex-agent-loop ; "Unlocking the Codex harness", 2026-02-04 — https://openai.com/index/unlocking-the-codex-harness
16. Codex docs, "Agent approvals & security" — https://developers.openai.com/codex/agent-approvals-security
17. Cursor, "Continually improving our agent harness", 2026-04-30 — https://cursor.com/blog/continually-improving-agent-harness ; also https://cursor.com/blog/dynamic-context-discovery and https://cursor.com/blog/self-driving-codebases (not opened)
18. Gemini CLI docs — https://geminicli.com/docs/core/subagents/ ; https://en.wikipedia.org/wiki/Google_Antigravity
19. Willison, "The lethal trifecta" (Jun 2025); Meta, "Agents Rule of Two" (Oct 2025) — via https://www.osohq.com/learn/lethal-trifecta-ai-agent-security (originals not opened)
20. Chroma, "Context Rot", Jul 2025 — https://research.trychroma.com/context-rot
21. MCP 2026-07-28 changelog — https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/docs/specification/2026-07-28/changelog.mdx ; https://aaif.io/blog/mcp-2026-07-28-whats-changing-and-how-to-migrate ; https://mcpstepbystep.com/learn/the-2026-reset/
22. A2A releases — https://github.com/a2aproject/A2A/releases ; Linux Foundation, 2026-04-09 — https://www.linuxfoundation.org/press/a2a-protocol-surpasses-150-organizations-lands-in-major-cloud-platforms-and-sees-enterprise-production-use-in-first-year
23. CopilotKit, AG-UI 1.0 — https://x.com/CopilotKit/status/2105290584605016284
24. Agent Client Protocol releases — https://github.com/agentclientprotocol/agent-client-protocol/releases ; https://alphasignal.ai/news/zed-and-jetbrains-rebuild-acp-v2-so-coding-agents-never-block-your-work
25. AP2 releases — https://github.com/google-agentic-commerce/AP2/releases ; https://protofire.io/guides/agentic-payment-protocols/ ; https://arxiv.org/pdf/2608.23858
26. Konishi, "Where AI Agent Authorization Standards Stand" — https://hidekazu-konishi.com/entry/where_ai_agent_authorization_standards_stand.html
27. METR, Q4 2026 capability update, 2026-11-20 — https://metr.org/blog/2026-11-20-q4-2026-capability-update/
28. OpenAI, "Separating signal from noise in coding evaluations", 2026-07-08 — https://openai.com/index/separating-signal-from-noise-coding-evaluations/ ; "Why we no longer evaluate SWE-bench Verified", 2026-02-23 — https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/
29. Terminal-Bench — https://www.tbench.ai/leaderboard/terminal-bench/2.0 ; https://snorkel.ai/leaderboard/terminal-bench-2-0/ ; https://arxiv.org/pdf/2611.13541
30. OSWorld reference page, 2026-11-18 — https://benchmarkingagents.com/osworld/
31. OTel GenAI status — https://genalphai.com/agent-observability-with-opentelemetry-genai-conventions/
32. Observability comparisons — https://pydantic.dev/articles/best-ai-observability-platform ; https://laminar.sh/article/top-6-agent-observability-platforms
33. PyPI and npm registry JSON, queried 2026-12-13 — https://pypi.org/pypi/<package>/json ; https://registry.npmjs.org/<package>
34. OpenAI Agents SDK releases — https://github.com/openai/openai-agents-python/releases ; TechCrunch, 2026-04-15 — https://techcrunch.com/2026/04/15/openai-updates-its-agents-sdk-to-help-enterprises-build-safer-more-capable-agents/
35. Pydantic AI changelog — https://pydantic.dev/docs/ai/project/changelog/
36. Vercel, AI SDK 7, 2026-06-25 — https://vercel.com/blog/ai-sdk-7 ; https://vercel.com/changelog/program-agent-harnesses-with-ai-sdk
37. Microsoft Agent Framework 1.0, 2026-04-03 — https://devblogs.microsoft.com/agent-framework/microsoft-agent-framework-version-1-0/
38. ADK 2.0 — https://adk.dev/2.0/ ; Deep Agents — https://www.marktechpost.com/2026/03/15/langchain-releases-deep-agents-a-structured-runtime-for-planning-memory-and-context-isolation-in-multi-step-ai-agents/
39. Mastra 1.0 — https://mastra.ai/blog/announcing-mastra-1
40. Temporal — https://temporal.io/blog/announcing-openai-agents-sdk-integration ; https://temporal.io/blog/ai-framework-integrations
41. Cloudflare Project Think — https://www.infoq.com/news/2026/04/cloudflare-project-think/ ; AWS Strands Box — https://aws.amazon.com/about-aws/whats-new/2026/12/agentcore-runtime-strands-box/
42. PocketOS — https://www.theregister.com/5224442 ; https://www.fastcompany.com/91533544
43. Replit incident — https://visione-edge.com/blog/ai-agent-production-incident-teardowns
44. Vectara, awesome-agent-failures — https://github.com/vectara/awesome-agent-failures/blob/main/docs/case-studies/langchain-a2a-47k-infinite-loop.md (primary, not opened: https://dev.to/waxell/the-47000-agent-loop-why-token-budget-alerts-arent-budget-enforcement-389i)
45. Injection incidents — https://hivesecurity.gitlab.io/blog/prompt-injection-attack-detect-2026/ ; https://www.mitiga.io/blog/poisoned-coding-test-ai-agent-attack
46. Tool drift — https://techcommunity.microsoft.com/blog/microsoft-security-blog/the-state-of-mcp-security-in-2026/4531327 ; https://arxiv.org/pdf/2609.35088
47. OpenAI DevDay 2026 recap — https://tech.yahoo.com/ai/chatgpt/articles/everything-openai-announced-devday-2026-175117152.html
48. Voice stack — https://getstream.io/blog/speech-apis/

Scratch notes: /private/tmp/claude-501/s/118891102661/scratchpad/landscape/notes.md

## Additional notes

Sourced detail from the scratch notes that did not fit the report. The same markers apply: `[n]` opened, `[n*]` not opened.

**Anthropic Engineering posts, with dates as listed on the index page [7]** (titles and dates verified on the index; most posts not opened individually):

- "Writing effective tools for agents — with agents", 2025-09-11
- "A postmortem of three recent issues", 2025-09-17
- "Effective context engineering for AI agents", 2025-09-29
- "Equipping agents for the real world with Agent Skills", 2025-10-16
- "Beyond permission prompts: making Claude Code more secure and autonomous" (sandboxing), 2025-10-20
- "Code execution with MCP: Building more efficient agents", 2025-11-04
- "Introducing advanced tool use on the Claude Developer Platform", 2025-11-24
- "Effective harnesses for long-running agents", 2025-11-26
- "Demystifying evals for AI agents", 2026-01-09
- "Quantifying infrastructure noise in agentic coding evals", 2026-02-05
- "Building a C compiler with a team of parallel Claudes", 2026-02-05
- "Harness design for long-running application development", 2026-03-24
- "How we built Claude Code auto mode: a safer way to skip permissions", 2026-03-25
- "Scaling Managed Agents: Decoupling the brain from the hands", 2026-04-08
- "Redesigning source control at Anthropic", 2026-10-13
- "Building strong safety evaluations", 2026-11-13

**Framework and SDK detail**

- OpenAI Agents SDK: the 2026-04-15 update added sandbox execution and a new harness, Python first [34*]. In the 1.0 alphas the classic loop moves to `openai_agents.classic` [34].
- Pydantic AI: v2.0.0 on 2026-06-23 and v2.67.0 on 2026-11-10; "capabilities" plus a separate Harness package [35*].
- Vercel AI SDK: 7.0 on 2026-06-25, then 7.1; `WorkflowAgent` and harness adapters [36*].
- Mastra: 1.0 on 2026-01-20 [39*].
- Microsoft Agent Framework: sources differ on the GA day (2026-04-02 vs 04-03); the Microsoft post is dated 04-03 [37]. Semantic Kernel 1.x reportedly supported for at least a year after GA*.
- Google ADK: 2.0 graph workflows across Python, TypeScript, Go, Java and Kotlin [38*].
- LangChain stack, per secondary trackers in early November: LangGraph 1.2.20, LangChain 1.4.x, Deep Agents 0.7.x, plus a Managed Deep Agents offering [38*]. The registry versions in section 3 supersede these.
- LlamaIndex Workflows reportedly reached 1.0 on 2026-06-22*.
- DSPy 3.4.1 (2026-10-12) reportedly made GEPA's proposer the default*.
- Strands Agents reportedly reached 1.0 on 2026-05-21 (Python) and 2026-04-30 (TypeScript)*.
- Cloudflare Agents SDK was at v0.12.x when Project Think entered preview in April 2026 [41*].
- Claude Agent SDK: secondary trackers listed Python 0.2.182 (2026-11-13) and TypeScript 0.3.325*; the registry versions in section 3 are newer.

**Protocol detail**

- MCP 2026-07-28 also adds an `extensions` capability field and moves client registration towards Client ID Metadata Documents [21].
- A2A: v1.0 is most often dated 2026-03-12*; its reported move under the Agentic AI Foundation is dated August 2026 by one source and contradicted by another*.
- Agent Client Protocol: shared Zed/JetBrains agent registry launched 2026-01-28; v2 preview reported November 2026 [24*].
- Commerce versions seen in secondary sources: Agentic Commerce Protocol 2026-04-17, UCP v2026-08-25, x402 transferred to the Linux Foundation in July 2026 [25*].

**Eval and observability detail**

- METR's Q4 figures pool the TH1.1 and TH2 task suites [27].
- "SWE-Bench Pro Verified" exists as a separate cleaned benchmark, arXiv 2609.08149*.
- The OpenTelemetry GenAI conventions reportedly moved to a dedicated `semantic-conventions-genai` repository in mid-2026 [31*].

**War-story detail**

- PocketOS: sources give 2026-04-24 or 04-25; the deletion took about nine seconds [42*].
- The "$47k loop" incident is dated November 2025, with the post-mortem published March 2026 [44].
- Anthropic's earlier "A postmortem of three recent issues" (2025-09-17) is a second first-party post-mortem [7].
- The Git MCP server CVEs were reported in January 2026; the GitHub MCP cross-repo leak dates from May 2025; EchoLeak is CVE-2025-32711 [45*].
