# System design course: structure and conventions

Recon report, 2026-12-13. Source: the owner's system design course artifact, https://claude.ai/artifact/51S96rxmSMhWTByjMkDZyv

Read through the artifact route (no fallback needed). Title "System design line map", public, owned by the user, contract 0.0.0. Nothing was published or changed.

## 1. Curriculum: 12 modules ("lines"), 72 lessons ("stations"), about 641 minutes

Levels: 17 beginner, 37 intermediate, 18 advanced. Each lesson is 7–12 minutes.

1. **Foundations (7)**
   - The Journey of a Request: one click end to end
   - IP, TCP and UDP: reliability over a lossy network
   - HTTP in Depth: methods, status codes, versions
   - DNS: resolution, caching, traffic steering
   - Latency, Throughput and Percentiles: p50/p99 versus averages
   - Availability and the Nines: dependencies and redundancy (lab)
   - Back-of-the-Envelope Estimation: users to requests per second and terabytes (lab)
2. **Scaling the Front Door (6)**
   - Scaling Up vs Scaling Out
   - Load Balancers: algorithms, health checks, layer 4 versus layer 7
   - Stateless Services and Sessions
   - Reverse Proxies and API Gateways
   - Autoscaling
   - Content Delivery Networks
3. **Caching (4)**
   - Caching Fundamentals: hit ratio and TTL (lab)
   - Keeping Caches in Sync: invalidation, write-through, write-behind
   - Eviction and Expiry
   - When Caches Go Wrong: stampedes and hot keys
4. **Data Stores (11)**
   - Choosing a Database: six store families
   - Indexes
   - B-Trees and LSM Trees
   - Transactions and Isolation
   - Replication
   - Leaderless Replication and Quorums
   - Partitioning and Sharding
   - Consistent Hashing (lab)
   - Generating Unique IDs
   - Object Storage
   - Full-Text Search
5. **Distributed Systems Theory (7)**
   - CAP and PACELC
   - Consistency Models
   - Time, Clocks and Ordering
   - Consensus and Raft
   - Distributed Transactions and 2PC
   - Sagas
   - Distributed Locks and Leases
6. **Talking Between Services (6)**
   - REST, GraphQL and gRPC
   - Designing APIs That Last: pagination, idempotency keys, versioning
   - Message Queues
   - Pub/Sub and Event Logs
   - Delivery Guarantees and Idempotency
   - Real-Time Updates: polling through WebSockets
7. **Staying Up (7)**
   - Redundancy and Failover
   - Timeouts, Retries and Backoff
   - Circuit Breakers and Bulkheads
   - Rate Limiting (lab)
   - Backpressure and Load Shedding
   - Observability
   - Backups and Disaster Recovery
8. **Architecture Patterns (6)**
   - Monoliths and Microservices
   - Service Discovery
   - Event-Driven Architecture and CQRS
   - Batch and Stream Processing
   - Multi-Region Architecture
   - Containers and Orchestration
9. **Security (4)**
   - Authentication
   - Authorization
   - Encryption in Transit and at Rest
   - Common Attacks and Defences
10. **Shipping Safely (4)**
    - Testing Strategy
    - CI/CD Pipelines
    - Rolling, Blue-Green and Canary Releases
    - Zero-Downtime Schema Changes
11. **The Design Method (2)**
    - A Framework for Any Design Question: seven steps
    - High-Level and Low-Level Design
12. **Case Studies (8)**
    - URL Shortener, News Feed, Chat System, Notification System, Video Streaming, Ride-Hailing, Search Autocomplete, Payment System

It also has two reference pages: a Glossary (480 terms, generated from the lessons) and "Numbers to know" (five tables).

## 2. Lesson anatomy

All 72 lessons use the same template with the same ten fields:

1. Breadcrumb ("Foundations, stop 1 of 7"), title, one-sentence tagline, and a meta line (level, minutes, step count).
2. A "why" paragraph.
3. A "Picture it like this." analogy callout.
4. The **stage**: a diagram with a step panel (title, paragraph, numbered hop trace, stat chips).
5. An optional "Try it" lab.
6. Key ideas, as a definition list of 5–8 terms.
7. "In the real world", one paragraph.
8. "Common mistakes", three items.
9. "Going from good to pro", three items.
10. "Check yourself", 2–3 multiple-choice questions.
11. Previous/next pager.

Case studies use the same template; their steps run requirements → API → hard part → the rest.

Voice sample (payments case study): "Sometimes the call times out. The charge may or may not have happened. Treating a timeout as failure risks delivering goods for free or, if the merchant retries with a new key, charging twice. The payment stays PENDING. A background process asks the processor for the status of that key, or retries with the same key, until the outcome is known."

The voice is plain and declarative, with concrete numbers and no hype. The lesson content runs to roughly 80,000 words.

## 3. Interactive elements

- **Step-through animated diagram (72 of 72 lessons, 569 steps in total, almost all 8 per lesson).**
  - One generic SVG engine places 2–8 nodes on a grid from `[id, label, iconType, col, row]`. There are 21 stroke icons.
  - Each step lists flows `[from, to, label, kind]`; a packet dot travels along a growing line, then an arrowhead and a hop number appear.
  - Animation is `requestAnimationFrame` at 680 ms per phase with cubic easing; hops run in sequence, or in parallel when grouped.
  - Flow colours mean request, response, error, or async (dashed).
  - Nodes carry cumulative states (ok, warn, hot, down, off) and text badges such as "MISS" or "leader".
  - Controls: Back/Next, clickable step dots, "Replay this step", an auto-play checkbox (delay scaled to text length), and left/right arrow keys.
  - `prefers-reduced-motion` skips the animation.
  - No canvas, no CSS keyframes, no animation library.
- **Labs (5 only):**
  - nines calculator
  - capacity estimator (seven inputs)
  - cache hit-ratio slider
  - consistent-hash ring (SVG; add or remove servers, toggle virtual nodes, compares keys moved against mod-N)
  - token bucket (live refill timer, burst button, 200/429 log)
- **Quizzes:** 147 questions, all three-option multiple choice, answered once with an explanation. Results are not scored or stored.
- **Progress:** a lesson is marked done when its last step is reached. This drives filled station dots, an "n / 72" counter, a progress bar on the home page, and a "Continue with…" button.
- **Not present:** flashcards, free-form exercises, capstone, spaced review, code playgrounds.

## 4. Navigation and state

- Hash router: `#home`, `#<lesson-id>`, `#glossary`, `#numbers`.
- Sticky 310px sidebar listing each module as a coloured transit line with station dots; it becomes a drawer below 900px.
- The home page has a hero, a three-tip "how to", and the full map grid.
- Sidebar search filters on title, tagline and key-idea terms; Enter opens the first hit. The glossary has its own filter.
- State lives in `localStorage` under key `sdmap-v1` as `{done, last}`, wrapped in try/catch. It does not use artifact storage, so progress is per browser.
- Dark mode follows `prefers-color-scheme` only. `data-theme` CSS hooks exist but there is no toggle.

## 5. Visual design system

- **Light palette:** `--bg #F2F4F8`, `--surface #FFFFFF`, `--ink #14213D`, `--muted #56627A`, `--rule #D0D7E4`, `--soft #E6EAF2`.
- **Semantic colours:** `--req #1F5FE0`, `--res #0B8F63`, `--err #D4352C`, `--async #8548D0`, `--warn #A96C00`.
- **Dark palette:** bg `#0E1524`, surface `#162035`, ink `#E9EEF8`, with lightened semantic colours.
- **Twelve line colours:** `#1F5FE0 #E0541F #0B8F63 #8548D0 #C2185B #00838F #D4352C #A96C00 #3F51B5 #5B8C1A #8D5524 #D81B8C`, lightened in dark mode with `color-mix`.
- **Fonts:** Overpass (display, weights 800–900), IBM Plex Sans (body, 16px/1.6), IBM Plex Mono (numbers and code).
- **Widths:** content 940px, prose 68ch; the stage goes two-column at 1220px and above.
- **Components:** pill buttons, 1.5px-bordered cards with 12–16px radius, a left-rule analogy callout, a dashed-border lab box, stat chips, a definition list with rules, and plain tables. There are inline `<code>` spans only (137) and no code blocks.

## 6. Technical shape

- A single `index.html`: 530 KB, 2,249 lines.
- Byte split: CSS 15.6 KB, labs 11.8 KB, app and router 21 KB, **lesson data 479 KB (90%)**.
- No JS libraries. The only external request is Google Fonts.
- Content is a JS data registry: `M(id, title, blurb, [lessons])` calls with template-literal strings, rendered by one `showLesson` template. Labs are functions in a `LABS` map referenced by `lab:'name'`.
- No fetch, no build step, no modules. I saw no CSP workarounds beyond the localStorage try/catch.

## 7. Assessment

**Strengths**

- The fully data-driven template made 72 uniform lessons cheap to write and consistent to read.
- Every lesson has a diagram that actually moves, and the hop trace, badges and stats tie the prose to the picture.
- The writing is concrete and honest about trade-offs.
- The glossary is derived from lesson data for free.
- Accessibility is handled: focus rings, aria-live on the step panel, reduced-motion support.

**Weaknesses against a richly animated explainer**

- There is one visual idiom only: boxes on a grid with a dot moving along straight lines.
  - Topics that are not request flows get forced into it. The design framework is seven boxes lighting up in turn; percentiles has no chart; B-trees and LSM trees have no tree; Raft has no log view.
  - There are no charts, timelines, sequence diagrams or state-evolution views, and no curved or labelled edges.
- Real manipulation exists in only 5 of 72 lessons.
- Exercises are shallow. The quizzes are recall-level, two per lesson, with no scoring, retry or persistence. Case studies are walkthroughs, despite the blurb's "try redrawing it from memory".
- "Done" means reaching the last step, not passing anything.
- No code samples, no cross-lesson links or prerequisites, and no theme toggle.

**Pain points for a much larger sibling**

- At about 6.7 KB per lesson, 150 lessons would reach roughly 1 MB; richer bespoke visuals would get there sooner. Above about 1 MiB the artifact is no longer served whole to the read tools.
- Edits mean string surgery inside one giant script.
- Lesson strings are hand-escaped HTML in template literals with no validation.
- Node positions are hand-placed coordinates.
- Every diagram type beyond "flow" would need its own engine and data schema.
- A multi-file artifact (per-module data files plus a shared engine) and a small set of named visual types would be the first things to change.
