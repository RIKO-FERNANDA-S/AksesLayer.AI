---
name: awwwards-accessible-landing
description: Design and build Awwwards-grade editorial landing pages with GSAP (ScrollTrigger), Framer Motion, and Lenis smooth scrolling that remain fully accessible for elderly and disabled users. Use when building or redesigning landing pages inspired by weflash.studio or Awwwards with strict WCAG readability.
---
# Awwwards Accessible Landing

Create editorial, Awwwards-inspired landing pages that combine fluid motion (GSAP, Framer Motion, and Lenis) with strict accessibility for elderly users and people with disabilities.

## Workflow
1. **Draft Motion & Accessibility Spec first** before writing code (layout hierarchy, easing curves, durations, contrast targets, keyboard flow, and reduced-motion fallbacks).
2. **Smooth Scroll (Lenis + GSAP):** Sync Lenis with GSAP ScrollTrigger via `gsap.ticker`. Disable Lenis automatically when `prefers-reduced-motion: reduce` is active.
3. **Editorial Choreography (weflash.studio style):**
   - Sticky topbar with 48x48px morphing burger button opening a high-contrast overlay (`Escape` key supported).
   - Masked split-text hero headline (`overflow-hidden`, `yPercent: 110` to `0`, `power3.out`), trust badge, dual CTAs, and scroll-revealed bottom preview.
   - Use Framer Motion (`stiffness: 300, damping: 30`) for state-driven UI transitions and tactile button press states.
4. **Elderly & Disability Guardrails:**
   - Screen-reader safe split text: put full `aria-label` on `<h1>` and `aria-hidden="true"` on split child spans.
   - Wrap GSAP in `gsap.matchMedia()` and Framer Motion in `<MotionConfig reducedMotion="user">`.
   - Base font minimum `18px`, high contrast (7:1 for critical alerts, 4.5:1+ for body), touch targets min `48x48px`, visible "Skip to main content" link, and bold `:focus-visible` rings.
   - Animate GPU-composited properties only (`transform`, `opacity`) and clean up contexts on unmount.
