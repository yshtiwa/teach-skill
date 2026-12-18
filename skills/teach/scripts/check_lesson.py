#!/usr/bin/env python3
"""The gate a lesson page passes before the learner sees it.

    python3 <skill>/scripts/check_lesson.py <lesson.html>            the gate: format, controls and cold read
    python3 <skill>/scripts/check_lesson.py --building <lesson.html> while building: everything but the cold read

PASS needs all three:
  1. Format    the page has its parts, pictures, practice, and teaches before it asks.
  2. Controls  the page is opened in headless Chrome; every tab, check and reveal is clicked, and the page's own
               right answers must be marked right. Skipped with a warning when Chrome is not installed.
  3. Cold read a separate reader who saw only this page could follow it (scripts/cold_read.py). The record is tied
               to the exact file, so any edit after the cold read means reading again.

Exit code 1 means do not send the page.
"""
import json, os, re, sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import page as P

MIN_PRACTICE, MIN_PICTURES = 8, 6
MAX_WORDS = 20000          # a 14,600-word page was finished and scored full marks; a 23,800-word page was abandoned in tab 1
TEACH_WORDS = 40           # explanation (or a picture) that must come before the first question of a teaching tab
PER_QUESTION = 30          # words of teaching per question in a topic tab. A page rejected as "just questions" had 5 to 25;
                           # its rebuilt version had 89 or more, and the full-marks page 137 or more
TEST_TAB = re.compile(r"mock|predict|quiz|exam|final|test|drill|check|practi[cs]e|recogni|write|mark|say it|last|sheet|"
                      r"rapid|trap|canvas|all \d+|from blank", re.I)


def norm(s):
    return re.sub(r"\s+", " ", s.lower().replace("²", "2").replace("³", "3"))


def without_code(src):
    """The page with script and style bodies emptied: a comment inside a script is not a link."""
    return re.sub(r"(?is)(<(script|style)\b[^>]*>).*?(</\2>)", r"\1\3", src)


def check_assets(src, here, errs):
    """The shared layout loads its style and behaviour from ../assets/."""
    for a in ("styles.css", "lesson.js", "instrument.js"):
        linked = re.search(r"""<(?:link|script)[^>]+(?:href|src)=["']([^"']*/%s)["']""" % re.escape(a), src)
        if not linked:
            errs.append(f"does not link ../assets/{a}")
        elif not os.path.exists(os.path.join(here, linked.group(1))):
            errs.append(f"links {linked.group(1)} but it does not exist next to this lesson")


def check_parts(root, errs, warns):
    sayits = root.by("sayit")
    ids = set()
    for i, b in enumerate(sayits, 1):
        sid = b.attrs.get("data-id") or f"#{i}"
        if not b.attrs.get("data-id"): errs.append(f"sayit {sid}: no data-id (answers would not persist)")
        if sid in ids: errs.append(f"sayit {sid}: duplicate data-id")
        ids.add(sid)
        if not b.attrs.get("data-topic"): warns.append(f"sayit {sid}: no data-topic, so the tally cannot name it")
        if not b.by("q"): errs.append(f"sayit {sid}: no .q question")
        rub, model = b.by("rubric"), b.by("model")
        if not rub: errs.append(f"sayit {sid}: no .rubric"); continue
        rows = [k for k in rub[0].kids if isinstance(k, P.Node) and k.tag == "li"]
        if len(rows) < 2: warns.append(f"sayit {sid}: only {len(rows)} rubric row(s); one row per mark-earning element")
        mtext = norm(model[0].content()) if model else ""
        if not mtext.strip(): errs.append(f"sayit {sid}: no .model full-marks answer")
        for r in rows:
            try: float(r.attrs.get("data-pts", "1"))
            except ValueError: errs.append(f"sayit {sid}: data-pts {r.attrs.get('data-pts')!r} is not a number")
            kw, label = r.attrs.get("data-kw"), norm(r.content())[:60]
            if not kw:
                warns.append(f"sayit {sid}: row '{label}' has no data-kw (no tick will be suggested)"); continue
            try: rx = re.compile(kw, re.I | re.S)
            except re.error as e: errs.append(f"sayit {sid}: data-kw {kw!r} does not compile: {e}"); continue
            if mtext and not rx.search(mtext):
                errs.append(f"sayit {sid}: the full-marks answer does not match its own row '{label}' (data-kw {kw!r}); a correct answer would not be auto-ticked")
    if sayits and not root.find(lambda n: "data-sayit-tally" in n.attrs):
        warns.append("no [data-sayit-tally]: the learner cannot see which topics still lose marks")

    for i, q in enumerate(root.by("quiz"), 1):
        opts = q.by("opt")
        right = [o for o in opts if "data-correct" in o.attrs]
        if len(opts) < 2: errs.append(f"quiz {i}: fewer than two options")
        if len(right) != 1: errs.append(f"quiz {i}: {len(right)} options marked data-correct (need exactly 1)")
        for o in opts:
            if not o.attrs.get("data-fb"): warns.append(f"quiz {i}: option '{norm(o.content())[:40]}' has no data-fb; every wrong option should name its mistake")

    for i, p in enumerate([p for e in root.by("exam") for p in e.by("part")], 1):
        need = {"input": p.find(lambda n: n.tag == "input"), "button.check": p.find(lambda n: n.tag == "button" and n.has("check")), ".verdict": p.by("verdict")}
        miss = [k for k, v in need.items() if not v]
        if miss: errs.append(f"exam part {i}: missing {', '.join(miss)}; lesson.js silently skips it")
        if not p.attrs.get("data-answer") and not p.find(lambda n: "data-accept" in n.attrs): errs.append(f"exam part {i}: no data-answer")

    for d in root.by("drill"):
        bl, tk = P.blanks(d), P.ticks(d)
        if not bl and not tk: continue
        h = d.find(lambda n: n.tag in ("h3", "h4"))
        name = f"drill '{(h[0] if h else d).line()[:40]}'"
        if not d.find(lambda n: n.tag == "button" and n.has("chk")): errs.append(f"{name}: no check button")
        if not d.by("sol"): warns.append(f"{name}: no worked solution")
        for b in bl:
            key = b.attrs.get("data-a") or b.attrs.get("data-t")
            if not key: errs.append(f"{name}: a blank has no answer (data-a or data-t)"); continue
            if b.tag == "select":
                opts = [o.attrs.get("value", o.line()) for o in b.find(lambda n: n.tag == "option")]
                if b.attrs.get("data-a") not in opts: errs.append(f"{name}: the answer {key!r} is not one of the choices in its own menu")
        for c in tk:
            if c.attrs.get("data-c") not in ("0", "1"): errs.append(f"{name}: a tick-box has no data-c=0/1")

    for w in root.by("wf"):
        miss = [k for k, ok in (("textarea", w.find(lambda n: n.tag == "textarea")), ("button", w.find(lambda n: n.tag == "button")), (".sol", w.by("sol"))) if not ok]
        if miss: errs.append(f"write-first box '{w.line()[:40]}': missing {', '.join(miss)}")

    have = {P.panel_id(p) for p in P.panels(root)}
    for k, name in P.tab_names(root).items():
        if have and k not in have: errs.append(f"tab button '{name}' has no matching panel")


def teaching_before(node, stop):
    """(words of explanation, pictures) met inside node before the question `stop`; None for stop = whole node."""
    n = pics = 0
    def walk(x):
        nonlocal n, pics
        for k in x.kids:
            if k is stop: return True
            if isinstance(k, str): n += len(k.split()); continue
            if k.tag in ("script", "style", "nav", "title", "button"): continue
            if k.tag in ("svg", "img", "canvas") or "data-w" in k.attrs: pics += 1; continue
            if k.has("exam", "quiz", "sayit", "drill", "wf", "recall"):
                if stop is not None and stop in k.all(): return True
                continue
            if walk(k): return True
        return False
    walk(node)
    return n, pics


def check_teaching(root, qs, errs):
    """Teach each thing above the question that asks for it. A crude floor; the cold reader does the real test."""
    ps, names = P.panels(root), P.tab_names(root)
    if not ps:
        if qs:
            n, pics = teaching_before(root, qs[0]["node"])
            if n < TEACH_WORDS and not pics: errs.append("the page opens with a question; teach first, ask below")
        return
    for p in ps:
        mine = [q for q in qs if p in q["node"].up()]
        name = names.get(P.panel_id(p), P.panel_id(p))
        if not mine or TEST_TAB.search(name + " " + P.panel_id(p)): continue
        n, pics = teaching_before(p, mine[0]["node"])
        if n < TEACH_WORDS and not pics:
            errs.append(f"tab '{name}' asks its first question after {n} words and no picture; teach the answer above the question")
        own = {id(q["node"]) for q in mine}
        each = P.words(p, lambda n: id(n) in own or n.has("sol", "rubric", "model")) / len(mine)
        if each < PER_QUESTION:
            errs.append(f"tab '{name}' is mostly questions: {len(mine)} questions and only about {each:.0f} words of teaching for each")


def drive(path, errs, warns):
    js = (Path(__file__).resolve().parent / "drive.js").read_text(encoding="utf-8")
    if not P.chrome():
        warns.append("Chrome not found: no button, tab or answer key on this page was tested"); return
    dom = P.dump_dom(path, f"<script>{js}</script>", ms=20000)
    found = P.parse(dom or "").root.find(lambda n: n.attrs.get("id") == "drive-report")
    if not found:
        errs.append("opening the page in Chrome did not finish; open it by hand and find out why"); return
    r = json.loads(found[-1].content())
    for e in dict.fromkeys(r["errors"]): errs.append(f"script error on the page: {e}")
    for t in r["deadTabs"]: errs.append(f"tab '{t}' does not open its own panel")
    for t in r["blank"]: errs.append(f"tab '{t}' opens a blank panel")
    for t in r["wrong"]: errs.append(f"answer key: {t}")
    for t in r["dead"]: errs.append(f"dead control: {t}")
    print(f"  opened in Chrome: {r['tabs']} tabs and {r['checked']} checks clicked")


def main(argv):
    building = "--building" in argv
    argv = [a for a in argv if a != "--building"]
    if len(argv) != 1: sys.exit(__doc__)
    path = argv[0]
    src = open(path, encoding="utf-8").read()
    here = os.path.dirname(os.path.abspath(path))
    tree = P.parse(src)
    errs, warns = [], []
    for line, tag, k in tree.bad_attrs:
        errs.append(f"line {line}: <{tag}> has a broken attribute name {k!r} (an unescaped quote inside an attribute?)")

    markup = without_code(src)
    standalone = "<style" in src and not re.search(r"""<(?:link|script)[^>]+(?:href|src)=["'][^"']*assets/""", markup)
    if not standalone: check_assets(markup, here, errs)

    dom = P.dump_dom(path)
    root = P.parse(dom).root if dom else tree.root
    check_parts(tree.root, errs, warns)
    qs = P.items(root)
    stray = P.unread(root, qs)
    if stray: warns.append(f"{len(stray)} input field(s) are not in a question this checker can read (fine for a calculator; if one is a question, nobody tested it); first: '{stray[0].parent.line()[:60]}'")
    kinds = {k: sum(q["kind"] == k for q in qs) for k in ("write", "number", "choice", "drill")}
    nblank = sum(len(P.blanks(q["node"])) + len(P.ticks(q["node"])) for q in qs if q["kind"] == "drill")
    pics = sum(1 for n in root.all() if n.tag in ("svg", "canvas", "img") and not any(u.tag in ("button", "svg") for u in n.up()))
    if not dom: pics += len(root.find(lambda n: "data-w" in n.attrs))
    hid = lambda n: n.has("sol", "rubric", "model")
    nwords = P.words(root, hid)
    minutes = round(nwords / 200 + 2 * kinds["write"] + kinds["number"] + 0.5 * kinds["choice"] + 0.4 * nblank)
    print(f"{os.path.basename(path)}: {'standalone' if standalone else 'shared'} layout, {nwords:,} words, {pics} pictures, "
          f"{kinds['write']} write-first, {kinds['drill']} drills ({nblank} blanks), {kinds['number']} computed, "
          f"{kinds['choice']} multiple choice. About {minutes // 60} h {minutes % 60:02d} min to work through.")

    prep = P.is_prep(path, src)
    if prep and len(qs) < MIN_PRACTICE:
        errs.append(f"an exam-prep page with {len(qs)} practice questions (need {MIN_PRACTICE}): the learner must produce answers, not only read them")
    if prep and pics < MIN_PICTURES:
        errs.append(f"only {pics} picture(s): a prep page needs at least {MIN_PICTURES}, one per idea to draw, read or compute")
    if not prep and pics < 1:
        errs.append("no pictures: every lesson needs at least one per new idea")
    check_teaching(root, qs, errs)
    if nwords > MAX_WORDS:
        errs.append(f"{nwords:,} words: too long to finish (limit {MAX_WORDS:,}). Cut it or split it by what is worth most marks")
    have = next((n.attrs["data-minutes"] for n in root.all() if n.tag == "body" and n.attrs.get("data-minutes")), None)
    if have and have.isdigit() and minutes > int(have):
        errs.append(f"needs about {minutes} min but the learner has {have} (body data-minutes). Cut the lowest-mark sections")
    elif prep and not have:
        warns.append('no <body data-minutes="…">: say how many minutes the learner has, so the length can be checked')
    if prep and not root.find(lambda n: n.has("timer") or n.attrs.get("id") == "timer"):
        warns.append("no timer: a mock should be sat timed")

    drive(path, errs, warns)

    if not building:
        import cold_read
        ok, why = cold_read.status(path)
        if ok: print("  cold read:", why)
        else: errs.append(f"cold read: {why}")

    for w in warns: print("  warn:", w)
    for e in errs: print("  ERROR:", e)
    if errs: print("FAIL: do not send this page. Fix the errors, then run this again.")
    elif building: print("FORMAT OK. Not cleared to send: run the cold read, then this check without --building.")
    else: print("PASS")
    return 1 if errs else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
