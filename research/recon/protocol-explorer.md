# Protocol Explorer: reconnaissance report
Recon report, 2026-12-13. Source: https://protocol-explorer-alpha.vercel.app/

**Evidence basis.** I operated the HTTP lesson end to end and opened TCP, TLS and BGP in Chrome. Wi-Fi, Ethernet, Modbus and the rest are known only from the bundle. Items marked [B] were observed in the browser; [S] were inferred from source.

## 1. Site map and navigation

It is a single-screen app, not a set of pages. There is no home grid and no routing: the URL stays `/` whichever lesson is open, so lessons cannot be deep-linked [B].

39 lessons in three groups (Core 11, Application 19, Security 9), shown as filter tabs with counts [B]. Per-lesson group membership is in the source and I did not extract it. Titles in sidebar order:

HTTP, HTTPS, WebSocket, WebRTC, SIP, RTSP, RTMP, QUIC, TCP, UDP, IP, BGP, IPv6, DNS, DNS over HTTPS, DNSSEC, DHCP, ICMP, IGMP, NTP, Ethernet, PPPoE, Wi-Fi (WPA2), WPA3, RADIUS/802.1X, Captive Portal, SMTP, POP3, IMAP, FTP, SMB, SSH, TLS/SSL, HTTP Proxy, SOCKS5, Reverse Proxy, WireGuard, IPsec, Modbus.

Each has a plain-language subtitle ("Hotel and café Wi-Fi logins"). There are about 230 steps in total, 5–8 per lesson [S].

Navigation [B]:

- **Sidebar accordion.** The active lesson expands into numbered steps with a connecting line and green ticks as they complete.
- **Search palette** (Cmd+K or `/`). It searches protocols and steps: "handshake" returned 12 step-level hits across 9 lessons.
- **Keyboard.** N/P for next/previous protocol, 1–9 to jump to a step, arrows to step, `?` for a shortcut sheet.
- **Progress.** Each lesson has a new / in-progress / done dot, saved in localStorage. The top bar shows "Now learning · Step 3/6".
- **OSI strip.** A 1–7 indicator lights the current lesson's layer.
- 22 languages, light/dark toggle, "diagram only" and fullscreen modes.

## 2. Anatomy of a lesson (four fixed panels, no scrolling article)

1. **Overview card (right).** One paragraph on what the protocol is, plus a six-row fact table (layer, port, transport, data format, RFC).
2. **Stage (centre).** An isometric SVG network of laptop, router, cloud and servers. Switchable to a sequence diagram of the same data.
3. **Packet Flow table (bottom).** Wireshark-style rows (no., time, source, destination, protocol, info, size) with a colour legend and the speed / Play / Step / Reset controls.
4. **Step Details (replaces the overview during play).** "Step 2 of 6", title, one-line gist, a 2–4 sentence explanation, a card for the packet currently in flight (colour chip, from → to, payload lines, "Packet 5 of 14") and three key/value facts.
5. **Packet inspector (click any row).** A proportional layer bar (Ethernet 14 / IPv4 20 / TCP 20 / HTTP 430), a field-by-field decode with a plain-English note per field, and a hex/ASCII dump. Badges mark example values and bytes that can't be shown.
6. **Outro card.** "Lesson complete — Page delivered", a recap paragraph, summary stats (round trips, total time, page size) and Replay.

There are no quizzes, exercises or code blocks.

## 3. Animation and interaction patterns

- **Narrated packet journey** [B]. Labelled packet tags travel along dashed links between devices, one protocol event at a time. The learner controls play/pause, step, per-packet step (S), back, reset and speed (0.5×–2×). It teaches order, direction and who talks to whom.
- **Directed camera** [B]. The SVG viewBox zooms to the laptop for "you type a URL", then pulls out as DNS and the server become relevant. Only the devices a step needs are revealed. It teaches scope: attention is steered and complexity arrives gradually.
- **Typed-URL and page-render bookends** [B: URL bar with caret; S: render event]. The lesson starts from a familiar user action and ends at a visible result.
- **Table that fills in sync** [B]. It starts at "No packets on the wire yet"; each animated packet appends a row. It ties the cartoon to what a real capture looks like.
- **Two views of one timeline** [B]. V toggles network and sequence views. In the sequence view, actors are columns and arrows slope according to timestamps, with step dividers. Topology and timing are taught separately.
- **Hover-linked inspector** [B]. Hovering a field lights its exact bytes in the hex and ASCII columns, linking the abstract field to the bytes on the wire.
- **Failure written into the script** [B: TCP steps; S: `lost:true`, amber notes]. TCP drops a segment, then shows the duplicate ACK with SACK and the resend. UDP drops a frame that is never resent. BGP ends on "Withdrawn" and "Trust problems". These are fixed story beats, not toggles.
- **Callout notes pinned to nodes** [S], e.g. "SEGMENT 1 LOST" in amber.
- **Micro-feedback** [S: CSS keyframes]. Step dots pop, progress segments fill, link dashes flow, and the theme switch is a circular reveal.

## 4. Visual design

- **Theme.** Blueprint / terminal look, dark by default: navy `#0b1020` with light blue line art. The light theme is white `#fdfdfe` with cobalt ink `#0032a0`.
- **Type.** A single typeface, Noto Sans Mono, with uppercase letter-spaced labels.
- **Density.** Dashboard-dense, but every text block is short. Thin 1px panel borders and a faint isometric grid.
- **Colour.** It carries meaning and is redefined per lesson by the legend. HTTP uses blue for DNS, green for TCP, amber for request, violet for response. The same colour appears on the packet tag, table row badge, sequence arrow and inspector layer bar. Amber doubles as the warning tone.
- **Motion.** User-driven, not looping. Each step takes about 9 seconds at 1× [B]. Easing is a strong ease-out, `cubic-bezier(.16,1,.3,1)`, with 250–500 ms UI transitions; `prefers-reduced-motion` is respected [S].

## 5. Tech stack

- **Verified:** Vite build; one roughly 500 KB JS bundle plus lazily loaded language chunks; 72 KB hand-written CSS with custom properties; a strict CSP.
- **Verified:** no React, Vue or Svelte, and no framer-motion, GSAP, D3 or canvas. It is vanilla JS with template strings.
- **Verified:** all graphics are inline SVG (335 svg elements, 0 canvas).
- **Verified:** animation uses the Web Animations API (`.animate()`), requestAnimationFrame, CSS keyframes and the View Transitions API.
- **Verified:** state lives in localStorage (progress, speed, theme, view, language).
- **Inferred:** a data-driven engine. Each lesson is `{overview, steps:[{title, desc, detail, facts, events}], outro}`, with event types such as `packet`, `stream`, `show`, `camera`, `focus`, `note`, `label`, `type-url` and `render`. One shared world of about 21 nodes is reused by every lesson.

## 6. Assessment

### Why it works

1. One consistent stage and one grammar for all 39 topics. You learn the interface once, and familiar devices recur.
2. Three synchronised representations (animation, capture table, prose) of a single event, so each explains the others.
3. Progressive disclosure through the camera and node reveal, with very small text chunks per step.
4. Concrete, plausible values throughout (IPs, ports, sequence numbers, byte sizes, timings), which you can drill into down to real bytes.
5. Learner-paced control with full keyboard support. Replay is cheap.
6. Lessons build on each other: HTTP shows TCP as three quick packets, and the TCP lesson then opens it up.

### Where it's weak

- No active recall: no quizzes, predictions or exercises.
- No "what if" controls. Failures are scripted, and the learner cannot drop a packet or change a parameter.
- One happy path per protocol, with little on trade-offs, tuning, debugging or production concerns.
- No deep links, prerequisites or suggested learning path. The outro offers only Replay.
- The dense monospace dashboard clearly targets desktop; I did not test mobile.
- It suits sequential message-passing topics. Concepts that aren't "A sends B a message" would need a different stage metaphor, which matters for agent-harness material such as context-window state or branching control flow. Tool-call loops would map well.
