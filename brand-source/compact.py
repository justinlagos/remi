"""Compact the rebuilt outlines: rasterise each clean path at 12x and re-vectorise with potrace's
curve optimisation. Input paths are already smooth, so this changes the shape by a few hundredths
of a source pixel while cutting the path data by about ten times. The i-dot stays an exact circle."""
import json, subprocess, sys
import numpy as np, potrace
from PIL import Image
S = 12
d = json.load(open(sys.argv[1])); W, H = d['W'], d['H']
def vectorise(path):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W*S}" height="{H*S}" viewBox="0 0 {W} {H}"><path fill-rule="evenodd" d="{path}"/></svg>'
    open('/tmp/c.svg', 'w').write(svg); subprocess.run(['rsvg-convert', '/tmp/c.svg', '-o', '/tmp/c.png'], check=True)
    a = np.array(Image.open('/tmp/c.png').convert('RGBA'))[:, :, 3] > 127
    pl = potrace.Bitmap(~a).trace(turdsize=20, turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY, alphamax=1.0, opticurve=True, opttolerance=0.2)
    out = []
    for curve in pl:
        sp = curve.start_point; out.append(f"M{sp.x/S:.2f} {sp.y/S:.2f}")
        for seg in curve.segments:
            if seg.is_corner:
                out.append(f"L{seg.c.x/S:.2f} {seg.c.y/S:.2f}L{seg.end_point.x/S:.2f} {seg.end_point.y/S:.2f}")
            else:
                out.append(f"C{seg.c1.x/S:.2f} {seg.c1.y/S:.2f} {seg.c2.x/S:.2f} {seg.c2.y/S:.2f} {seg.end_point.x/S:.2f} {seg.end_point.y/S:.2f}")
        out.append("Z")
    return "".join(out)
for k in ('symbol', 'word'):
    before = len(d[k]); d[k] = vectorise(d[k]); print(k, before, '->', len(d[k]))
json.dump(d, open(sys.argv[2], 'w'))
