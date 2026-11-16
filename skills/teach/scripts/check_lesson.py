#!/usr/bin/env python3
"""Static checks for a house-style lesson page, run before it is handed to the learner.

    python3 <skill>/scripts/check_lesson.py <lesson.html>

It catches the class of bug that is otherwise only found by opening the page: missing assets,
unmatched tabs, answer boxes with no rubric. Exit code 1 means do not send the page yet.
"""
import os, re, sys
from html.parser import HTMLParser

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class Node:
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent, self.kids, self.text = tag, dict(attrs), parent, [], []

    def cls(self):
        return (self.attrs.get("class") or "").split()

    def all(self):
        for k in self.kids:
            yield k
            yield from k.all()

    def find(self, pred):
        return [n for n in self.all() if pred(n)]

    def content(self):
        return "".join(self.text) + "".join(k.content() for k in self.kids)


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", [], None)
        self.cur = self.root
        self.bad_attrs = []

    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if not re.fullmatch(r"[a-zA-Z_:][-a-zA-Z0-9_:.]*", k):
                self.bad_attrs.append((self.getpos()[0], tag, k))
        n = Node(tag, attrs, self.cur)
        self.cur.kids.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        self.cur.kids.append(Node(tag, attrs, self.cur))

    def handle_endtag(self, tag):
        n = self.cur
        while n is not self.root and n.tag != tag:
            n = n.parent
        if n is not self.root:
            self.cur = n.parent

    def handle_data(self, d):
        self.cur.text.append(d)


def norm(s):
    return re.sub(r"\s+", " ", s.lower().replace("²", "2").replace("³", "3"))


def main(path):
    src = open(path, encoding="utf-8").read()
    t = Tree(); t.feed(src)
    root, errs, warns = t.root, [], []
    here = os.path.dirname(os.path.abspath(path))
    has = lambda c: (lambda n: c in n.cls())

    for line, tag, k in t.bad_attrs:
        errs.append(f"line {line}: <{tag}> has a broken attribute name {k!r} (an unescaped quote inside an attribute?)")

    for a in ("../assets/styles.css", "../assets/lesson.js", "../assets/instrument.js"):
        if a not in src:
            errs.append(f"does not link {a}")
        elif not os.path.exists(os.path.join(here, a)):
            errs.append(f"links {a} but it does not exist next to this lesson")
    if "<style" in src:
        warns.append("inline <style> found; the house style says link assets/styles.css only")

    sayits = root.find(has("sayit"))
    if sayits:
        ins = os.path.join(here, "../assets/instrument.js")
        if os.path.exists(ins) and "buildSayit" not in open(ins, encoding="utf-8").read():
            errs.append("page uses .sayit but this course's assets/instrument.js has no buildSayit; copy assets/instrument.js from the teach skill")
    ids, marks = set(), 0
    for i, b in enumerate(sayits, 1):
        sid = b.attrs.get("data-id") or f"#{i}"
        if not b.attrs.get("data-id"): errs.append(f"sayit {sid}: no data-id (answers would not persist)")
        if sid in ids: errs.append(f"sayit {sid}: duplicate data-id")
        ids.add(sid)
        if not b.attrs.get("data-topic"): warns.append(f"sayit {sid}: no data-topic, so the tally cannot name it")
        if not b.find(has("q")): errs.append(f"sayit {sid}: no .q question")
        rub = b.find(has("rubric"))
        model = b.find(has("model"))
        if not rub: errs.append(f"sayit {sid}: no .rubric"); continue
        rows = [k for k in rub[0].kids if k.tag == "li"]
        if len(rows) < 2: warns.append(f"sayit {sid}: only {len(rows)} rubric row(s); one row per mark-earning element")
        mtext = norm(model[0].content()) if model else ""
        if not mtext.strip(): errs.append(f"sayit {sid}: no .model full-marks answer")
        for r in rows:
            try: marks += float(r.attrs.get("data-pts", "1"))
            except ValueError: errs.append(f"sayit {sid}: data-pts {r.attrs.get('data-pts')!r} is not a number")
            kw = r.attrs.get("data-kw")
            label = norm(r.content())[:60]
            if not kw:
                warns.append(f"sayit {sid}: row '{label}' has no data-kw (no tick will be suggested)"); continue
            try: rx = re.compile(kw, re.I | re.S)
            except re.error as e: errs.append(f"sayit {sid}: data-kw {kw!r} does not compile: {e}"); continue
            if mtext and not rx.search(mtext):
                errs.append(f"sayit {sid}: the full-marks answer does not match its own row '{label}' (data-kw {kw!r}); a correct answer would not be auto-ticked")

    quizzes = root.find(has("quiz"))
    for i, q in enumerate(quizzes, 1):
        opts = q.find(has("opt"))
        right = [o for o in opts if "data-correct" in o.attrs]
        if len(opts) < 2: errs.append(f"quiz {i}: fewer than two options")
        if len(right) != 1: errs.append(f"quiz {i}: {len(right)} options marked data-correct (need exactly 1)")
        for o in opts:
            if not o.attrs.get("data-fb"): warns.append(f"quiz {i}: option '{norm(o.content())[:40]}' has no data-fb; every wrong option should name its mistake")

    parts = [p for e in root.find(has("exam")) for p in e.find(has("part"))]
    for i, p in enumerate(parts, 1):
        need = {"input": p.find(lambda n: n.tag == "input"), "button.check": p.find(lambda n: n.tag == "button" and "check" in n.cls()), ".verdict": p.find(has("verdict"))}
        miss = [k for k, v in need.items() if not v]
        if miss: errs.append(f"exam part {i}: missing {', '.join(miss)}; lesson.js silently skips it")
        if not p.attrs.get("data-answer"): errs.append(f"exam part {i}: no data-answer")

    bars = root.find(lambda n: "data-tabs" in n.attrs or "tabbar" in n.cls())
    panels = {p.attrs.get("data-panel") for p in root.find(has("tabpanel"))}
    for b in bars:
        for btn in b.find(lambda n: n.tag == "button"):
            if btn.attrs.get("data-panel") not in panels:
                errs.append(f"tab button {btn.attrs.get('data-panel')!r} has no matching .tabpanel")

    # A prep page is named for its assessment (…quiz-2…, …midterm…, …final…) or says <body data-kind="prep">.
    prep = re.search(r"quiz|exam|mock|midterm|final|prep", os.path.basename(path), re.I) or 'data-kind="prep"' in src
    if prep and len(sayits) < 8:
        errs.append(f"an exam-prep page with {len(sayits)} write-then-mark boxes; every explain or which-and-why "
                    "item must be a .sayit (references/lesson-rules.md, rule 5). Reading a model answer does not transfer.")
    if sayits and not root.find(lambda n: "data-sayit-tally" in n.attrs):
        warns.append("no [data-sayit-tally]: he cannot see which topics still lose marks")
    if prep and not root.find(has("timer")):
        warns.append("no .timer: a mock should be sat timed")

    print(f"{os.path.basename(path)}: {len(sayits)} write-then-mark boxes ({marks:g} marks), "
          f"{len(quizzes)} multiple choice, {len(parts)} computed parts")
    # Pictures-first gate: a prep page with the right facts and no pictures does not stick.
    raw = open(path, encoding="utf-8").read()
    pics = len(re.findall(r"<svg\b", raw)) + len(re.findall(r"data-w=\"", raw)) + len(re.findall(r"<img\b", raw))
    is_prep = bool(prep)
    if is_prep and pics < 6:
        errs.append(f"only {pics} picture(s): a prep page needs at least 6 (one per idea he must draw, read or compute). "
                    "Build them with assets/pictures.js.")
    if is_prep and not re.search(r"data-panel=\"basics\"", raw):
        errs.append("no 'Basics in pictures' tab (data-panel=\"basics\"): every term must be rebuilt from zero, with a picture, before it is used")
    if not re.search(r"data-panel=\"basics\"", raw):
        warns.append("no 'Basics in pictures' tab: every lesson should rebuild its terms from zero first")
    if pics < 1:
        warns.append("no pictures at all")
    if is_prep and not re.search(r"Say it back", raw):
        warns.append("no 'Say it back' lines: each basics step should end with one sentence to say aloud")
    for w in warns: print("  warn:", w)
    for e in errs: print("  ERROR:", e)
    print("FAIL: fix the errors before sending." if errs else "PASS")
    return 1 if errs else 0


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
