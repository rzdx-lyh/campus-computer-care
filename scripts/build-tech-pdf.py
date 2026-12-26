from __future__ import annotations

import html
import re
import subprocess
import tempfile
import urllib.request
from pathlib import Path

import markdown


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "docs" / "技术文档.md"
OUTPUT = ROOT / "docs" / "技术文档.pdf"
EDGE = Path(
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
)
MERMAID_URL = (
    "https://unpkg.com/mermaid@10.9.1/dist/mermaid.min.js"
)


CSS = """
@page {
  size: A4;
  margin: 16mm 14mm 17mm;
}

* {
  box-sizing: border-box;
}

html {
  color: #172033;
  background: #fff;
}

body {
  margin: 0;
  font-family: "Microsoft YaHei", "Noto Sans CJK SC", "PingFang SC",
    "SimSun", sans-serif;
  font-size: 10.2pt;
  line-height: 1.68;
  word-break: break-word;
}

h1 {
  margin: 20px 0 10px;
  padding: 8px 0 6px;
  border-bottom: 2px solid #5b68d9;
  color: #172554;
  font-size: 19pt;
  line-height: 1.3;
  break-after: avoid;
}

h1:first-child {
  margin-top: 0;
  padding-top: 0;
  border-bottom-width: 3px;
  font-size: 23pt;
}

h2 {
  margin: 15px 0 7px;
  color: #243b8f;
  font-size: 14pt;
  line-height: 1.4;
  break-after: avoid;
}

h3 {
  margin: 12px 0 5px;
  color: #334155;
  font-size: 11.5pt;
  break-after: avoid;
}

p {
  margin: 6px 0;
  orphans: 3;
  widows: 3;
}

ul, ol {
  margin: 5px 0 8px;
  padding-left: 1.55em;
}

li {
  margin: 3px 0;
}

blockquote {
  margin: 10px 0;
  padding: 9px 12px;
  border-left: 4px solid #6d78e8;
  border-radius: 4px;
  background: #f3f5ff;
  color: #334155;
}

code {
  padding: 1px 4px;
  border-radius: 3px;
  background: #f1f5f9;
  color: #334155;
  font-family: Consolas, "SFMono-Regular", "Microsoft YaHei", monospace;
  font-size: 8.8pt;
}

pre {
  margin: 8px 0 10px;
  padding: 10px 12px;
  border: 1px solid #dbe2ef;
  border-radius: 6px;
  background: #f8fafc;
  white-space: pre-wrap;
  word-break: break-word;
  break-inside: avoid;
}

pre code {
  padding: 0;
  background: transparent;
  font-size: 8.6pt;
  line-height: 1.5;
}

table {
  width: 100%;
  margin: 8px 0 12px;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 8.9pt;
  line-height: 1.5;
  break-inside: auto;
}

thead {
  display: table-header-group;
}

tr {
  break-inside: avoid;
}

th, td {
  padding: 6px 7px;
  border: 1px solid #cbd5e1;
  text-align: left;
  vertical-align: top;
  overflow-wrap: anywhere;
}

th {
  background: #eef2ff;
  color: #1e3a8a;
  font-weight: 700;
}

tr:nth-child(even) td {
  background: #fafbff;
}

a {
  color: #4053c7;
  text-decoration: none;
}

hr {
  height: 1px;
  margin: 14px 0;
  border: 0;
  background: #dbe2ef;
}

.mermaid {
  margin: 12px auto;
  padding: 8px;
  max-width: 100%;
  text-align: center;
  break-inside: avoid;
}

.mermaid svg {
  max-width: 100% !important;
  height: auto !important;
}
"""


def mermaid_blocks_to_html(source: str) -> str:
    pattern = re.compile(
        r"```mermaid\s*\n(.*?)```", flags=re.DOTALL | re.IGNORECASE
    )

    def replace(match: re.Match[str]) -> str:
        return (
            '<div class="mermaid">'
            + html.escape(match.group(1).strip())
            + "</div>"
        )

    return pattern.sub(replace, source)


def load_mermaid_script() -> str:
    with urllib.request.urlopen(MERMAID_URL, timeout=30) as response:
        return response.read().decode("utf-8")


def build_html(source_text: str) -> str:
    prepared = mermaid_blocks_to_html(source_text)
    body = markdown.markdown(
        prepared,
        extensions=[
            "fenced_code",
            "tables",
            "sane_lists",
            "toc",
        ],
        output_format="html5",
    )
    mermaid_script = load_mermaid_script().replace("</script>", "<\\/script>")
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>校园电脑管家技术文档</title>
  <style>{CSS}</style>
</head>
<body>
  <main>{body}</main>
  <script>{mermaid_script}</script>
  <script>
    mermaid.initialize({{
      startOnLoad: false,
      securityLevel: "loose",
      theme: "base",
      themeVariables: {{
        primaryColor: "#eef2ff",
        primaryTextColor: "#172033",
        primaryBorderColor: "#6474d9",
        lineColor: "#64748b",
        secondaryColor: "#f8fafc",
        tertiaryColor: "#f1f5f9",
        fontFamily: "Microsoft YaHei, sans-serif"
      }},
      flowchart: {{ useMaxWidth: true, htmlLabels: true }},
      sequence: {{ useMaxWidth: true }},
      state: {{ useMaxWidth: true }}
    }});
    mermaid.run({{ querySelector: ".mermaid" }});
  </script>
</body>
</html>"""


def main() -> None:
    if not SOURCE.is_file():
        raise FileNotFoundError(SOURCE)
    if not EDGE.is_file():
        raise FileNotFoundError(EDGE)

    source_text = SOURCE.read_text(encoding="utf-8-sig")
    rendered_html = build_html(source_text)

    with tempfile.TemporaryDirectory(prefix="campus-tech-pdf-") as temp_name:
        html_path = Path(temp_name) / "技术文档.html"
        html_path.write_text(rendered_html, encoding="utf-8")
        subprocess.run(
            [
                str(EDGE),
                "--headless=new",
                "--disable-gpu",
                "--no-pdf-header-footer",
                "--virtual-time-budget=12000",
                "--run-all-compositor-stages-before-draw",
                f"--print-to-pdf={OUTPUT}",
                html_path.as_uri(),
            ],
            check=True,
            timeout=120,
        )

    print(
        f"Generated {OUTPUT} ({OUTPUT.stat().st_size} bytes)"
    )


if __name__ == "__main__":
    main()
