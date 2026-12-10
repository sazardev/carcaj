#!/usr/bin/env python3
"""Render the Carcaj promo animation as SVG frames and convert them to PNG.

The animation is a 12 s loop-free timeline at 30 fps: the quiver mark draws
itself, a terminal types SQL and grows a result table, sources federate around
the mark, and an end card closes. Each frame is a plain SVG string, so the
motion is deterministic and needs no browser.
"""

import math
import os
import subprocess

WIDTH, HEIGHT = 1920, 1080
FPS = 30
DURATION = 14.0
FRAMES = int(FPS * DURATION)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "video", "frames"))
SCREENSHOT = "file://" + os.path.normpath(
    os.path.join(HERE, "..", "..", "..", "site", "assets", "workspace.png")
)

AMBER = "#e3a455"
TEXT = "#e8e6e3"
SOFT = "#a3a19c"
FAINT = "#6f6d68"
LINE = "#232625"
BG = "#0c0e0d"
PANEL = "#121514"
SANS = "Geist, sans-serif"
MONO = "'Geist Mono', monospace"

ARROW_PATHS = ["M38 98 82 34", "M54 102 98 38", "M70 106 114 42"]
ARROW_LEN = math.dist((38, 98), (82, 34))
FLETCH_PATHS = ["M42 76h18", "M50 64h18", "M58 52h18"]
FLETCH_LEN = 18.0


def clamp01(value):
    return max(0.0, min(1.0, value))


def ease(value):
    value = clamp01(value)
    return value * value * (3 - 2 * value)


def seg(time, start, end):
    if end <= start:
        return 1.0 if time >= end else 0.0
    return ease((time - start) / (end - start))


def lerp(start, end, progress):
    return start + (end - start) * progress


def escape(value):
    return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(
    x,
    y,
    content,
    size,
    fill,
    family=MONO,
    anchor="start",
    weight="400",
    opacity=1.0,
    spacing=None,
):
    attrs = (
        f'x="{x:.2f}" y="{y:.2f}" fill="{fill}" font-family="{family}" '
        f'font-size="{size}" text-anchor="{anchor}" font-weight="{weight}" '
        f'opacity="{opacity:.3f}"'
    )
    if spacing is not None:
        attrs += f' letter-spacing="{spacing}"'
    return f"<text {attrs}>{escape(content)}</text>"


def mark(cx, cy, scale, shafts=(1.0, 1.0, 1.0), fletch=1.0, opacity=1.0):
    origin_x = cx - 76 * scale
    origin_y = cy - 70 * scale
    parts = [
        f'<g transform="translate({origin_x:.2f} {origin_y:.2f}) scale({scale:.3f})" '
        f'fill="none" stroke="{AMBER}" stroke-width="6" stroke-linecap="round" '
        f'opacity="{opacity:.3f}">'
    ]
    for path, progress in zip(ARROW_PATHS, shafts):
        offset = ARROW_LEN * (1 - clamp01(progress))
        parts.append(
            f'<path d="{path}" stroke-dasharray="{ARROW_LEN:.2f}" '
            f'stroke-dashoffset="{offset:.2f}"/>'
        )
    for path in FLETCH_PATHS:
        offset = FLETCH_LEN * (1 - clamp01(fletch))
        parts.append(
            f'<path d="{path}" stroke-dasharray="{FLETCH_LEN:.2f}" '
            f'stroke-dashoffset="{offset:.2f}"/>'
        )
    parts.append("</g>")
    return "".join(parts)


def defs():
    return (
        "<defs>"
        f'<pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">'
        f'<path d="M48 0H0v48" fill="none" stroke="{AMBER}" stroke-opacity="0.05"/></pattern>'
        f'<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">'
        f'<stop offset="0" stop-color="{AMBER}" stop-opacity="0.12"/>'
        f'<stop offset="1" stop-color="{AMBER}" stop-opacity="0"/></radialGradient>'
        f'<linearGradient id="bar" x1="0" x2="1">'
        f'<stop offset="0" stop-color="{AMBER}" stop-opacity="0.55"/>'
        f'<stop offset="1" stop-color="{AMBER}" stop-opacity="0.18"/></linearGradient>'
        "</defs>"
    )


def particles(time):
    parts = []
    for index in range(26):
        base_x = (index * 263 + 97) % WIDTH
        base_y = (index * 157 + 31) % HEIGHT
        speed = 14 + (index % 5) * 6
        y = (base_y - time * speed) % HEIGHT
        x = base_x + 18 * math.sin(time * 0.6 + index)
        opacity = 0.08 + 0.10 * abs(math.sin(time * 0.8 + index * 1.7))
        radius = 1.2 + (index % 3) * 0.6
        parts.append(
            f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{radius:.1f}" '
            f'fill="{AMBER}" opacity="{opacity:.3f}"/>'
        )
    return "".join(parts)


def background(time):
    cx = 960 + 130 * math.sin(time * 0.35)
    cy = 470 + 70 * math.cos(time * 0.28)
    return (
        f'<rect width="{WIDTH}" height="{HEIGHT}" fill="{BG}"/>'
        f'<rect width="{WIDTH}" height="{HEIGHT}" fill="url(#grid)"/>'
        f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="520" fill="url(#glow)"/>'
        + particles(time)
    )


def scene_label(time, label, start, end):
    opacity = seg(time, start, start + 0.4) * (1 - seg(time, end - 0.4, end))
    return text(96, 1030, label, 13, FAINT, MONO, spacing=2, opacity=opacity)


def scene_mark(time):
    if time > 3.4:
        return ""
    out = 1 - seg(time, 2.9, 3.3)
    shafts = [seg(time, 0.5 + 0.22 * index, 1.25 + 0.22 * index) for index in range(3)]
    fletch = seg(time, 1.55, 2.05)
    word = seg(time, 2.25, 2.95)
    pulse = 0.55 + 0.18 * math.sin(time * 2.4)
    parts = [
        f'<circle cx="960" cy="470" r="300" fill="url(#glow)" opacity="{pulse:.3f}"/>',
        mark(960, 470, 3.6, shafts, fletch, out),
        text(
            960,
            lerp(724, 700, word),
            "Carcaj",
            64,
            TEXT,
            SANS,
            "middle",
            "600",
            word * out,
        ),
        text(
            960,
            748,
            "LOCAL-FIRST DATA ANALYSIS",
            15,
            AMBER,
            MONO,
            "middle",
            "400",
            seg(time, 2.6, 3.05) * out,
            6,
        ),
        scene_label(time, "01 · MUCHAS FUENTES", 0.8, 3.2),
    ]
    return "".join(parts)


SQL_LINES = [
    [
        ("SELECT ", AMBER),
        ("region, ", TEXT),
        ("sum", "#7aa2f7"),
        ("(total) ", TEXT),
        ("AS ", AMBER),
        ("total", TEXT),
    ],
    [("FROM ", AMBER), ("ventas", TEXT)],
    [
        ("GROUP BY ", AMBER),
        ("1 ", TEXT),
        ("ORDER BY ", AMBER),
        ("2 ", TEXT),
        ("DESC", AMBER),
        (";", TEXT),
    ],
]

TABLE_ROWS = [("norte", 128400), ("sur", 96250), ("este", 73400), ("oeste", 51200)]
MAX_TOTAL = max(total for _, total in TABLE_ROWS)
CHAR_WIDTH = 13.2


def typed_line(x, y, tokens, visible):
    remaining = visible
    spans = []
    for chunk, color in tokens:
        if remaining <= 0:
            break
        piece = chunk[:remaining]
        remaining -= len(piece)
        spans.append(f'<tspan fill="{color}">{escape(piece)}</tspan>')
    return (
        f'<text x="{x}" y="{y}" font-family="{MONO}" font-size="22" '
        f'xml:space="preserve">{"".join(spans)}</text>'
    )


def scene_terminal(time):
    if time < 3.1 or time > 6.7:
        return ""
    appear = seg(time, 3.15, 3.65)
    out = 1 - seg(time, 6.25, 6.65)
    opacity = appear * out
    scale = lerp(0.97, 1.0, appear)
    parts = [
        f'<g transform="translate(960 540) scale({scale:.4f}) translate(-960 -540)" '
        f'opacity="{opacity:.3f}">',
        f'<rect x="360" y="200" width="1200" height="680" rx="16" fill="{PANEL}" '
        f'stroke="{LINE}" stroke-width="1"/>',
        f'<circle cx="396" cy="228" r="6" fill="#2a2e2c"/>',
        f'<circle cx="418" cy="228" r="6" fill="#2a2e2c"/>',
        f'<circle cx="440" cy="228" r="6" fill="#2a2e2c"/>',
        text(960, 233, "carcaj · shell", 13, FAINT, MONO, "middle"),
        f'<line x1="360" y1="252" x2="1560" y2="252" stroke="{LINE}"/>',
    ]

    windows = [(3.70, 4.25), (4.30, 4.50), (4.55, 4.90)]
    cursor = None
    for index, (tokens, (start, end)) in enumerate(zip(SQL_LINES, windows)):
        progress = seg(time, start, end)
        visible = int(len("".join(chunk for chunk, _ in tokens)) * progress)
        y = 330 + index * 42
        if visible > 0:
            parts.append(typed_line(430, y, tokens, visible))
        if start <= time <= end + 0.35 and progress < 1:
            cursor = (430 + visible * CHAR_WIDTH, y)
    if cursor is not None and math.sin(time * 10) > -0.3:
        parts.append(
            f'<rect x="{cursor[0]:.1f}" y="{cursor[1] - 18}" width="{CHAR_WIDTH - 3:.1f}" '
            f'height="22" fill="{AMBER}"/>'
        )

    table = seg(time, 4.95, 5.15) * out
    if table > 0:
        parts.append(
            f'<line x1="430" y1="470" x2="1490" y2="470" stroke="{LINE}" opacity="{table:.3f}"/>'
        )
        parts.append(text(430, 512, "region", 15, FAINT, MONO, opacity=table))
        parts.append(
            text(1180, 512, "sum(total)", 15, FAINT, MONO, "end", opacity=table)
        )
        for index, (region, total) in enumerate(TABLE_ROWS):
            row = seg(time, 5.02 + index * 0.10, 5.32 + index * 0.10) * out
            y = 560 + index * 54
            grow = seg(time, 5.08 + index * 0.10, 5.50 + index * 0.10)
            width = 420 * (total / MAX_TOTAL) * grow
            parts.append(text(430, y, region, 20, TEXT, MONO, opacity=row))
            parts.append(
                f'<rect x="620" y="{y - 18}" width="{width:.1f}" height="24" rx="4" '
                f'fill="url(#bar)" opacity="{row:.3f}"/>'
            )
            parts.append(
                text(
                    1180,
                    y,
                    f"{total:,}".replace(",", " "),
                    20,
                    SOFT,
                    MONO,
                    "end",
                    opacity=row,
                )
            )
    parts.append(scene_label(time, "02 · UNA INTERFAZ", 3.6, 6.3))
    parts.append("</g>")
    return "".join(parts)


NODES = ["CSV", "JSON", "Parquet", "SQLite", "Disco"]


def scene_workspace(time):
    if time < 6.5 or time > 9.95:
        return ""
    appear = seg(time, 6.6, 7.15)
    out = 1 - seg(time, 9.55, 9.95)
    opacity = appear * out
    zoom = lerp(1.0, 1.05, seg(time, 6.6, 9.9))
    scale = lerp(0.97, 1.0, appear)
    return (
        f'<g opacity="{opacity:.3f}" '
        f'transform="translate(960 560) scale({scale:.4f}) translate(-960 -560)">'
        f'<circle cx="960" cy="560" r="560" fill="url(#glow)" opacity="0.7"/>'
        f'<rect x="260" y="130" width="1400" height="860" rx="16" fill="{PANEL}" stroke="{LINE}"/>'
        f'<circle cx="292" cy="152" r="5" fill="#2a2e2c"/>'
        f'<circle cx="310" cy="152" r="5" fill="#2a2e2c"/>'
        f'<circle cx="328" cy="152" r="5" fill="#2a2e2c"/>'
        f'<text x="960" y="157" text-anchor="middle" fill="{FAINT}" '
        f'font-family="{MONO}" font-size="12">carcaj · workspace</text>'
        f'<line x1="260" y1="170" x2="1660" y2="170" stroke="{LINE}"/>'
        f'<defs><clipPath id="shot">'
        f'<rect x="270" y="184" width="1380" height="796" rx="8"/></clipPath></defs>'
        f'<g clip-path="url(#shot)"><g '
        f'transform="translate(960 582) scale({zoom:.4f}) translate(-960 -582)">'
        f'<image href="{SCREENSHOT}" x="270" y="184" width="1380" height="796" '
        f'preserveAspectRatio="xMidYMid slice"/>'
        f"</g></g>"
        + scene_label(time, "03 · TUS DATOS, EN SU SITIO", 6.8, 9.8)
        + "</g>"
    )


def scene_sources(time):
    if time < 9.8 or time > 12.35:
        return ""
    out = 1 - seg(time, 11.9, 12.3)
    parts = []
    center_x, center_y = 960, 540
    pulse = seg(time, 11.3, 12.05)
    if pulse > 0:
        radius = lerp(70, 430, pulse)
        parts.append(
            f'<circle cx="{center_x}" cy="{center_y}" r="{radius:.1f}" fill="none" '
            f'stroke="{AMBER}" stroke-width="2" opacity="{0.35 * (1 - pulse) * out:.3f}"/>'
        )
    for index, label in enumerate(NODES):
        angle = math.radians(-90 + index * 72)
        node_x = center_x + 310 * math.cos(angle)
        node_y = center_y + 310 * math.sin(angle)
        appear = seg(time, 10.05 + index * 0.10, 10.45 + index * 0.10) * out
        drawn = seg(time, 10.60 + index * 0.08, 11.05 + index * 0.08)
        distance = math.dist((center_x, center_y), (node_x, node_y))
        parts.append(
            f'<line x1="{center_x}" y1="{center_y}" x2="{node_x:.1f}" y2="{node_y:.1f}" '
            f'stroke="{AMBER}" stroke-width="1.5" opacity="{0.55 * appear:.3f}" '
            f'stroke-dasharray="{distance:.1f}" stroke-dashoffset="{distance * (1 - drawn):.1f}"/>'
        )
        width = 110 + len(label) * 16
        parts.append(
            f'<g opacity="{appear:.3f}">'
            f'<rect x="{node_x - width / 2:.1f}" y="{node_y - 23:.1f}" width="{width}" height="46" '
            f'rx="23" fill="{PANEL}" stroke="{LINE}"/>'
            f'<text x="{node_x:.1f}" y="{node_y + 6:.1f}" text-anchor="middle" fill="{TEXT}" '
            f'font-family="{MONO}" font-size="17">{escape(label)}</text>'
            f"</g>"
        )
    bump = 1 + 0.10 * math.sin(clamp01(pulse) * math.pi)
    parts.append(mark(center_x, center_y, 1.5 * bump, opacity=0.95 * out))
    parts.append(scene_label(time, "04 · FEDERACIÓN LOCAL", 10.0, 12.2))
    return "".join(parts)


def scene_end(time):
    if time < 12.2:
        return ""
    appear = seg(time, 12.25, 12.9)
    drift = lerp(18, 0, appear)
    parts = [
        mark(960, 380 + drift, 2.2, opacity=appear),
        text(960, 600 + drift, "Carcaj", 72, TEXT, SANS, "middle", "600", appear),
        text(
            960,
            652 + drift,
            "Muchas fuentes. Una interfaz. Velocidad de flecha.",
            18,
            AMBER,
            MONO,
            "middle",
            "400",
            appear,
            2,
        ),
        text(
            960,
            712 + drift,
            "carcaj.sazardev.stream",
            14,
            FAINT,
            MONO,
            "middle",
            "400",
            appear,
        ),
    ]
    return "".join(parts)


def frame(time):
    fade = seg(time, 0.0, 0.5) * (1 - seg(time, 13.4, 14.0))
    body = (
        background(time)
        + scene_mark(time)
        + scene_terminal(time)
        + scene_workspace(time)
        + scene_sources(time)
        + scene_end(time)
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{HEIGHT}" '
        f'viewBox="0 0 {WIDTH} {HEIGHT}">{defs()}'
        f'<rect width="{WIDTH}" height="{HEIGHT}" fill="#000000"/>'
        f'<g opacity="{fade:.3f}">{body}</g></svg>'
    )


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for index in range(FRAMES):
        time = index / FPS
        svg_path = os.path.join(OUT_DIR, f"frame_{index:04d}.svg")
        png_path = os.path.join(OUT_DIR, f"frame_{index:04d}.png")
        with open(svg_path, "w", encoding="utf-8") as handle:
            handle.write(frame(time))
        subprocess.run(
            [
                "rsvg-convert",
                "-w",
                str(WIDTH),
                "-h",
                str(HEIGHT),
                svg_path,
                "-o",
                png_path,
            ],
            check=True,
        )
        os.remove(svg_path)
        if index % 60 == 0:
            print(f"frame {index}/{FRAMES}", flush=True)
    print(f"listo: {FRAMES} frames en {OUT_DIR}")


if __name__ == "__main__":
    main()
