# Draws the ICPM mark: six seats around a half-round table, one for each assessment aspect, rising like a gauge.
import math, subprocess, sys, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
here = os.path.dirname(os.path.abspath(__file__)); F = os.path.join(here, '../../server/assets/fonts/source-serif-4-600.woff')
CX, CY, GAP = 60, 62, 3.4
def pt(r, a): return f'{CX - r * math.cos(math.radians(a)):.2f} {CY - r * math.sin(math.radians(a)):.2f}'
def seg(i):
    r0, r1 = 27, 40 + i * 3.2; a, b = i * 30, i * 30 + 30
    d = lambda r: math.degrees(GAP / 2 / r)  # an even gap from the inside to the outside
    a0 = a + (d(r0) if i else 0); b0 = b - (d(r0) if i < 5 else 0); a1 = a + (d(r1) if i else 0); b1 = b - (d(r1) if i < 5 else 0)
    return f'M{pt(r0, a0)}L{pt(r1, a1)}A{r1:.2f} {r1:.2f} 0 0 1 {pt(r1, b1)}L{pt(r0, b0)}A{r0} {r0} 0 0 0 {pt(r0, a0)}Z'
TABLE = f'M{pt(20.5, 0)}A20.5 20.5 0 0 1 {pt(20.5, 180)}Z'
def mark(dark):
    red, yel, blu, ink = ('#E3203D', '#F2B705', '#4A84D0', '#FFFFFF') if dark else ('#C8102E', '#F2B705', '#174A9C', '#111317')
    return ''.join(f'<path d="{seg(i)}" fill="{c}"/>' for i, c in enumerate([red, red, yel, yel, blu, blu])) + f'<path d="{TABLE}" fill="{ink}"/>'
def word(text, x, base, size, fill):
    f = TTFont(F); cm, gs, k = f.getBestCmap(), f.getGlyphSet(), size / f['head'].unitsPerEm; out = ''
    for ch in text:
        g = gs[cm[ord(ch)]]; pen = SVGPathPen(gs, ntos=lambda v: f'{v:.2f}'); g.draw(TransformPen(pen, (k, 0, 0, -k, x, base))); out += pen.getCommands(); x += g.width * k + size * 0.02
    return f'<path d="{out}" fill="{fill}"/>', x
def svg(w, h, body, box=None): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box or f"0 0 {w:.0f} {h}"}" role="img" aria-label="ICPM">{body}</svg>\n'
BOX = '16 2 104 64'
for name, dark in (('dark', True), ('light', False)):
    open(f'{here}/icpm-mark-{name}.svg', 'w').write(svg(0, 0, mark(dark), BOX))
    p, x = word('ICPM', 130, 61.5, 60, '#FFFFFF' if dark else '#111317')
    open(f'{here}/icpm-logo-{name}.svg', 'w').write(svg(0, 0, mark(dark) + p, f'16 2 {x - 16:.0f} 64'))
open(f'{here}/icpm-icon.svg', 'w').write(svg(128, 128, '<rect width="128" height="128" rx="26" fill="#111317"/><g transform="translate(-4 30)">' + mark(True) + '</g>'))
# Android launcher: the same paths inside the safe zone of a 108 dp canvas.
cols = ['#E3203D', '#E3203D', '#F2B705', '#F2B705', '#4A84D0', '#4A84D0']
v = '\n'.join(f'        <path android:fillColor="{c}" android:pathData="{seg(i)}" />' for i, c in enumerate(cols)) + f'\n        <path android:fillColor="#FFFFFF" android:pathData="{TABLE}" />'
head = '<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="{w}dp" android:height="{h}dp" android:viewportWidth="{vw}" android:viewportHeight="{vh}">\n    <group android:scaleX="{s}" android:scaleY="{s}" android:translateX="{x}" android:translateY="{y}">\n{v}\n    </group>\n</vector>\n'
res = os.path.join(here, '../../android/res/drawable')
open(f'{res}/ic_fg.xml', 'w').write(head.format(w=108, h=108, vw=108, vh=108, s=0.56, x=16, y=32.5, v=v))
open(f'{res}/ic_mark.xml', 'w').write(head.format(w=104, h=64, vw=104, vh=64, s=1, x=-16, y=-2, v=v))
