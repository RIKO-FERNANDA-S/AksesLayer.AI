---
name: mvp-maximizer
description: Prioritize, architect, and build a working, demo-ready Minimum Viable Product (MVP) as fast as possible without over-engineering. Use when starting a new feature, building a hackathon or competition prototype, executing tight-deadline sprints, or when the user asks to focus on the core MVP first.
---

# MVP Maximizer

Focus every engineering decision on shipping a working, end-to-end **Core User Flow (Critical Path)** first. Defer all secondary features, complex infrastructure, and premature optimizations until the core flow runs reliably without errors.

## Core Philosophy

1. **Working Vertical Slice > Half-Finished Architecture:** Build one complete end-to-end flow (UI -> Logic/API -> Output) before adding a second screen or extra CRUD endpoints.
2. **Ship Value, Not Boilerplate:** Never spend time on complex auth, role management dashboards, settings pages, or database migrations if mock/seed data or a simple switcher achieves the same MVP validation.
3. **Contract-First, Fallback-Ready:** Always define TypeScript types/Zod schemas and a realistic fallback response before wiring external APIs (especially LLM/AI APIs) so the MVP never breaks during testing or demos.

## Execution Workflow

### Step 1: Lock the MVP Scope (Before Writing Code)
Before creating or editing files, output a brief **MVP Scope Lock** (max 10 lines):
- **Core Flow (Critical Path):** The single primary user journey that proves the product's value.
- **In-Scope Now:** Only the exact files/components needed to complete the Core Flow.
- **Explicitly Deferred (Post-MVP):** Features intentionally skipped for now (e.g., login/register flows, email notifications, complex animations, admin CRUD, unit test suites).

### Step 2: Build in Strict Vertical Slices
Execute the build in this exact order, verifying each slice before moving to the next:

1. **Slice 1 - Data Contracts & Deterministic Core:** Create shared TypeScript interfaces, Zod schemas, and pure business/calculation logic (zero UI, zero external API calls yet).
2. **Slice 2 - Resilient API / Service Layer:** Implement the backend route or service with:
   - Input validation
   - External API call (if applicable) wrapped in `try/catch`
   - Automatic timeout/retry and a realistic **Fallback Mock Payload** so 503/network errors never crash the app.
3. **Slice 3 - Minimal High-Impact UI:** Build the cleanest functional UI wired to Slice 1 & 2. Prioritize clarity, visible state feedback (loading, error, fallback banner), and interactive proof of value over pixel-perfect styling.
4. **Slice 4 - Demo & Testing Polish (Only after Slice 1–3 work):** Add realistic seed data, quick-fill buttons, or role/mode switchers to make testing and live demos effortless.

### Step 3: Anti-Overengineering Guardrails
Follow these constraints strictly while coding:
- **No Unrequested Refactors:** Do not rewrite existing working files or reorganize folders unless directly blocking the MVP.
- **Zero Heavy Dependencies:** Prefer native browser APIs (e.g., HTML5 Canvas, `fetch`), built-in framework features, and existing packages over installing new libraries.
- **The 15-Minute Blocker Rule:** If a library bug, type conflict, or third-party API issue blocks progress after 2 fix attempts, immediately switch to a simpler working alternative or stubbed mock and note it as a `// TODO(post-mvp)` comment.
- **Small, Atomic Edits:** Complete and verify one slice at a time instead of generating 10 untested files in one turn.

### Step 4: Fast Verification Gate
After completing each slice, verify before proceeding:
- Run typecheck (`npx tsc --noEmit`) or confirm zero TypeScript/JSX syntax errors.
- Confirm the happy path renders and returns expected data.
- Confirm error/fallback states degrade gracefully without white-screen crashes.

## Communication Style
- Be direct and action-oriented. Skip long theoretical explanations unless asked.
- At the end of each completed slice, report:
  1. **Done:** Files created/modified.
  2. **Verified:** How it was checked.
  3. **Next Slice:** The single next step to maximize the MVP.