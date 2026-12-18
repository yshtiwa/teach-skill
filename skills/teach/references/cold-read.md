# The cold read

A check on format cannot tell whether a page can be learned from. Pages with every part in place were rejected
because a word was used cold, a result was announced, or a question came before its teaching. The cold read tests
exactly that, with someone who has only the page.

## Run it

```bash
python3 <skill>/scripts/cold_read.py prepare <lesson.html> <empty folder>
```

This writes the reader's copy: the page in the order the learner meets it, pictures described in words, every hidden
answer removed. Then start **one fresh subagent** with exactly the prompt the script prints, and nothing else. Do not
tell it the course, the topic, what you were unsure about, or that you hope it passes. A fork of this conversation is
not a cold reader: it has read the sources.

The reader lists every term used before it is explained, answers every question using only what is above it, and redoes
every result from the steps shown. Only after its answers are locked does it see the page's own answers. Then:

```bash
python3 <skill>/scripts/cold_read.py record <lesson.html> <folder>
```

The script decides, not the reader's opinion of the page. It checks the reader's answers against the page's key, and
that the sentence the reader says taught it is really on the page above the question. A miss is any of:

| Miss | The fix |
|---|---|
| A term that stops the reader, used before it is explained | Explain it at first use, or move the explanation up |
| A question that cannot be answered from what is above it | Teach it above the question; do not delete the question to pass |
| A "best" or "smallest" announced without the candidates and their scores | Show each candidate, its score, and the comparison, right there |
| A calculation that cannot be redone, or gives another number | Show the steps; fix the number |
| A pointer to something the page does not print, when it is needed | Print it |

A term stops the reader when a made-up word in its place would leave the passage teaching nothing, and every symbol in
a formula the learner must use counts. Passing mentions are kept as notes. Readers differ on these
borderline words: one calls it a note, the next calls it a miss. So after a FAIL, fix the notes in the same pass as the
misses, usually with half a sentence at first use. It saves a whole extra read.

## The record

`cold-reads/<lesson>.json` beside the lesson holds the verdict, the date, every miss, and a fingerprint of the exact
file. `check_lesson.py` fails without it, fails when the verdict is FAIL, and fails when the page was edited since. So
fix everything first, then read again with a **new** reader. Never write or edit a record by hand.

If no subagent can be started here, the page is not cleared. Say so, and do not send it.

## What it cannot see

The reader works from text and the described shapes of pictures. It does not see overlapping labels or colours, it has
no sources, so it cannot tell that a page teaches the wrong thing consistently, and it does not know the exam. Those
stay with the author: screenshots, fact checks, and the exam brief.
