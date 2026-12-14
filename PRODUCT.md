# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Teachers** (high school, e.g. English 11) who allow AI on some assignments and need to know who used it well, who handed off their thinking, and who to talk to first. They review submissions, confirm drafted scores, and plan short class discussions.
- **Students** who write inside a workspace with a built-in AI assistant (or log outside AI use), decide what to do with each AI answer, answer explain-back questions, and practice catching planted AI mistakes.
- **Families** who receive a plain-language, printable update.
- Current demo audiences: teachers in interviews, students in pilots (Tech 4 Tomorrow), and competition judges (possibly TSA). All three matter equally right now.

## Product Purpose

Kenning measures how well students use AI on real, AI-allowed assignments. Teachers set an AI level per assignment; every AI answer goes into a decision log (kept, changed or rejected, with a one-line reason); explain-back questions check understanding; Claude drafts a judgment score and the teacher confirms it. Success: a teacher can see in seconds who to talk to and why, and a student builds judgment rather than dependence.

## Positioning

It grades the student's judgment about AI (prompting, evaluating, owning, understanding), not whether they used AI. The decision log and explain-back are the mechanism; nothing counts until the teacher confirms it.

## Operating Context

Used in classrooms and at a teacher's desk, during or after a writing assignment. Records and family letters get printed or saved as PDF.

## Capabilities and Constraints

- Five AI levels per assignment; built-in assistant or outside-AI logging; explain-back modes (off, flag-only, graded).
- Sparring practice with planted mistakes and adaptive difficulty.
- "Revisit with the class" concept report; printable student record and family digest.
- Throwaway demo: no auth, real rosters, LMS integration, privacy compliance or hosting yet. The code is disposable; product decisions carry over to a rebuild.

## Brand Commitments

- Name: Kenning, chosen "for now" (rename possible). Lives in `BRAND` in `src/shared.js`.
- The redesign must not feel corporate/cold or dark/techy (user, 2026-12-13).

## Evidence on Hand

Seeded demo class (Ms. Rivera, Period 3 English 11, six student archetypes) in `server/seed.js`. No real customers, testimonials, schools or usage numbers exist; none may be invented.

## Product Principles

1. The teacher decides; the software drafts.
2. Judgment over detection: show what students did with AI, not whether they used it.
3. Point to the next human conversation (who to talk to, what to revisit with the class).
4. Plain language a 16-year-old and a parent both understand.
