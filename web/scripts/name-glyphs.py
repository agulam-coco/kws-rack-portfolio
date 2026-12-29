"""Make the letter shapes for the name on the home page.

Archivo is a variable font. This script cuts it at its narrowest and at its
widest width, and saves the two outlines of each letter. src/lib/nameShape.ts
blends the two outlines. Thus a narrow letter has the shape that the font
designer drew.

Install the tools, then run the script from the web folder:

    pip install fonttools brotli
    npm run glyphs
"""
import json
from pathlib import Path
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = Path(__file__).resolve().parent.parent
FONT = ROOT / "node_modules/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2"
OUT = ROOT / "src/data/nameGlyphs.generated.ts"
WEIGHT = 850
LETTERS = sorted(set("JASONCHIGABATIA"))


def cut(width):
    """Return the outline of each letter at one font width.

    The result has one item for each letter: the path commands and a flat list
    of points. The cap height is 1000, and y goes down as on a screen.
    """
    font = instantiateVariableFont(TTFont(FONT), {"wght": WEIGHT, "wdth": width})
    glyphs, cmap = font.getGlyphSet(), font.getBestCmap()
    cap = font["OS/2"].sCapHeight
    out = {}
    for ch in LETTERS:
        pen = DecomposingRecordingPen(glyphs)
        glyphs[cmap[ord(ch)]].draw(pen)
        cmds, pts, cur = "", [], None
        for op, args in pen.value:
            if op == "moveTo" or op == "lineTo":
                cmds += "M" if op == "moveTo" else "L"
                pts += args[0]
                cur = args[0]
            elif op == "qCurveTo":
                if args[-1] is None:  # a contour without a point on the curve
                    raise SystemExit(f"{ch}: unsupported contour")
                for c, p in decomposeQuadraticSegment(args):
                    cmds += "Q"
                    pts += [*c, *p]
            elif op == "curveTo":
                cmds += "C"
                pts += [n for p in args for n in p]
            elif op in ("closePath", "endPath"):
                cmds += "Z"
        # On a screen, y goes down. The cap height becomes 1000.
        k = 1000 / cap
        out[ch] = (cmds, [round((v if i % 2 == 0 else cap - v) * k) for i, v in enumerate(pts)])
    return out


# The narrowest and the widest width of Archivo.
narrow, wide = cut(62), cut(125)
data = {}
for ch in LETTERS:
    # The blend is possible only if the two outlines have the same commands.
    assert narrow[ch][0] == wide[ch][0], ch
    data[ch] = {"c": narrow[ch][0], "n": narrow[ch][1], "w": wide[ch][1]}

OUT.write_text(
    "// `npm run glyphs` writes this file. Do not change it by hand.\n"
    "// c: path commands, n: points at the narrowest width, w: points at the widest.\n"
    f"export const glyphs: Record<string, {{ c: string; n: number[]; w: number[] }}> = {json.dumps(data, separators=(',', ':'))};\n"
)
print(OUT.name, OUT.stat().st_size, "bytes")
