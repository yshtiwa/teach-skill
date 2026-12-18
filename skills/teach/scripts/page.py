"""Read a lesson page the way the learner meets it. Shared by check_lesson.py and cold_read.py.

Two page layouts exist and both are supported:

  shared      links ../assets/lesson.js + instrument.js; .sayit, .quiz, .exam .part, .tabpanel
  standalone  one self-contained file; .drill with .a blanks and .pick tick-boxes, .wf write-first, section.tab
"""
import hashlib, html, json, os, re, shutil, subprocess, tempfile
from html.parser import HTMLParser
from pathlib import Path

VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
BLOCK = {"p", "div", "li", "tr", "h1", "h2", "h3", "h4", "h5", "ul", "ol", "table", "section", "figure",
         "figcaption", "pre", "details", "summary", "blockquote", "nav", "cite", "header", "footer", "br"}


class Node:
    """An element. `kids` holds child elements and text strings, in page order."""
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.parent, self.kids = tag, dict(attrs), parent, []

    def cls(self):
        return (self.attrs.get("class") or "").split()

    def has(self, *names):
        return any(n in self.cls() for n in names)

    def all(self):
        for k in self.kids:
            if isinstance(k, Node):
                yield k
                yield from k.all()

    def find(self, pred):
        return [n for n in self.all() if pred(n)]

    def by(self, *names):
        return self.find(lambda n: n.has(*names))

    def up(self):
        n = self.parent
        while n is not None:
            yield n
            n = n.parent

    def content(self):
        return "".join(k if isinstance(k, str) else k.content() for k in self.kids)

    def line(self):
        return re.sub(r"\s+", " ", self.content()).strip()


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = self.cur = Node("root", [], None)
        self.bad_attrs = []

    def handle_starttag(self, tag, attrs):
        for k, _ in attrs:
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
        self.cur.kids.append(d)


def parse(src):
    t = Tree()
    t.feed(src)
    t.close()
    return t


def sha(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def is_prep(path, src):
    """A prep page is named for its assessment, or says <body data-kind="prep">."""
    return bool(re.search(r"quiz|exam|mock|midterm|final|prep", os.path.basename(path), re.I)
                or 'data-kind="prep"' in src)


# ---------------------------------------------------------------- a real browser, if there is one

def chrome():
    for c in (os.environ.get("CHROME"), "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
              shutil.which("google-chrome"), shutil.which("chromium"), shutil.which("chrome")):
        if c and os.path.exists(c):
            return c
    return None


def dump_dom(path, inject="", ms=8000):
    """The page's HTML after its scripts ran, or None without Chrome. Works on a temporary copy."""
    exe = chrome()
    if not exe:
        return None
    path = Path(path).resolve()
    src = path.read_text(encoding="utf-8")
    base = f'<base href="{html.escape(path.parent.as_uri())}/">'
    src = re.sub(r"(<head[^>]*>)", lambda m: m.group(1) + base, src, count=1) if re.search(r"<head[\s>]", src) else base + src
    i = src.rfind("</body>")
    src = src[:i] + inject + src[i:] if i >= 0 else src + inject
    d = tempfile.mkdtemp()
    try:
        f = Path(d) / "page.html"
        f.write_text(src, encoding="utf-8")
        r = subprocess.run([exe, "--headless=new", "--disable-gpu", "--no-first-run", "--window-size=1100,1400",
                            f"--user-data-dir={d}/profile", "--allow-file-access-from-files",
                            f"--virtual-time-budget={ms}", "--dump-dom", f.as_uri()],
                           capture_output=True, text=True, timeout=90)
    except subprocess.TimeoutExpired:
        return None
    finally:
        shutil.rmtree(d, ignore_errors=True)
    return r.stdout or None


# ---------------------------------------------------------------- the questions on the page

def items(root):
    """Every question, in page order. Each: id, node, kind, key. Kinds: write, number, choice, drill."""
    out = []
    for n in root.all():
        inside = lambda *c: any(u.has(*c) for u in n.up())
        if n.has("sayit"):
            m = n.by("model")
            out.append(dict(node=n, kind="write", model=m[0].line() if m else ""))
        elif n.has("part") and inside("exam"):
            rx = [r for f in n.find(lambda x: "data-accept" in x.attrs) for r in json.loads(f.attrs["data-accept"])]
            out.append(dict(node=n, kind="number", answers=[a for a in (n.attrs.get("data-answer") or "").split("|") if a],
                            accept=rx, tol=n.attrs.get("data-tol"), model=n.attrs.get("data-fb") or n.attrs.get("data-why") or ""))
        elif n.has("quiz"):
            opts = n.by("opt")
            out.append(dict(node=n, kind="choice", right=[o.line() for o in opts if "data-correct" in o.attrs],
                            model=" ".join(o.attrs.get("data-fb") or "" for o in opts if "data-correct" in o.attrs)))
        elif n.has("wf"):
            s = n.by("sol")
            box = next((u for u in n.up() if u.has("drill")), None)   # the question text sits in the drill around the box
            alone = box and len(box.by("wf")) == 1 and not blanks(box) and not ticks(box)
            out.append(dict(node=box if alone else n, kind="write", model=s[0].line() if s else ""))
        elif n.has("drill", "multi") and (blanks(n) or ticks(n)) and not any(u.has("drill") for u in n.up()):
            s = [x for x in n.by("sol") if not any(u.has("wf") for u in x.up())]
            out.append(dict(node=n, kind="drill", model=" ".join(x.line() for x in s)
                            or " ".join(c.parent.attrs.get("data-fb", "") for c in ticks(n) if is_right(c))))
    for i, it in enumerate(out, 1):
        it["id"] = f"Q{i}"
    return out


def blanks(drill):
    return [a for a in drill.by("a") if a.tag in ("input", "select") and not any(u.has("wf") for u in a.up())]


def ticks(drill):
    where = [drill] if drill.has("multi") else drill.by("pick", "multi")
    return [c for p in where for c in p.find(lambda n: n.tag == "input")]


def is_right(tick):
    """A tick-box says so itself (data-c="1"), or the label around it does (data-correct)."""
    return tick.attrs.get("data-c") == "1" or "data-correct" in (tick.parent.attrs if tick.parent else {})


def unread(root, its):
    """Answer fields that belong to no question this tool understands: nobody would check them."""
    known = {id(i["node"]) for i in its}
    return [n for n in root.all() if (n.tag in ("textarea", "select") or n.tag == "input" and
            n.attrs.get("type", "text") in ("text", "number", "checkbox", "radio"))
            and not any(id(u) in known for u in n.up())]


def panels(root):
    return root.find(lambda n: n.has("tabpanel") or (n.tag == "section" and n.has("tab")))


def tab_names(root):
    """Panel id -> the words on its tab button."""
    names = {}
    for b in root.find(lambda n: n.tag == "button"):
        k = b.attrs.get("data-panel") or b.attrs.get("data-t")
        if k:
            names[k] = b.line()
    return names


def panel_id(p):
    return p.attrs.get("data-panel") or p.attrs.get("id") or ""


HIDDEN = ("sol", "model", "rubric", "fb", "verdict", "res", "sayit-bar", "sayit-note", "sayit-score")


def is_hidden(n, in_item):
    """Text the learner only sees after answering, plus script and furniture."""
    return n.tag in ("script", "style", "title", "head", "nav") or (in_item and n.has(*HIDDEN))


def words(node, skip=lambda n: False):
    n = 0
    for k in node.kids:
        if isinstance(k, str):
            n += len(k.split())
        elif k.tag not in ("script", "style", "svg", "nav", "title") and not skip(k):
            n += words(k, skip)
    return n
