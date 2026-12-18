# Exam prep

One folder per assessment: `prep/<assessment>/`. Build in this order: stakes, brief, lesson page, sheet, mock.

## 0. What is at stake

Run `python3 <skill>/scripts/stakes.py [course]` first. It reads the learner's real standing and lists the work that
still decides the grade, biggest first. Use it three ways:

- **Between courses:** say which assessment this time is worth most to, if two are close together.
- **Within this one:** what it is worth, and any rule attached to it (a replaced midterm, a dropped quiz).
- **On the page:** one plain line on the Start tab: what this assessment is worth and what it can still change.

Letters are estimates and are always called that: the grade system gives none. `GRADES NOT READ` means unknown, not
fine. Say so to the learner and fall back to `COURSE.md` weights and the graded papers. If the script cannot tell
which parts are already graded, ask about the one that matters.

## 1. Evidence first

Read the learner's most recent graded paper from this instructor, the paper itself and not only the score.
Open the prep page with a table: each question, the score, what the learner wrote, and what it means for this
assessment. Then answer in one box:

- What had they **practised by doing**, and how did those questions score?
- What **kind** of question lost the marks (a calculation, a drawing, an explanation of someone's output)?

That answer decides the emphasis. Do not assume the weakness is the one you expected.

## 2. The brief (`BRIEF.md`)

```md
# {Course} {assessment} · {day, date, time, length, room}

## What the instructor said
{Every statement about this assessment, quoted, with its source and date: format, what is on it,
 what is ruled out, what study materials were named, what is allowed on the desk.}

## Ruled out (with source)

## Format

## Study list, in order of likely marks

## The learner's weak spots
{Rows from grading-patterns.md that apply; their own words about what they can and cannot do.}

## Sources
{Path to every file used.}

## Not done
{What you did not read or verify, and why.}
```

Rules for scope:

- The instructor's most recent statement about the assessment is source number one. It outranks the syllabus.
- When the instructor rules something out, **remove it** from the page, so every counter counts only what is
  examinable. Do not merely flag it.
- **One section per study material the instructor names.** A named practice set means its question shapes. A
  named notebook or lab means a "here is the output, explain it" question: give it a chart, a
  who-wins-and-why table and a write-first box using its real numbers.
- Weight by marks: what is worth most, and what lost marks before, gets the most practice.

## 3. The page

Follow [lesson rules](lesson-rules.md). Tabs: Start here (evidence, scope in and out, the plan for the time
left) · one tab per topic (teach from zero, then drill) · The instructor's words · Mock · Your sheet.

The plan on the Start tab is sized to the time that is actually left, and ends with sleep.

## 4. The sheet

Built for the exact size and rule the instructor allows (for example, one side, handwritten).

- A few thumbnail pictures to copy first, each with one line to write under it.
- Then the rules and formulas, **each with a worked number beside it**.
- A first line for the habit that matters most for this learner (for example: Given / Want, and which way).
- An order of importance, so they know what to drop if they run out of room.
- It is for copying by hand. Copying is study.

## 5. The mock

See [quiz rules](quiz-rules.md). Sheet before mock: sitting the mock with the sheet is the real rehearsal.

## 6. Before you hand it over

- Every model answer run or recomputed.
- A screenshot of every picture looked at.
- Facts, scope and notation checked against the sources ([review checklist](review-checklist.md)).
- The [cold read](cold-read.md) passed on this exact file.
- `check_lesson.py` says PASS. A FAIL is never sent, also not the night before.
- A message to the learner: where the page is, the order to work in, and what was not verified.

## 7. Afterwards

Ask for the score and what was asked. Add the grading-patterns row the same day, and note in the learning
record which topics the tally still listed the night before.
