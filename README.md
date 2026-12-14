# Kenning (MVP)

*Kenning* is an old word for knowing or recognizing; in Old Norse poetry a kenning is a compressed metaphor.

Kenning measures how well students use AI on real, AI-allowed assignments. Teachers set an AI level per assignment. Students either use the built-in assistant, which enforces the level, or their own AI tools, logging each use. Every AI answer goes into a decision log (kept, changed or rejected, with a one-line reason). Explain-back questions about the student's own decisions tell the teacher who to talk to. Claude drafts a judgment score; the teacher confirms it.

Students also get sparring practice: pre-made AI answers with planted mistakes (fake facts, made-up sources, faulty reasoning, one-sided framing, code bugs) that get harder as they improve.

## Run

```
npm install
npm run dev
```

Open http://localhost:5173.

- **Live Claude:** set `ANTHROPIC_API_KEY` (uses `claude-opus-5-5`; override with `DISCERN_MODEL`).
- **No key:** a built-in demo engine (rule-based assistant, questions and scoring) runs instead. Force it with `DISCERN_MOCK=1`.
- **Reset demo data:** "Reset demo" in the top bar, or delete `data/db.json`.
- **Rename:** the product name lives in one place, `BRAND` in `src/shared.js` (plus the title in `index.html`).

## Demo script (about 6 minutes)

1. **Teacher dashboard** (Ms. Rivera): *Needs you* lists submissions to review, with the ones to talk to first. *Revisit with the class* turns patterns across all logs into 10-minute lesson ideas. Below: judgment by skill, practice catch rates, what the class asks AI for, and each student.
2. **Jordan Ellis, four-day week brief:** kept a whole AI draft as-is. Explain-back is in *flag-only* mode, so Understanding is left for the teacher to set after a live check-in.
3. **Ethan Brooks, AI rules reflection:** this assignment is *log-only* (students use their own AI). Ethan logged a ChatGPT draft on a Level 2 assignment, so it's flagged "Beyond Level 2."
4. **View as Sofia Alvarez → AI rules reflection:** log an outside AI use (tool, what you asked, what it said, what you did and why).
5. **View as Maya Chen → Practice:** click the sentences you think are wrong, label the kind of mistake, check. Difficulty adapts.
6. **Maya's record → Family update:** a plain-language letter for families, printable as a PDF. The record prints too.

## What's in it

| Piece | Where |
|---|---|
| AI levels, assistant modes, explain-back modes, error types, rubric | `src/shared.js` |
| Claude calls, level enforcement, demo engine | `server/ai.js` |
| Sparring pool, grading, adaptive difficulty | `server/sparring.js` |
| Decision-log metrics + rule-based score | `server/metrics.js` |
| API, class concepts, family digest, JSON storage | `server/index.js`, `data/db.json` |
| Seeded class with six student archetypes | `server/seed.js` |
| UI (React, no router or UI library) | `src/pages/*` |

Not built yet: auth, real rosters, Google Classroom/Docs side panel, privacy compliance (FERPA/COPPA), school or district admin views, hosting.
