# -*- coding: utf-8 -*-
"""parts.py: the opening scene, split so it can move.
    python3 tools/parts.py      # writes docs/img/scene.json   (needs rsvg-convert, magick)

Same art as tools/art.py. Every part that moves is a named group with its pivot
at its own origin; docs/motion.js turns and slides them. The big bag, the
ribbon, the scissors and the steam are drawn by motion.js, so they are left out
here. Runs of art that stay still become one picture each.
"""
import json
import math
import os
import random
import re
import subprocess
import xml.etree.ElementTree as ET

import art
from art import CREAM, GOLD, P, SAUCES, bag_outline, draw, nan

ROOT = art.ROOT
W, H, CY = 1600, 900, 800
BS = 0.62


def part(name, x, y, body):
    return f'<g id="{name}" transform="translate({x} {y})"><g transform="translate({-x} {-y})">{body}</g></g>'


def below(poly, y):
    """The part of a polygon under a level."""
    out = []
    for (x0, y0), (x1, y1) in zip(poly, poly[1:] + poly[:1]):
        if y0 >= y:
            out.append((x0, y0))
        if (y0 >= y) != (y1 >= y):
            out.append((x0 + (x1 - x0) * (y - y0) / (y1 - y0), y))
    return out


def rose(cx, cy, R, k=5, fill=GOLD, centre=draw.RED, rot=-90):
    pts = []
    for i in range(80):
        t = 2 * math.pi * i / 80
        r = R * (0.5 + 0.5 * abs(math.cos(k * t / 2)) ** 0.6)
        a = t + math.radians(rot)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return (f'<polygon points="{P(pts)}" fill="{fill}" stroke="#A97A12" stroke-width="{R * .04:.1f}"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{R * .2:.1f}" fill="{centre}"/>')


def little_bag(cx, top, s, fill, bits, level=118, seed=1):
    out = bag_outline(cx, top, s)[::2]
    o = [f'<polygon points="{P(out)}" fill="#FFFFFF" fill-opacity=".38"/>',
         f'<polygon points="{P(below(out, top + level * s))}" fill="{fill}"/>']
    rnd = random.Random(seed)
    for i in range(12 if bits else 0):
        x, y, col = cx + rnd.uniform(-80, 80) * s, top + rnd.uniform(level + 18, 305) * s, bits[i % len(bits)]
        o.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{(9 if i % 3 == 0 else 4) * s:.1f}" ry="{4 * s:.1f}" fill="{col}"/>')
    o.append(f'<polygon points="{P(out)}" fill="none" stroke="#5B5F66" stroke-opacity=".55" stroke-width="1.2" stroke-linejoin="round"/>')
    o.append(f'<path d="M{cx - 70 * s:.1f} {top + 175 * s:.1f} Q{cx - 84 * s:.1f} {top + 230 * s:.1f} {cx - 72 * s:.1f} {top + 285 * s:.1f}" '
             f'fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="{7 * s:.1f}" stroke-linecap="round"/>')
    for i in range(4):
        o.append(f'<ellipse cx="{cx}" cy="{top + (82 - i * 7.2) * s:.1f}" rx="{11.6 * s:.1f}" ry="{3.6 * s:.1f}" fill="none" stroke="#E07A1F" stroke-width="{3.4 * s:.1f}"/>')
    return "".join(o)


def once(s, a, b):
    assert s.count(a) == 1, (s.count(a), a[:90])
    return s.replace(a, b)


def wrap(s, first, last, name, x, y):
    """Put the run of markup from `first` to the end of `last` in a named part."""
    i = s.index(first)
    j = s.index(last, i) + len(last)
    return s[:i] + part(name, x, y, s[i:j]) + s[j:]


def nan_rig():
    s = nan.nan()
    # embroidery sits under the counter; the clip goes with it
    i = s.index('<clipPath id="nb">')
    s = s[:i] + s[s.index('</g>', i) + 4:]
    # teeth cut to the mouth, so the mouth can open without a clip
    mouth = []
    for (a, b, c) in (((444, 550), (512, 562), (580, 550)), ((580, 550), (572, 610), (512, 614)), ((512, 614), (452, 610), (444, 550))):
        mouth += [tuple((1 - t) ** 2 * p + 2 * (1 - t) * t * q + t * t * r for p, q, r in zip(a, b, c)) for t in [k / 14 for k in range(14)]]

    def cut(poly, x0, x1, y1):
        for axis, lim, sign in ((0, x0, 1), (0, x1, -1), (1, y1, -1)):
            out = []
            for p, q in zip(poly, poly[1:] + poly[:1]):
                pin, qin = sign * (p[axis] - lim) >= 0, sign * (q[axis] - lim) >= 0
                if pin:
                    out.append(p)
                if pin != qin:
                    t = (lim - p[axis]) / (q[axis] - p[axis])
                    out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
            poly = out
        return poly
    i = s.index('<clipPath id="m">')
    j = s.index('</g>', i) + 4
    block = s[i:j]
    new = [re.search(r'</clipPath>(<path[^>]*/>)', block).group(1)]
    for x, y, w, h, col in re.findall(r'<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="4" fill="(#\w+)"/>', block):
        x, y, w, h = map(float, (x, y, w, h))
        new.append(f'<polygon points="{P(cut(mouth, x, x + w, y + h))}" fill="{col}"/>')
    new.append('<ellipse cx="512" cy="600" rx="30" ry="9" fill="#E07A86"/>')
    lip = re.match(r'<path d="M444 550[^>]*/>', s[j:]).group(0)
    s = s[:i] + part("nan_mouth", 512, 552, "".join(new) + lip) + s[j + len(lip):]
    # eyes: the oval, its light and the lashes; the brow stays
    for x, side in ((458, "l"), (566, "r")):
        i = s.index(f'<ellipse cx="{x}" cy="448"')
        j = s.index(f'<path d="M{x - 28} 404', i)
        brow = re.match(r'<path[^>]*/>', s[j:]).group(0)
        s = s[:i] + part("nan_eye_" + side, x, 448, s[i:j]) + part("nan_brow_" + side, x, 400, brow) + s[j + len(brow):]
    i = s.index('<g transform="rotate(28 700 330)">')
    j = s.index('</g>', i) + 4
    s = s[:i] + part("nan_feather", 662, 426, s[i:j]) + s[j:]
    return s


def beer_rig():
    s = draw.beer("hb")
    i = s.index('<clipPath id="hbc">')
    s = s[:i] + s[s.index('</g>', i) + 4:]
    for x, side in ((452, "l"), (572, "r")):
        i = s.index(f'<ellipse cx="{x}" cy="484"')
        j = s.index('stroke-width="5" stroke-linecap="round"/>', i) + len('stroke-width="5" stroke-linecap="round"/>')
        s = s[:i] + part("beer_eye_" + side, x, 484, s[i:j]) + s[j:]
    i = s.index('<path d="M466 584')
    last = 'stroke="#C7645C" stroke-width="4"/>'
    j = s.index(last, i) + len(last)
    s = s[:i] + part("beer_mouth", 512, 588, s[i:j]) + s[j:]
    return s


def scene():
    draw.rose = nan.rose = rose
    o = ['<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F6B8B4"/>'
         f'<stop offset=".7" stop-color="#E97C80"/><stop offset="1" stop-color="{art.ROSE}"/></linearGradient></defs>',
         f'<rect width="{W}" height="{H}" fill="url(#sky)"/>']
    for i, (x, y, r) in enumerate(((96, 210, 16), (480, 250, 11), (1120, 240, 13), (1504, 200, 18), (800, 205, 9))):
        o.append(part(f"star_{i}", x, y, nan.sparkle(x, y, r, GOLD, 1)))
    for i in range(10):
        o.append(nan.moon(W * (0.05 + 0.1 * i), H * .3 + 18 * math.sin(i), 9, 2 * math.pi * i / 10 + .01, CREAM, CREAM, .3))
    o.append(f'<path d="M0 30 Q{W / 2} 70 {W} 30" fill="none" stroke="#7A1A2C" stroke-width="4"/>')
    for i in range(9):
        t = (i + 0.5) / 9
        x, y = W * t, 30 + 40 * 4 * t * (1 - t) * 0.5 * 2 - 6
        _, col, bits = SAUCES[i % len(SAUCES)][:3]
        o.append(part(f"hang_{i}", round(x, 1), round(y + 4, 1), little_bag(x, y, 0.3, col, bits, seed=i)))
    by = H - 1024 * BS + 20
    for who, x, rig in (("nan", -40, nan_rig()), ("beer", W - 1024 * BS + 40, beer_rig())):
        px, py = x + 512 * BS, H
        o.append(part(who, round(px, 1), py, f'<g transform="translate({x:.1f} {by:.1f}) scale({BS})">{rig}</g>'))
    o.append(f'<rect x="0" y="{CY}" width="{W}" height="{H - CY}" fill="#C9CED6"/><rect x="0" y="{CY}" width="{W}" height="10" fill="#EEF1F4"/>')
    o.append(draw.tinchok(0, H - 40, W, 40, 56))
    egg = art.onsen_egg(480, CY - 6, 0.95)
    o.append(egg[:egg.index('<path d="M', egg.index('stroke="#3A9A3A"'))])  # the script draws the steam
    o.append(art.krapow_box(1120, CY + 4, 0.95))
    o.append(little_bag(594, CY - 97, 0.3, SAUCES[0][1], SAUCES[0][2], seed=9))
    body = "".join(o)
    assert "clip-path" not in body
    return art.svg(W, H, body)


NS = "{http://www.w3.org/2000/svg}"
ET.register_namespace("", NS[1:-1])


def box(svg):
    """Where the ink is: x, y, width, height, with a little room round it."""
    png = subprocess.run(["rsvg-convert"], input=svg.encode(), capture_output=True, check=True).stdout
    g = subprocess.run(["magick", "-", "-format", "%@", "info:"], input=png, capture_output=True, check=True).stdout.decode()
    w, h, x, y = map(int, re.match(r"(\d+)x(\d+)\+(-?\d+)\+(-?\d+)", g).groups())
    x0, y0 = max(0, x - 2), max(0, y - 2)
    return [x0, y0, min(W, x + w + 2) - x0, min(H, y + h + 2) - y0]


def layers(els, defs, pre="", post="", k=1.0, at=(0, 0)):
    """The elements in order, as still runs and moving parts. k and at: the group they sit in."""
    out, run = [], []

    def close():
        if run:
            body = pre + "".join(run) + post
            run.clear()
            b = box(art.svg(W, H, defs + body))
            out.append({"b": b, "s": (defs if "url(#" in body else "") + body})
    for e in els:
        name = e.get("id")
        if not name or e.tag != NS + "g":
            assert not [g for g in e.iter(NS + "g") if g.get("id")], "a named part inside a still one"
            run.append(ET.tostring(e, encoding="unicode").replace(' xmlns="http://www.w3.org/2000/svg"', ""))
            continue
        close()
        x, y = map(float, re.findall(r"-?[\d.]+", e.get("transform")))
        o = [round(at[0] + x * k, 1), round(at[1] + y * k, 1)]
        if name in ("nan", "beer"):   # a person, with parts of their own
            g = e[0][0]
            bx, by, bs = map(float, re.findall(r"-?[\d.]+", g.get("transform")))
            out.append({"n": name, "o": o, "k": 1, "kids": layers(list(g), "", f'<g transform="{g.get("transform")}">', "</g>", bs, (bx, by))})
        else:
            run.append(ET.tostring(e, encoding="unicode").replace(' xmlns="http://www.w3.org/2000/svg"', ""))
            close()
            out[-1].update(n=name, o=o, k=k)
    close()
    return out


def main():
    root = ET.fromstring(scene())
    defs = ET.tostring(root[0], encoding="unicode").replace(' xmlns="http://www.w3.org/2000/svg"', "")
    v = layers(list(root)[1:], defs)
    out = os.path.join(ROOT, "docs", "img", "scene.json")
    s = json.dumps(v, separators=(",", ":"))
    open(out, "w").write(s)
    print("docs/img/scene.json", len(s), "pictures", sum(len(p.get("kids", [0])) for p in v))


if __name__ == "__main__":
    main()
