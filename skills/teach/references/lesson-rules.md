# Lesson rules

A lesson is one HTML page the learner will come back to. These rules came from pages that were rejected and
rebuilt, and from graded papers. Each has a reason.

## 1. Pictures first, from zero

Open with a **Basics in pictures** section (a tab named `basics`). It rebuilds every term the lesson uses, in the
order the ideas depend on each other, including prerequisites from earlier weeks.

- One step = one picture + a few full sentences + one **Say it back** line the learner reads aloud.
- A term is never used in a summary, a table or a phrasebook before its step.
- At least six pictures on any exam-prep page. Prefer pictures that move: a slider, a draggable point, a switch.
  Use the helpers in `assets/pictures.js`.
- Anything the learner may have to **draw** on paper gets two things: the finished drawing, and the numbered
  moves that produce it.
- End the section with a glossary: every term in one sentence.

*Why:* a page with correct facts and no pictures was read, understood, and forgotten by the next morning. The
questions practised with pictures were the ones answered correctly.

## 2. Why before what

For each idea: a concrete situation that makes the problem felt, then the picture, then the name, then the
formula. Never open with a definition or a formula. Say why a concept has to exist before saying what it is.

## 3. Full sentences

Write the way you would explain it across a table. No fragments ("Wrong direction. Variance up."), no chains of
arrows in place of verbs. A cheat sheet is the one place compression is allowed.

## 4. The instructor's notation, the instructor's words

- Use the symbols, variable names and phrases from the instructor's own materials.
- Add a **phrasebook**: the wording that will appear on the paper, what it means in plain words, and what the
  learner physically writes in response. Each row points to the step that draws it.
- Where a textbook or video uses the same letters for something else, say so in a callout.

## 5. Produce, then check

Reading a model answer does not transfer to the exam. So:

- **Write-first boxes** for every "explain", "why", "which and why" or "interpret" item: the learner types an
  answer, then reveals the model answer and ticks the rubric rows they actually wrote. One rubric row per
  mark-earning element.
- **Fill-in parts** for every number: an input and a check, with feedback that shows the working.
- **By hand means by hand:** a count table to fill, a point to place on a picture, a curve to sketch on paper
  before the answer is revealed. Never a table of finished answers alone.
- A running tally shows which topics are not yet at full marks.

Model answers for written questions follow four moves: **name it, because, which way, so what** in this
question's story.

"Why does this number change?" answers follow four slots, written once per row of the table being read:
**what changed, what that does to the model, the quantity that moves and which way, so the number goes up or
down.** If the question says compare, both rows are named.

## 6. Say which way

Most lost marks on conceptual questions are a direction, flipped. For every knob in the lesson, give a row in a
direction table (knob goes up → what happens → what goes up and what goes down), flag the knobs that run
"backwards", and include a short which-way drill.

Before any calculation the learner writes two lines: **Given** and **Want**. Many formulas are used in both
directions, and the wording decides which.

## 7. Worked numbers

Every formula appears next to one worked example with real numbers, in the lesson and on the sheet. The learner
copies a pattern under time pressure; they do not rebuild a formula.

## 8. Never invent, always verify

- Numbers in a question about the instructor's output come from that output.
- Every model answer is executed or recomputed. Code is run, queries are run, arithmetic is redone.
- Picture read-outs are checked against the source's worked solution.
- State at the end what was not verified.

## 9. Short, and one win

Working memory is small. One lesson, one tangible thing the learner can now do. Cut any sentence that does not
help them explain the idea, recognise it elsewhere, or answer a question on it.

## 10. Page shape and style

- One page, tabs across the top. A typical prep page: Start here · Basics in pictures · The instructor's words ·
  Write + mark · Mock · Your sheet.
- Link `assets/styles.css`. The palette is semantic: one colour means correct or explained, one means the
  exception, one means unconfirmed or needs care, one means costs marks. Do not use a colour for decoration.
- Two font sizes. Tables for anything with rows and columns. Small data shown as a grid beside the question.
- Readable at phone width with no sideways scroll.
- Long answers go in a page, never in a long chat message.

## 11. Durable learning

Recognising an answer feels like knowing it. Build for recall:

- **Retrieval:** the learner answers from memory before seeing anything.
- **Spacing:** each new lesson starts with two or three questions from earlier lessons.
- **Interleaving:** practice sets mix question types once each type has been learned on its own.
