# designedtoscale.app: reconnaissance report
Recon report, 2026-12-13. Source: https://designedtoscale.app/ (3 free lessons of 40, plus source)

**Bottom line:** it is the same family as Protocol Explorer (one shared isometric SVG stage, step-through), not a simulator. It has no sliders, quizzes, learner-set parameters or learner-triggered failure injection. What it does better is steady-state traffic instead of one-shot packets, a live metrics HUD, a "what changed" diff per step, typed narrative steps, per-step deep links, search and progress.

**Coverage:** only 3 of 40 lessons are free, so I walked those three in the browser rather than 4–5. The other 37 are behind a US$7.99 one-time unlock with Google sign-in; I did not fetch them.

## 1. What it is and site map
"Designed to Scale: System Design in 40 Animated Lessons" is for backend beginners and interview prep. It has nine modules, in 21 languages including right-to-left ones.

- **Core Concepts (free):** The Web Request Lifecycle; Request Latency and System Throughput; Capacity Estimation.
- **System Scaling:** Scaling Up vs Scaling Out; Load Balancing and Health Checks; Stateless Services and Shared State; Caching, Freshness, and Invalidation; CDNs.
- **Data Systems:** Choosing SQL and NoSQL; Database Indexes; Storage Engines and Write Paths; Replication and Failover; Sharding and Hotspots; Consistent Hashing and Virtual Nodes; Generating Unique IDs; The CAP Trade-off; Distributed Consensus and Leader Election; Transactions and Isolation Levels; Object Storage.
- **Service Communication:** API Design with REST, RPC, and GraphQL; Message Queues and Background Workers; Publish/Subscribe and Event Delivery; Real-Time Updates with Polling, SSE, and WebSockets.
- **System Reliability:** Redundancy, Failover, and Recovery; Rate Limiting and Overload Protection; Timeouts, Retries, and Circuit Breakers; Observability.
- **System Architecture:** Monoliths and Microservices; Service Discovery, Registries, and Gateways; Distributed Workflows with Sagas; Batch and Stream Processing.
- **Application Security:** Authentication; Authorization; Encryption in Transit and at Rest.
- **Testing & Delivery:** Testing Strategies; CI/CD and Safer Deployments.
- **Applied System Design:** High-Level and Low-Level Design; case studies for URL Shortener, News Feed, Messaging.
- **Other pages:** /books, /pricing, /about, /contact, /privacy, /terms.

Navigation and state (observed unless noted):
- **Routing:** `#/<lesson-id>/<step>`, so every step is a deep link. A locked route bounces back to a free lesson and requests the upgrade dialog.
- **Sidebar:** a module tree with per-module counts and a "Progress n/40" panel.
- **Progress:** a lesson is marked done simply by reaching its last step. Progress, recents, last position and theme live in localStorage.
- **Search (⌘K or /):** indexes lessons, individual steps and highlighted glossary terms; when empty it shows "Continue at step N". Results open at the step's deep link.

## 2. Lesson anatomy
- **Header:** breadcrumb (module / lesson n of m), title, chips for minutes, level and step count, one-line summary.
- **Stage (centre):** metric chips top-left, tools top-right (fit, replay step, pause, fullscreen), packet legend bottom-left.
- **Timeline (below):** named, clickable step dots, e.g. "Hockey stick", "Fan-out".
- **Guide panel (right):** "Step n / N", a chapter tag, title, two short paragraphs with highlighted terms, one callout (Key idea / Good to know / Watch out), a "What changed" list, Back and "Next: <step name>" buttons, key hints.
- **"You'll learn" checklist:** goals auto-tick as you reach the mapped step; it is passive.
- **Below the app:** a static overview, FAQ and outline for SEO.

The free lessons run 9–10 steps and 8–10 minutes each. The last step is a recap that names the next lesson.

## 3. Animation and interaction patterns
1. **Ambient traffic flows.** Each step declares flows with a rate, and packets spawn continuously along links. Raising load visibly densifies the stream (1,000 users at 10% busy up to 9,600 at 96%). This teaches rates, saturation and queueing, which a single scripted packet cannot.
2. **Scene diffing.** Each step is a full declarative scene; the engine tweens the difference. New nodes drop in staggered, removed ones lift out, moved ones slide, and the camera is framed once per lesson so the layout stays stable.
3. **Metrics HUD.** Chips count up to authored per-step values and flag which ones changed (lesson 2: p50, p99, throughput, utilization). Capacity Estimation starts every chip at "?" and fills them in as each estimate is derived.
4. **"What changed" diff.** Lines marked + / ~ / − such as "Utilization 70% → 35%" and "Queue gone".
5. **State on the nodes.** A gauge pill on each server goes green to red, the block heats and glows, tags such as "cached · 5 min" appear; the source also has a "DOWN" state.
6. **Packet vocabulary.** Shape and colour encode kind: request, response, handshake, slow request, waiting in queue, heavy or batched squares, and an × burst for a failed request.
7. **Docked calculation panels.** Cards on the stage show worked sums ("Where the time went", "Percentiles", "Hot data in RAM").
8. **Hockey-stick chart panel.** A latency-versus-utilization curve whose marker moves per step (35%, 70%, 96%). This is the only chart I saw.
9. **Authored what-ifs.** Steps such as "Case: one slow query", "Case: a user in Sydney" and "Add capacity" replace learner controls.
10. **Learner controls.** Arrow keys step, R replays, Space pauses, 0 fits; double-click zooms and drag pans (I operated all of these). There is no speed control and nothing to click on a node.

From source only: flows can route round-robin or by weights, fan out to all routes, hold packets at a node, and fail on a link with a set probability.

## 4. Visual design
- **Theme:** warm paper (#f4ebe0) in light, charcoal (#211e1a) in dark, with a circular reveal on switching.
- **Typography:** JetBrains Mono for everything.
- **Stage:** chunky dark-outlined isometric blocks on a faint grid, 3D glyphs (laptop, server stack, database cylinder, globe), avatar crowds on a platform, dashed zones such as "Web tier · 10 servers".
- **Colour as meaning:** chapter tags (Problem red, Solution green, Technique blue, Trade-off amber, Insight violet), a colour per module, and packet and gauge colours as above.
- **Density and pacing:** low density with one idea per step; calm ambient motion, with tweened transitions between steps.

## 5. Tech stack
| Item | Status |
|---|---|
| Astro static shell (`/_astro/` assets) | Verified |
| One ~200 KB vanilla JS module, no React/Vue/Svelte/GSAP/D3 strings | Verified |
| Single inline SVG in layers (floor, links, packets, entities, overlay) | Verified |
| Packets moved by requestAnimationFrame along SVG paths (`getPointAtLength`); pan/zoom via viewBox | Verified |
| Canvas used only to measure text | Verified |
| CSS keyframes for the guide panel; View Transitions API for the theme switch | Verified |
| localStorage keys under `sdt:` (done, last, recent, theme, progressOpen) | Verified |
| Per-locale lazy-loaded translation modules | Verified |
| Paid lessons fetched as JSON from `/pro-lessons/<id>.json` after a session check | Verified in source |
| Read-aloud (speechSynthesis) code present but flagged off | Verified in source |
| Paid lessons use the same engine and patterns (they are data, not code) | Inferred |

## 6. Assessment
**What makes it effective:**
- Steady-state traffic lets you see rates and saturation.
- The HUD plus "what changed" ties every visual change to a number.
- Each lesson is a Problem → Technique → Solution → Trade-off story around one concrete scenario with consistent arithmetic.
- The stage stays spatially stable while the system grows.
- Named steps, deep links and step-level search make it easy to return to.
- The whole course is data-driven, which is how it reaches 40 lessons in 21 languages.

**Where it is weak:**
- The learner is passive: no parameters, no prediction prompts, no quizzes.
- Metrics are authored constants and the animation is illustrative, not a model.
- Completion means reaching the last step.
- Nodes cannot be inspected and there is no event log, so it is thinner than Protocol Explorer on message contents.

**What transfers to agent topics:**
- **Agent loop:** a looping flow of model → tool → model, with HUD chips for turns, tokens, cost and latency.
- **Context window and compaction:** the gauge pill and heat on a block as context fill, climbing to red, then a "Solution" step where compaction drops it; "what changed" shows what was summarised away.
- **Permission flows:** weighted routes for allow / ask / deny branches, with × bursts for denials.
- **Multi-agent fan-out:** lesson 2's "One request, many servers" step is nearly a template (wait for the slowest; 1 − 0.99¹⁰⁰ ≈ 63%).
- **Retries and durable execution:** failed-packet bursts, held packets and "DOWN" nodes, with "Case:" steps as authored failure injection.
- **Cost/latency trade-offs:** the capacity-estimation HUD that starts as "?", docked sum panels, the batching trade-off step, and the hockey-stick marker chart.

The clearest way to beat it is to make the HUD inputs learner-adjustable.

## Provenance and caveats
- **Observed in browser:** the three free lessons, all stage controls, search, the theme switch, the locked-route redirect, and the upgrade dialog's text.
- **From source only:** the full lesson list, flow routing options, tween logic, and the paywall and JSON loading.
- **Blocked reads:** the output filter blocked four of my DOM reads; I did not retry them. That cost the HUD state at request-lifecycle steps 2–3 and at napkin-math step 4, and the recap step of lesson 2 (seen only as a search-result snippet).
- **Screenshots:** five taken.
