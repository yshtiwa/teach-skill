# teach

A Claude Code skill that teaches you a course over many sessions and prepares you for its exams.

It is built for university courses, where the goal is concrete: understand the material well enough to produce
the answers on paper, in the instructor's own notation, on a known date. It works for any topic you want to
learn in depth.

## What it does differently

- **Pictures first, from zero.** Every lesson opens by rebuilding each term with a picture you can drag, even
  terms from last week. Nothing is used before it is drawn, and it never asks your level.
- **It teaches from your instructor's materials.** Scope, format, wording and notation come from what the
  instructor said and wrote, not from the model's general knowledge.
- **It teaches above the question, then you produce the answer.** Write-first boxes marked against a rubric, fill-in
  calculations, count tables, points to place on a picture.
- **It learns from your graded papers.** Each one is read question by question and logged, and the next prep is
  rebuilt around where the marks actually went.
- **Exam prep is a recipe:** evidence from your last paper, a sourced in-and-out scope, one section per study
  material the instructor named, a timed mock in the real format, and a cheat sheet with a worked number
  beside every formula.
- **A cold reader clears every page.** A separate agent that has seen only the finished page must be able to define
  its terms, answer its questions and redo its calculations. Any miss sends the page back.
- **It knows what is at stake.** If you have a grades script, exam prep is weighted to the work that still decides
  the grade.

## Install

Copy or symlink `skills/teach` into your skills folder:

```bash
git clone https://github.com/yshtiwa/teach-skill.git
ln -s "$PWD/teach-skill/skills/teach" ~/.claude/skills/teach
```

Then, in a folder you want to use as the workspace for one course:

```
/teach I'm taking Intro to Statistics. The syllabus is in sources/.
/teach I have a quiz on Thursday, here is what the professor posted: …
/teach here is my graded midterm
```

## What is in the box

| Path | What it is |
|---|---|
| `skills/teach/SKILL.md` | The skill: modes, the non-negotiables, the build steps |
| `references/lesson-rules.md` | The eleven rules a lesson follows, each with its reason |
| `references/exam-prep.md` | The prep recipe: brief, page, sheet, mock, checks |
| `references/quiz-rules.md` | Multiple choice that cannot be guessed; how the mock is sat |
| `references/cold-read.md` | The cold read: how it runs, what counts as a miss |
| `references/review-checklist.md` | The author's check of facts, scope and pictures |
| `references/*-format.md` | Workspace files: mission, course, grading patterns, learning records, resources, glossary |
| `assets/` | Stylesheet, quiz and write-first engines, and `pictures.js` for interactive SVG pictures |
| `scripts/check_lesson.py` | The gate: format, every control clicked in Chrome, and a current cold-read pass |
| `scripts/cold_read.py` | Prepares the reader's copy, judges the report, writes the record |
| `scripts/stakes.py` | Optional: standing per course and the open weights, from your own `grades_report.py` |
| `examples/` | A small lesson that shows the shape |

## Using it honestly

The skill teaches. It is not for producing graded work to hand in as your own. It records your course's AI
policy and follows it.

## Credits

See [NOTICE.md](NOTICE.md). MIT licensed.
