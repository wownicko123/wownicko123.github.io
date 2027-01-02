#!/usr/bin/env python3
"""Build the paper pages.

    python3 papers/build.py                       rebuild every page and the list
    python3 papers/build.py --standalone SLUG OUT  also write one paper as a single file

Each paper is one file, papers/src/YYYY-MM-DD-name.html: a <!--meta {...} --> comment, then the
page body. The banner, background and footer are copied from index.html, so they always match it.
"""
import datetime as dt, hashlib, html, json, pathlib, re, sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
SITE = "https://wownicko123.github.io"
COFFEE = "https://buymeacoffee.com/nickgardnei"
NEED = ("title", "paper_title", "authors", "institutions", "headline", "summary", "topic", "arxiv", "status", "minutes")
AI_NOTE = ("An AI assistant chooses each paper, reads it in full and writes the explainer. "
           "Check the original paper before relying on a figure.")
TOPICS = json.loads((HERE / "topics.json").read_text("utf-8"))
TOPIC = {t["id"]: t for t in TOPICS}
esc = html.escape


def nice(d, weekday=False):
    return f"{d:%A} {d.day} {d:%B %Y}" if weekday else f"{d.day} {d:%B %Y}"


def read(path):
    """Read one source file and refuse anything that should not go on a public page."""
    raw, slug, bad = path.read_text("utf-8"), path.stem, []
    m = re.match(r"\s*<!--meta\s*(\{.*?\})\s*-->", raw, re.S)
    if not m:
        sys.exit(f"{path.name}: no <!--meta {{...}} --> comment at the top")
    p = json.loads(m.group(1))
    body = raw[m.end():].strip()
    bad += [f"meta has no {k}" for k in NEED if not p.get(k)]
    if not re.fullmatch(r"\d{4}-\d\d-\d\d-[a-z0-9]+(-[a-z0-9]+)*", slug):
        bad.append("the file name must be YYYY-MM-DD-short-name.html in lower case")
    else:
        p["day"] = dt.date.fromisoformat(slug[:10])
    if p.get("topic") not in TOPIC:
        bad.append(f"topic must be one of {', '.join(TOPIC)}")
    if not re.fullmatch(r"\d{4}\.\d{4,5}", str(p.get("arxiv", ""))):
        bad.append("arxiv must look like 2612.49492")
    elif f"arxiv.org/abs/{p['arxiv']}" not in body:
        bad.append("the page does not link to the paper on arXiv")
    if not isinstance(p.get("authors"), list) or not all(isinstance(a, str) and " " in a for a in p.get("authors") or [""]):
        bad.append("authors must list every author by full name, in the paper's order")
    extract = re.search(r'(?s)<dl class="extract">(.*?)</dl>', body)
    words = len(re.sub(r"<[^>]+>", " ", extract.group(1)).split()) if extract else 0
    if not 60 <= words <= 170 or extract.start() > body.find('class="navw"'):
        bad.append(f'the page must start with a summarised extract: a <dl class="extract"> of 60 to 170 words before the section links (found {words})')
    gains = re.search(r'(?s)<ul class="gains">(.*?)</ul>', body)
    if body.find('<figure class="brief">') < 0 or body.find('<figure class="brief">') > body.find('<dl class="extract">'):
        bad.append('the executive summary must start with a simple diagram: <figure class="brief"> before the extract')
    if not gains or gains.group(1).count("<li>") < 3 or gains.start() > body.find('class="navw"'):
        bad.append('the executive summary must list at least 3 benefits: <ul class="gains"> before the section links')
    diagrams = re.findall(r'(?s)<figure class="arch">.*?</figure>', body)
    if 'id="architecture"' not in body or not diagrams or any(d.count('class="node') < 3 or "<figcaption>" not in d for d in diagrams):
        bad.append('the page needs an id="architecture" section with at least one <figure class="arch"> diagram of 3 or more parts and a <figcaption>')
    # the maths must be readable without a maths background: a plain reading, a key for every symbol, a glossary
    plain = lambda s: re.sub(r"<[^>]+>", " ", html.unescape(s))
    keys = re.findall(r'(?s)<dl class="sym">(.*?)</dl>', body)
    defined = set(re.findall(r"[^\W\d_]+", " ".join(plain(x) for k in keys for x in re.findall(r"(?s)<dt>(.*?)</dt>", k))))
    used = {plain(x).strip() for x in re.findall(r"(?s)<mi[^>]*>(.*?)</mi>", re.sub(r'(?s)<dl class="sym">.*?</dl>', "", body))} - {""}
    blocks = re.findall(r'(?s)<div class="eqs">.*?(?=<div class="fig">|</section>)', body)
    if 'id="maths"' not in body or not blocks:
        bad.append('the page needs an id="maths" section with its equations in <div class="eqs">')
    if any('class="sym"' not in b or 'class="read"' not in b for b in blocks):
        bad.append('every <div class="eqs"> needs a plain reading (<p class="read">) and a key to its symbols (<dl class="sym">)')
    bad += [f"symbol never explained in a <dl class=\"sym\"> key: {s}" for s in sorted(used - defined)]
    words = re.search(r'(?s)id="words".*?<dl class="gloss">(.*?)</dl>', body)
    if not words or words.group(1).count("<dt>") < 10:
        bad.append('the page needs an id="words" glossary: a <dl class="gloss"> that explains at least 10 terms in plain words')
    for need in ('class="hero"', "<h1>", 'id="limits"', "@@META@@", "@@CREDIT@@"):
        if need not in body:
            bad.append(f"the page has no {need}")
    controls = len(re.findall(r'<button(?![^>]*class="(?:cp|node))', body)) + len(re.findall(r'<input[^>]*type="range"|<select', body))
    if controls < 4 or 'id="demo"' not in body or "<script>" not in body:
        bad.append(f"every page must be interactive: it needs a working id=\"demo\" section and at least 4 controls, and has {controls}")
    ids = re.findall(r'\sid="([^"]+)"', body)
    bad += [f"id used twice: {i}" for i in sorted({i for i in ids if ids.count(i) > 1})]
    bad += [f"id belongs to the site: {i}" for i in ids if i in ("main", "net", "wall", "bgVideo", "soundBtn", "soundLabel", "tip")]
    if re.search(r"<(script|link|img|iframe|video|audio|source)[^>]*(src|href)\s*=\s*[\"']?(https?:)?//", body, re.I) or re.search(r"<form|@import|\bfetch\(|XMLHttpRequest|sendBeacon", body):
        bad.append("the page loads or sends something outside this site")
    text = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?s)<(style|script|pre|math)\b.*?</\1>", " ", body)))
    first = re.findall(r".{0,30}\b(?:I|I'm|I've|my|My|mine)\b.{0,30}", text)
    bad += [f"first person reads as Nick, reword: {x.strip()}" for x in first]
    if bad:
        sys.exit(f"{path.name}:\n  - " + "\n  - ".join(bad))
    p.update(slug=slug, body=body)
    return p


def body_of(p):
    line = f"{nice(p['day'], True)} · {p['minutes']} minute read · {p['status']}"
    credit = (f'<p class="credit"><b>Research by {esc(names(p))}</b>{esc(p["institutions"])}. '
              f'<a href="https://arxiv.org/abs/{p["arxiv"]}">Read the original paper</a></p>')
    return p["body"].replace("@@META@@", esc(line)).replace("@@CREDIT@@", credit)


def names(p):
    a = p["authors"]
    return a[0] if len(a) == 1 else ", ".join(a[:-1]) + " and " + a[-1]


def credit_box(p):
    return (f'<h2>Credit</h2><p>The research, results and ideas on this page belong to {esc(names(p))} ({esc(p["institutions"])}). '
            f'This is an independent explainer, not written or endorsed by them.</p>'
            f'<p class="note">{esc(", ".join(p["authors"]))} ({p.get("year") or "20" + p["arxiv"][:2]}). <a href="https://arxiv.org/abs/{p["arxiv"]}">{esc(p["paper_title"])}</a>. arXiv {p["arxiv"]}.</p>')


def shell():
    """The banner, background and footer from the main page, with addresses that work from any folder."""
    index = (ROOT / "index.html").read_text("utf-8")
    def cut(a, b):
        i = index.index(a)
        return index[i:index.index(b, i) + len(b)]
    bg, top, foot = cut('<div class="bg"', '<div class="bg-grain"></div>\n</div>'), cut('<header class="top">', "</header>"), cut('<footer class="foot">', "</footer>")
    out = [re.sub(r'(src|poster|href)="assets/', r'\1="/assets/', s) for s in (bg, top, foot)]
    out[1] = re.sub(r'href="#', 'href="/#', out[1]).replace('data-route="papers"', 'data-route="papers" aria-current="page"')
    return out


def version(*names):
    return hashlib.sha256(b"".join((ROOT / n).read_bytes() for n in names)).hexdigest()[:8]


def page(p, newer, older, parts):
    bg, top, foot = parts
    url = f"{SITE}/papers/{p['slug']}/"
    v = version("papers/components.css", "papers/site.css", "papers/shell.js", "js/network.js", "js/wall.js", "js/analytics.js")
    step = lambda q, label: f'<p><span>{label}</span><a href="/papers/{q["slug"]}/">{esc(q["headline"])}</a></p>' if q else ""
    more = step(older, "Earlier paper") + step(newer, "Later paper")
    return f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(p['title'])}: {esc(p['headline'])} | Nick Gardner</title>
<meta name="description" content="{esc(p['summary'])}">
<meta name="theme-color" content="#04050b">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="canonical" href="{url}">
<meta property="og:url" content="{url}">
<meta property="og:type" content="article">
<meta property="og:title" content="{esc(p['headline'])}">
<meta property="og:description" content="{esc(p['summary'])}">
<meta property="og:image" content="{SITE}/assets/night-drive.jpg">
<meta property="article:published_time" content="{p['day'].isoformat()}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/assets/fonts/michroma-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/papers/site.css?v={v}">
<link rel="stylesheet" href="/papers/components.css?v={v}">
</head>
<body>

{bg}

<a class="skip" href="#main">Skip to content</a>

{top}

<main class="paper" id="main" tabindex="-1">
<div class="in crumbs"><a href="/#papers">Frontier research</a><a class="tag" href="/#papers-{p['topic']}">{esc(TOPIC[p['topic']]['title'])}</a><a class="tag" href="#ai-guided">AI-guided</a></div>
{body_of(p)}
<section class="end"><div class="in">
<div class="box">{credit_box(p)}</div>
<div class="box"><h2 id="ai-guided">AI-guided</h2><p>{AI_NOTE}</p>
<p>If this saved you some reading, you can buy me a coffee.</p><a class="cup" href="{COFFEE}" target="_blank" rel="noopener noreferrer">Buy me a coffee</a></div>
<nav class="more" aria-label="More papers">{more}<p><span>Browse by category</span><a href="/#papers">Frontier research</a></p></nav>
</div></section>
</main>

{foot}

<script src="/js/network.js?v={v}"></script>
<script src="/js/wall.js?v={v}"></script>
<script src="/papers/shell.js?v={v}"></script>
<script src="/js/analytics.js?v={v}"></script>
</body>
</html>
"""


def standalone(p):
    css = (HERE / "standalone.css").read_text("utf-8") + (HERE / "components.css").read_text("utf-8")
    about = f"Paper of the day for {nice(p['day'])}, arXiv {p['arxiv']}. Topic: {TOPIC[p['topic']]['title']}. {p['summary']}"
    return f"""<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paper of the day: {esc(p['title'])}</title>
<meta name="claude:search" content="{esc(about)}">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Space+Grotesk:wght@500;600&display=swap">
<style>
{css}</style>
</head>
<body>
<main class="paper">
{body_of(p)}
<section><div class="in">{credit_box(p)}</div></section>
</main>
</body>
</html>
"""


def main():
    papers = sorted((read(f) for f in (HERE / "src").glob("*.html")), key=lambda p: p["slug"], reverse=True)
    seen = [p["arxiv"] for p in papers]
    if len(set(seen)) != len(seen):
        sys.exit("the same arXiv paper appears twice")
    parts = shell()
    for i, p in enumerate(papers):
        out = HERE / p["slug"] / "index.html"
        out.parent.mkdir(exist_ok=True)
        out.write_text(page(p, papers[i - 1] if i else None, papers[i + 1] if i + 1 < len(papers) else None, parts), "utf-8")
    listing = {"note": AI_NOTE, "topics": TOPICS, "papers": [
        {"slug": p["slug"], "date": p["day"].isoformat(), **{k: p[k] for k in ("title", "paper_title", "authors", "headline", "summary", "topic", "arxiv", "minutes")}} for p in papers]}
    (HERE / "papers.js").write_text("/* Written by papers/build.py. Edit papers/src instead. */\nwindow.PAPERS = " + json.dumps(listing, ensure_ascii=False, indent=1) + ";\n", "utf-8")
    (HERE / "index.html").write_text('<!DOCTYPE html>\n<html lang="en-GB"><head><meta charset="utf-8"><title>Frontier research | Nick Gardner</title>\n<link rel="canonical" href="' + SITE + '/#papers"><meta http-equiv="refresh" content="0; url=/#papers"></head>\n<body><p><a href="/#papers">Frontier research</a></p></body></html>\n', "utf-8")
    main_page = ROOT / "index.html"
    text = main_page.read_text("utf-8")
    main_page.write_text(re.sub(r'(papers/papers\.js\?v=)[^"]+', lambda m: m.group(1) + version("papers/papers.js"), text), "utf-8")
    print(f"{len(papers)} papers built:", *(f"  {p['slug']}  [{p['topic']}]" for p in papers), sep="\n")
    if "--standalone" in sys.argv:
        slug, out = sys.argv[sys.argv.index("--standalone") + 1:][:2]
        pathlib.Path(out).write_text(standalone(next(p for p in papers if p["slug"] == slug)), "utf-8")
        print("standalone page:", out)


main()
