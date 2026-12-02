"""Export the publication map as a PNG or as a standalone interactive page."""

import argparse
import base64
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

from bs4 import BeautifulSoup
from jinja2 import Environment, StrictUndefined
from markdown import markdown
from markupsafe import Markup
from playwright.sync_api import sync_playwright
import yaml


ROOT = Path(__file__).resolve().parents[1]
PNG_MARKER = "data:image/png;base64,"


def png_uri(data):
    return PNG_MARKER + base64.b64encode(data).decode("ascii")


def validate_topics(areas, entries):
    entry_ids = [entry.get("id") for entry in entries]
    known = set(entry_ids)
    if not known or not all(known) or len(known) != len(entry_ids):
        raise ValueError("Each citation must have a unique, nonempty ID.")

    area_keys = [area["key"] for area in areas]
    topics = [topic for area in areas for topic in area["topics"]]
    topic_keys = [topic["key"] for topic in topics]
    if len(area_keys) != len(set(area_keys)) or len(topic_keys) != len(set(topic_keys)):
        raise ValueError("Research areas and research topics must each have unique keys.")

    primary = {}
    for topic in topics:
        for paper in topic["ids"]:
            if paper not in known:
                raise ValueError(f"Unknown publication in topic {topic['key']}: {paper}")
            if paper in primary:
                raise ValueError(f"Repeated primary assignment for {paper}.")
            primary[paper] = topic["key"]

    transfers = set()
    for topic in topics:
        assigned = set(topic["ids"]) | set(topic.get("related_ids", []))
        if not set(topic.get("field_ids", [])).issubset(assigned):
            raise ValueError(f"Field survey outside its assigned topic: {topic['key']}.")
        for paper in topic.get("related_ids", []):
            if paper not in primary or primary[paper] == topic["key"] or paper in transfers:
                raise ValueError(f"Invalid secondary topic for publication {paper}.")
            transfers.add(paper)


def export_page(lang="en"):
    source = ROOT / ("publications.md" if lang == "zh" else "en/publications.md")
    _, front_matter, content = source.read_text(encoding="utf-8").split("---", 2)
    metadata = yaml.safe_load(front_matter)
    areas = yaml.safe_load((ROOT / "_data/publication_topics.yml").read_text(encoding="utf-8"))
    environment = Environment(autoescape=True, undefined=StrictUndefined)
    # Local asset URLs in the map are replaced by their contents before export.
    environment.filters["relative_url"] = lambda path: path
    environment.filters["jsonify"] = lambda data: Markup(json.dumps(data, ensure_ascii=False).replace("<", r"\u003c"))

    def render_include(name):
        template = (ROOT / "_includes" / name).read_text(encoding="utf-8")
        # The map template uses Liquid's assign and single-argument default syntax.
        template = re.sub(r"({%-?\s*)assign\s+", r"\1set ", template)
        template = re.sub(r"\|\s*default:\s*('[^']*')", r"|default(\1)", template)
        return environment.from_string(template).render(
            page=metadata, site={"data": {"publication_topics": areas}}
        )

    content = content.replace("{% include publication-map.html %}", '<div id="publication-preview-map"></div>')
    if "{%" in content or "{{" in content:
        raise ValueError("An unresolved template expression remains in the publications page.")
    page = BeautifulSoup(markdown(content), "html.parser")
    validate_topics(areas, page.select("li.pub-entry"))

    for icon in page.select('img[src^="/assets/images/"]'):
        icon["src"] = png_uri((ROOT / icon["src"].lstrip("/")).read_bytes())
    block = BeautifulSoup(render_include("publication-map.html"), "html.parser")
    stylesheet = block.select_one('link[rel="stylesheet"]').extract()
    css = (ROOT / urlsplit(stylesheet["href"]).path.lstrip("/")).read_text(encoding="utf-8")
    # Inline deferred scripts at the end of the page, after the citations they use.
    scripts = []
    for tag in block.select("script[src]"):
        script_path = ROOT / urlsplit(tag["src"]).path.lstrip("/")
        tag.extract()
        del tag["src"]
        tag.attrs.pop("defer", None)
        tag.string = script_path.read_text(encoding="utf-8")
        scripts.append(str(tag))
    block.select_one("img[data-pub-fallback]")["src"] = PNG_MARKER
    page.select_one("#publication-preview-map").replace_with(block)
    return f"""<!doctype html><html lang="{lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{metadata['title']} | Bi-Cheng Dong</title><style>
* {{ box-sizing: border-box; }} body {{ margin: 0; color: #222; background: #fff; }}
main {{ max-width: 920px; margin: auto; padding: 1.25rem clamp(1rem,4vw,2.5rem) 3rem;
  font: 1rem/1.6 Georgia, "Times New Roman", serif; }}
h1,h2,h3 {{ line-height: 1.25; }} h2 {{ margin-top: 2.25rem; }}
h3 {{ font-size: 1.05rem; margin: 1.5rem 0 .5rem; }}
a {{ color: #285967; }} ol {{ padding-left: 2rem; }} noscript img {{ max-width: 100%; }}
.pub-entry {{ font-size: .92rem; margin-bottom: .65rem; padding-left: .85rem;
  border-left: 3px solid #e0e0e0; overflow-wrap: anywhere; }}
{css}
</style></head><body><main><h1 class="pm-sr">{metadata['title']}</h1>
{page}</main>{''.join(scripts)}</body></html>"""


def render_png(html):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1100, "height": 1200}, device_scale_factor=2)
        page.set_content(html, wait_until="load")
        page.add_style_tag(content="""
          main { padding: 0; max-width: none; }
          #publication-map, #publication-map [data-pub-plot] {
            width: 1000px; max-width: none; padding: 0; overflow: visible;
          }
          #publication-map [data-pub-plot] svg {
            display: block; width: 1000px; min-width: 0; max-width: none; height: auto;
            background: white;
          }""")
        svg = page.locator("[data-pub-plot] svg")
        svg.wait_for(state="visible", timeout=10000)
        page.evaluate("document.fonts.ready")
        clipped = svg.evaluate("""svg => {
          const frame = svg.getBoundingClientRect();
          return Array.from(svg.querySelectorAll("text")).filter(label => {
            const rect = label.getBoundingClientRect();
            return rect.width && (rect.left < frame.left - 0.5 || rect.right > frame.right + 0.5
                   || rect.top < frame.top - 0.5 || rect.bottom > frame.bottom + 0.5);
          }).map(label => label.textContent);
        }""")
        if clipped:
            raise ValueError(f"Map labels fall outside the SVG: {', '.join(clipped)}")
        return svg.screenshot(type="png", animations="disabled", omit_background=False)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--html", type=Path, metavar="PATH", help="write a self-contained HTML preview instead of the site PNG")
    parser.add_argument("--lang", choices=("en", "zh"), default="en", help="interface language (default: en)")
    args = parser.parse_args()
    html = export_page(args.lang)
    image = render_png(html)
    if args.html:
        preview = html.replace(f'"{PNG_MARKER}"', f'"{png_uri(image)}"')
        args.html.parent.mkdir(parents=True, exist_ok=True)
        args.html.write_text(preview, encoding="utf-8")
    else:
        (ROOT / "assets/images/publication-map.png").write_bytes(image)
