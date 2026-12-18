#!/usr/bin/env python3
"""Where the learner stands in each course, and which work still decides the grade. Read before planning exam prep.

    python3 <skill>/scripts/stakes.py              every course in progress
    python3 <skill>/scripts/stakes.py 621          only courses whose code contains "621"

The grade maths is not repeated here: it is borrowed from the learner's own grades_report.py (Canvas scores plus the
syllabus weights in sources.json beside it). Set GRADES_DIR if that folder is not ~/canvas-daily,
and GRADES_PYTHON if it needs a particular Python. The Canvas token is
read into memory from that folder's .env for this one run; it is never printed, copied or passed on.

Exit codes: 0 read. 2 could not read (dead token, no network, no setup). On 2, do NOT plan as if the grades were fine:
say they could not be read, and use the weights in COURSE.md and the scores in grading-patterns.md.
"""
import importlib.util, json, os, subprocess, sys
from pathlib import Path

sys.dont_write_bytecode = True      # read-only: leave no __pycache__ in the grades folder
HERE = Path(os.environ.get("GRADES_DIR", Path.home() / "canvas-daily")).expanduser()


def stop(why):
    print(f"GRADES NOT READ: {why}\nDo not treat this as 'no courses'. Use COURSE.md weights and graded papers, and say so.")
    sys.exit(2)


def right_python():
    """grades_report.py needs `requests`. If this Python lacks it, hand over to one that has it."""
    if importlib.util.find_spec("requests") or os.environ.get("STAKES_HANDED_OVER"): return
    home = Path.home()
    for p in (os.environ.get("GRADES_PYTHON"), home / "anaconda3/bin/python3", home / "miniconda3/bin/python3", "/opt/anaconda3/bin/python3"):
        if p and Path(p).exists() and subprocess.run([str(p), "-c", "import requests"], capture_output=True).returncode == 0:
            os.execve(str(p), [str(p), *sys.argv], {**os.environ, "STAKES_HANDED_OVER": "1"})
    stop("no Python with the requests package was found. Set GRADES_PYTHON")


def load_env():
    f = HERE / ".env"
    if os.environ.get("CANVAS_TOKEN") or not f.exists(): return
    for line in f.read_text(encoding="utf-8").splitlines():
        k, eq, v = line.strip().replace("export ", "", 1).partition("=")
        if eq and k.strip() in ("CANVAS_TOKEN", "CANVAS_BASE_URL"):
            os.environ.setdefault(k.strip(), v.strip().strip("'\""))


def token_works(cd):
    """canvas_daily.api() answers [] for a dead token, the same as for no courses. So ask Canvas who this is first."""
    try: r = cd.SESSION.get(f"{cd.BASE_URL}/api/v1/users/self", timeout=30)
    except Exception as e: stop(f"could not reach Canvas ({type(e).__name__})")
    if r.status_code == 401: stop("the Canvas token is dead or revoked (HTTP 401). A new one is needed")
    if r.status_code != 200: stop(f"Canvas answered HTTP {r.status_code}")


def progress(cd, cid):
    """Group name -> (pieces graded, pieces in all). A group with 3 of 7 quizzes graded is not decided yet."""
    out = {}
    for g in cd.api(f"/courses/{cid}/assignment_groups", params={"include[]": ["assignments", "submission"]}) or []:
        a = [x for x in g.get("assignments") or [] if x.get("points_possible")]
        out[g.get("name")] = (sum((x.get("submission") or {}).get("score") is not None for x in a), len(a))
    return out


def stakes(rows, done):
    """rows: (name, weight, earned % or None). Returns (points banked, weight decided, [(name, open weight, note)])."""
    banked = decided = 0.0
    todo = []
    for name, w, earned in rows:
        k, n = done.get(name, (0, 0))
        share = (k / n if n else 1.0) if earned is not None else 0.0
        decided += w * share
        banked += w * share * (earned or 0) / 100
        if w * (1 - share) > 0.01:
            todo.append((name, w * (1 - share), f"{k} of {n} graded" if k else "nothing graded"))
    return banked, decided, sorted(todo, key=lambda t: -t[1])


def main(argv):
    if not (HERE / "grades_report.py").exists(): stop(f"no grades_report.py in {HERE}")
    right_python()
    load_env()
    if not (os.environ.get("CANVAS_TOKEN") and os.environ.get("CANVAS_BASE_URL")): stop("CANVAS_TOKEN / CANVAS_BASE_URL are not set")
    spec = importlib.util.spec_from_file_location("grades_report", HERE / "grades_report.py")
    gr = importlib.util.module_from_spec(spec)
    try: spec.loader.exec_module(gr)
    except SystemExit as e: stop(str(e))
    cd = gr.cd
    token_works(cd)
    courses = cd.api("/courses", params={"enrollment_state": "active", "include[]": "total_scores"})
    if not courses: stop("Canvas returned no active courses for a working token")

    grading = json.loads((HERE / "sources.json").read_text(encoding="utf-8")).get("_grading") or {}
    want = argv[0].lower() if argv else ""
    board, shown = [], 0
    for c in sorted(courses, key=lambda c: c.get("course_code") or ""):
        code, name = c.get("course_code") or "", c.get("name") or ""
        if any(s in (code + " " + name).lower() for s in gr.SKIP) or want not in code.lower(): continue
        e = (c.get("enrollments") or [{}])[0]
        cur = e.get("computed_current_score")
        key = next((k for k in (code, code.rsplit("-", 1)[0]) if k in grading), None)
        g = grading.get(key) or {}
        cuts = g.get("cutoffs") or grading.get("_default_cutoffs")
        src, rows = gr.course_detail(c["id"], g)
        shown += 1
        print(f"\n{code}")
        if cur is None: print("  No score in Canvas yet.")
        else: print(f"  {cur:.1f}% on the work graded so far. Estimated letter: {gr.letter(cur, cuts)} (estimated: Canvas gives no letters"
                    + ("" if g.get("cutoffs") else "; default cut-offs, not this course's syllabus") + ")")
        if not rows: print("  No weights known for this course. Take them from the syllabus."); continue
        if src != "Canvas assignment groups":
            print(f"  Weights from {src}. Canvas has none, so it cannot say which of these are already decided:")
            for n, w, _ in sorted(rows, key=lambda r: -r[1]):
                print(f"    {w:>5g}%  {n}"); board.append((w, code, n, "check whether it is graded"))
        else:
            banked, decided, todo = stakes(rows, progress(cd, c["id"]))
            print(f"  About {decided:.0f}% of the grade is decided, {100 - decided:.0f}% is open.")
            for n, w, note in todo:
                print(f"    {w:>5.1f}% open  {n} ({note})"); board.append((w, code, n, note))
            left = 100 - decided
            if left > 2 and decided > 0:
                for floor, L in cuts or []:
                    need = (floor - banked) / left * 100
                    if need <= 100 and floor > 0:
                        print(f"  Best letter still reachable (estimated): {L}, needing {max(0, need):.0f}% on everything left."); break
        for r in g.get("rules") or []: print(f"  Rule: {r.get('text')} {r.get('implication', '')}")
        if g.get("note"): print(f"  Note: {g['note']}")
    if not shown: stop(f"no course matches {want!r}" if want else "only non-course shells found")
    if board:
        print("\nWhat decides grades, biggest first. Give it time in this order:")
        for w, code, n, note in sorted(board, key=lambda b: -b[0])[:8]: print(f"  {w:>5.1f}%  {code}  {n} ({note})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
