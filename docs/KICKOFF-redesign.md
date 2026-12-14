# Kick-off: rethink the look and the animation, with research and mock-ups

Paste this into a fresh session started in this repository:

> Read `docs/KICKOFF-redesign.md` and follow it. It is the brief for this session.

You are starting with no memory of the previous session. Everything you need is in this file and
the documents it points to. This session researches, proposes and mocks up. It does not change the
course code in `course/src/` and does not publish.

## Where things stand

The first plan (`docs/superpowers/plans/2026-12-13-first-lesson-end-to-end.md`) is built. Branch
`first-lesson` holds Tasks 0 to 20, all merged and tested (`make test`: 92 harness, 195 build,
199 JavaScript tests). Lesson 02.2, "From one call to a loop", is published to the owner's private
artifact "Agent harness course" (url and version in `course/publish.json`). `docs/STATUS.md` has a
row per task, every decision made along the way, and the known issues to fix first in the second
plan. Nothing has been pushed; `main` is untouched.

## What the owner said after seeing it

These are the owner's words, lightly tidied. They are the reason for this session.

1. "Watch it run" should be an animation with 3D-like components, not a diagram. For beginners
   it should feel like the Protocol Explorer site (protocol-explorer-alpha.vercel.app) the owner
   showed at the start.
2. The text and the main page look very basic and AI-generated.
3. The course is missing creative, interactive animation in general.
4. Use the proper skills to find good UI components and designs: `impeccable`, `ui-ux-pro-max`,
   the shadcn MCP, and similar. Analyse the Protocol Explorer site thoroughly.
5. Come back with ideas and mock-ups before anything is rebuilt.

The owner has not yet answered the other review questions: whether 02.2's depth and length (about
2,800 words, 11 minutes) are right, whether the lesson template should stay as the template for
the other 129, and whether the stage's keyboard shortcuts should act only when the stage has focus.
Do not decide those; list them for the owner at the end.

## Goal of this session

Give the owner three distinct design directions for the course's look and its animated stage,
each with working mock-ups, a recommendation, and an honest account of what each costs to build
inside this project's constraints. Then stop for the owner to choose.

## Read first, in this order

1. This file.
2. `docs/STATUS.md`: the log at the bottom (decisions, known issues, what the reviews found).
3. The design, `docs/superpowers/specs/2026-12-13-agent-harness-course-design.md`: sections 1 to 3
   (intent, the references, the owner's decisions), 6 (anti-goals), 8 (stages, panels, motion,
   look), 10.3 to 10.6 (runtime, artifact constraints, navigation, accessibility), 13 and 17.
4. The plan's Global Constraints, Shared Contracts (the trace events, the `Run` and `StepSnap`
   shapes, the DOM hooks) and Task 14 (the renderer contract: `apply(prev, snap, {animate, speed,
   reduced})`, "state first, motion second").
5. `research/recon/protocol-explorer.md` and `research/recon/designed-to-scale.md`: the earlier
   analysis of both reference sites. Treat them as a starting point, not the analysis the owner
   asked for.
6. `CLAUDE.md` and the project skills `add-renderer` and `verify-in-browser`.
7. The live course: open the url in `course/publish.json`, or run `make build` and serve
   `course/dist/` on your own port. Step through lesson 02.2 yourself before proposing anything.

## Constraints that still hold, and the ones in tension

These hold and every direction must respect them:

- The course runs as a claude.ai artifact: its own files by relative path, no requests to other
  hosts, fonts from Google Fonts, `localStorage` may throw, routes are `#slug` and `#slug-sN`
  (design 10.4 and `docs/artifact-runtime-notes.md`).
- Every number shown is computed by the harness, sourced, or labelled as an example. The stage is
  driven by the harness's real traces through `compileRun`; an animation may not invent events.
- "State first, motion second": any step, reached by any path, shows exactly that step's state.
  Rapid input never leaves the stage between states (Review Focus 1). Motion is started by the
  learner, honours `prefers-reduced-motion`, and never carries state by colour alone.
- Accessibility (design 10.6): full keyboard use, visible focus, the ledger as the text equivalent
  of the animation.
- Vendor-neutral wording; nothing copied from the reference sites: no text, artwork or layout.
  Patterns may be borrowed (design section 2 and anti-goals).

These are in tension with what the owner now asks. Name each one in your proposal and say what
each direction does about it. Do not change them on your own: the owner decides.

- **The look.** Design 8.7 was the previous author's call: "does not imitate the isometric
  blueprint look of the two reference sites". The owner now wants 3D-like components like Protocol
  Explorer. Borrowing the pattern (an isometric scene, devices as objects, messages travelling
  between them, a directed camera) is allowed; copying its artwork or layout is not. Show how each
  direction gets the feeling without copying.
- **No framework, no runtime library** (Global Constraints, design 10.3). shadcn/ui is React and
  Tailwind. Use the shadcn MCP and its registry as a source of component anatomy, states, spacing
  and tokens, and rebuild what you choose in plain JavaScript and CSS. If a direction truly needs
  a library (a 3D engine, an animation library), say so plainly: what it adds in bytes, whether it
  loads within the artifact rules, and what it costs the "plain files" promise. The owner decides.
- **Size budget.** The page shell (`index.html` + `app.js` + `styles.css`) is 176,460 of 200,000
  bytes. Rich SVG scenes and new components cost bytes. Each direction gives an estimate and says
  whether the budget must move (design 10.2 says the owner is told if it must).

## Work

Use your own sub-agents for research in parallel where that saves time, and Orca workers (each in
its own child worktree) for the mock-ups, since those write files. Keep reviews coarse: check each
mock-up in a real browser yourself; send back only what is broken or misleading.

1. **Analyse Protocol Explorer thoroughly.** Use the browser tools (`claude-in-chrome`; the
   chrome-devtools tools for reduced motion, colour scheme and narrow widths). Go through at least
   three of its lessons end to end. For each pattern record: what moves, what it teaches, how the
   learner controls it, timing and easing, how the camera behaves, how text, stage, table and
   inspector stay in sync, and how it degrades on a narrow screen and with reduced motion. Take
   screenshots for your own reference only; they are not to be reused as artwork. Also open
   designedtoscale.app's free lessons for the same questions. Write the findings to
   `research/design/reference-analysis.md`.
2. **Survey components and visual languages.** Invoke `impeccable`, `ui-ux-pro-max`, the artifact
   guide topic `design` (`mcp__claude-artifacts__guide`), `ckm:design` and `ckm:ui-styling`, and
   use the shadcn MCP (`search_items_in_registries`, `view_items_in_registries`,
   `get_item_examples_from_registries`). Collect candidates for: the course map and home page,
   the lesson page's typography and rhythm, the stage controls (play bar, scrubber, step chips),
   panels (caption, metrics, ledger, inspector), checks, and empty and error states. Note why each
   fits a technical course for working engineers and how it would be built in plain JS and CSS.
   Write to `research/design/component-survey.md`.
3. **Design three directions.** Each is a coherent answer to the owner's feedback, distinct from
   the others, for example: an isometric "machine room" where the user, harness, model and tools
   are objects and messages travel as cards with a directed camera; a cinematic layered scene
   with depth and parallax around the context window; a tactile instrument direction with
   physical controls and richer motion. These are prompts, not choices; find better ones. For
   each: a name, the idea in two sentences, the stage concept for lesson 02.2 step by step (what
   the learner sees and does at each of its nine steps, and in the "file is missing" run), the
   page and home look (type, colour, layout, components), the interaction ideas beyond the stage
   (for example: drag a tool result into the window, scrub the run, hover a block to see its
   message), how it meets each constraint above, its accessibility and reduced-motion behaviour,
   a byte estimate, and what it would change in the renderer contract or the plan. Write to
   `research/design/directions.md`.
4. **Mock up each direction** as standalone pages under `design/mockups/<direction>/`, outside
   `course/src/` so the course build does not pick them up. Each mock-up has: the home page, the
   top of the lesson page, and a working "Watch it run" stage driven by the real lesson 02.2 data
   (read `course/dist/data/lessons/02-2.json` from a `make build`, or copy it into the mock-up
   folder) for at least steps 1 to 5 of the main run, with Next, Back and Play. Plain HTML, CSS and
   JavaScript, light and dark, honest about anything faked. Check each one in a real browser at
   1280px and 400px, light and dark, and with reduced motion; record a short screen recording
   (`gif_creator`) of the stage for each.
5. **Recommend.** One page, `research/design/recommendation.md`: which direction you recommend and
   why, what it costs, the risks, what to keep from the current build (the build pipeline, the
   harness, `compileRun`, the player, the store, the router and the tests stay; the renderers,
   styles, shell and lesson page are what change), and the order of work. Include the six known
   issues from `docs/STATUS.md` that the second plan must fix first.

## Publishing and sharing

Do not publish to the course artifact. The mock-ups are local files. If a mock-up would be easier
for the owner to judge as a private artifact, ask the owner first; a new private artifact per
mock-up is acceptable only with that approval. Never share anything.

## Git

Work on a new branch `redesign-research` from the head of `first-lesson`. Commit research notes
and mock-ups as you go, under the configured git user, with no `Co-Authored-By` trailer. Never
push, never open a pull request, never touch `main` or `first-lesson`. Do not change settings,
permission or memory files.

## Stop and ask the owner

- Before adding any library, or changing a Global Constraint or the size budget.
- Before publishing anything.
- At the end: present the three directions with their mock-ups (paths and recordings), your
  recommendation and its cost, the constraint changes each direction needs, and the owner's
  still-open questions (lesson depth and length; the template for the other 129 lessons; the scope
  of the stage's keyboard shortcuts; the v0 tool-call question in `docs/STATUS.md`). Then wait.
  Do not start rebuilding the course or writing the second plan.

## What to carry over from the first run

From the retrospective in `docs/STATUS.md` and the end of the first run:

- Reviewers without a browser missed a visual bug. Check visual work in a real browser, with the
  DevTools emulation for reduced motion and widths; if the DevTools profile is locked by another
  session's Chrome, ask the owner before stopping it.
- Run the tests on the merged result before every merge.
- Keep specs short; send back only real problems; do not re-review text-only fixes.
- The worker chats from the first run may still be open in Orca; leave them unless the owner asks.
