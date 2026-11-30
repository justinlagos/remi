"""Rebuild the Remi logo outlines from the artwork's anti-aliased edge.

Sub-pixel contours (marching squares on the alpha channel), then:
- long straight runs are snapped to a total-least-squares line (removes the stair-steps
  the 261 px source leaves on the 50 degree diagonals),
- everything else (bowl, counter, corner roundings) is smoothed lightly along its length,
and the result is written as SVG path data in source pixels, like the first trace.
"""
import json, sys
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter1d
from skimage import measure

SRC = '/home/claude/brand/src'

def masks():
    rgb = np.array(Image.open(f'{SRC}/img-004.png').convert('RGB')).astype(int)
    a = np.array(Image.open(f'{SRC}/img-005.png').convert('L')).astype(float) / 255
    violet = (rgb[:, :, 2] - rgb[:, :, 0]) > 60
    grow = np.array(Image.fromarray((violet * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    vio = a * grow; ink = a * (~grow)
    # same repair of the e terminal as the first trace
    ink_img = Image.fromarray((ink * 255).astype(np.uint8))
    x0, y0, x1, y1 = 600, 150, 680, 185
    crop = ink_img.crop((x0, y0, x1, y1)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3))
    ink_img.paste(crop, (x0, y0)); ink = np.array(ink_img).astype(float) / 255
    cols = np.where(vio.max(axis=0) > 0.5)[0]
    gap = [c for c in range(cols.min(), cols.max()) if vio[:, c].max() < 0.1]
    sr = gap[0] if gap else 300
    sym = vio.copy(); sym[:, sr:] = 0
    dot = vio.copy(); dot[:, :sr] = 0
    return a.shape, sr, {'symbol': sym, 'dot': dot, 'word': ink}

def resample(pts, step=0.2):
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(pts, axis=0).T))]
    n = max(8, int(d[-1] / step))
    s = np.linspace(0, d[-1], n, endpoint=False)
    return np.c_[np.interp(s, d, pts[:, 0]), np.interp(s, d, pts[:, 1])]

def line_fit(p):
    c = p.mean(0); u, s, vt = np.linalg.svd(p - c); d = vt[0]
    res = (p - c) @ vt[1]
    return c, d, res

def straight_runs(P, min_len=10.0, step=0.2, k_max=0.004):
    """Runs of near-zero curvature (radius over 250 px after 2 px smoothing), at least
    min_len long, that a total-least-squares line fits within 0.45 px. The bowl (radius
    about 90 px) and the corner roundings never qualify."""
    n = len(P)
    S = gaussian_filter1d(P, 4.5 / step, axis=0, mode="wrap")
    d = np.gradient(S, axis=0)
    ang = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
    k = np.abs(np.gradient(ang)) / step
    flat = k < k_max
    start = int(np.argmax(k)); P = np.roll(P, -start, axis=0); flat = np.roll(flat, -start)
    runs, i = [], 0
    while i < n:
        if flat[i]:
            j = i
            while j < n and flat[j]: j += 1
            if (j - i) * step >= min_len:
                a, b = i + 2, j - 2  # leave the ends to the curve smoothing
                _, _, r = line_fit(P[a:b])
                if np.abs(r).max() < 0.95 and np.sqrt((r ** 2).mean()) < 0.35:
                    runs.append((a, b))
            i = j
        else:
            i += 1
    return P, runs

def extend_and_merge(P, runs, step=0.2, reach=8.0, tol=0.45):
    n = len(P)
    S = gaussian_filter1d(P, 0.8 / step, axis=0, mode='wrap')
    dd = np.gradient(S, axis=0); an = np.unwrap(np.arctan2(dd[:, 1], dd[:, 0]))
    kk = np.abs(np.gradient(an)) / step
    out = []
    for a, b in runs:
        c, d, _ = line_fit(P[a:b])
        nrm = np.array([-d[1], d[0]])
        lim = int(reach / step)
        k = 0
        while k < lim and a - 1 > 0 and abs((P[a - 1] - c) @ nrm) < tol and kk[a - 1] < 0.06: a -= 1; k += 1
        k = 0
        while k < lim and b + 1 < n and abs((P[b] - c) @ nrm) < tol and kk[b] < 0.06: b += 1; k += 1
        out.append([a, b])
    # merge neighbours that are the same line
    merged = []
    for a, b in sorted(out):
        if merged:
            pa, pb = merged[-1]
            if a <= pb + int(6 / step):
                c1, d1, _ = line_fit(P[pa:pb]); c2, d2, _ = line_fit(P[a:b])
                ang = np.degrees(np.arccos(min(1, abs(d1 @ d2))))
                _, _, r = line_fit(P[pa:max(pb, b)])
                if ang < 2.0 and np.abs(r).max() < 0.95:
                    merged[-1] = [pa, max(pb, b)]; continue
            if a < pb: a = pb
        merged.append([a, b])
    return [(a, b) for a, b in merged if b - a > 10]

def rebuild_contour(raw, step=0.2):
    P = resample(raw[:, ::-1], step)  # (row, col) -> (x, y)
    P, runs = straight_runs(P)
    runs = extend_and_merge(P, runs)
    # curvature-adaptive smoothing: gentle curves (the bowl) get 1.8 px, tight corners 0.5 px
    S2 = gaussian_filter1d(P, 2.0 / step, axis=0, mode='wrap')
    d = np.gradient(S2, axis=0); ang = np.unwrap(np.arctan2(d[:, 1], d[:, 0]))
    k = np.abs(np.gradient(ang)) / step
    k = gaussian_filter1d(k, 1.0 / step, mode='wrap')
    alpha = np.clip((0.12 - k) / (0.12 - 0.035), 0, 1)[:, None]
    Qs = gaussian_filter1d(P, 1.8 / step, axis=0, mode='wrap')
    Qw = gaussian_filter1d(P, 0.5 / step, axis=0, mode='wrap')
    Q = alpha * Qs + (1 - alpha) * Qw
    # the bowl and other gentle curves (radius over ~40 px): 3.5 px, which moves a 90 px
    # radius by under 0.1 px but removes the facets the source's pixel stairs leave
    beta = np.clip((0.035 - k) / (0.035 - 0.02), 0, 1)[:, None]
    Qg = gaussian_filter1d(P, 3.5 / step, axis=0, mode='wrap')
    Q = beta * Qg + (1 - beta) * Q
    for a, b in runs:
        c, dd, _ = line_fit(P[a:b])
        t = (P[a:b] - c) @ dd
        Q[a:b] = c + np.outer(t, dd)
    # blend each join over 2 px: inside the run the line wins, outside the curve wins,
    # with a smoothstep between.
    n = len(Q); w = int(1.0 / step)
    for a, b in runs:
        c, dd, _ = line_fit(P[a:b])
        for end, sgn in ((a, -1), (b - 1, 1)):
            for j in range(-w, w + 1):
                idx = (end + sgn * j) % n
                tt = (j + w) / (2 * w)          # 0 inside the run, 1 outside
                s_ = tt * tt * (3 - 2 * tt)
                on_line = c + ((Q[idx] - c) @ dd) * dd
                Q[idx] = (1 - s_) * on_line + s_ * Q[idx]
    # then soften only the joins: a 1.2 px smoothing weighted by a bump centred on each run
    # end (zero 3.5 px away), so run bodies stay exactly straight.
    Qs = gaussian_filter1d(Q, 1.2 / step, axis=0, mode='wrap')
    wgt = np.zeros(n); r = int(3.5 / step)
    for a, b in runs:
        for end in (a, b - 1):
            for j in range(-r, r + 1):
                idx = (end + j) % n
                wgt[idx] = max(wgt[idx], 0.5 * (1 + np.cos(np.pi * j / r)))
    Q = Q * (1 - wgt[:, None]) + Qs * wgt[:, None]
    Q = gaussian_filter1d(Q, 0.25 / step, axis=0, mode='wrap')
    return Q, runs

def to_path(Q, runs, every=4):
    """Straight runs become single L segments; the rest is Catmull-Rom through every 4th point."""
    n = len(Q); kind = np.zeros(n, int)
    for a, b in runs: kind[a:b] = 1
    keep = []
    i = 0
    while i < n:
        if kind[i]:
            j = i
            while j < n and kind[j]: j += 1
            keep += [(i, 'L'), (j - 1, 'L')]; i = j
        else:
            keep.append((i, 'C')); i += every
    pts = [Q[k] for k, _ in keep]; kinds = [t for _, t in keep]
    m = len(pts)
    out = [f"M{pts[0][0]:.2f} {pts[0][1]:.2f}"]
    for k in range(1, m + 1):
        p0, p1, p2, p3 = pts[(k - 2) % m], pts[(k - 1) % m], pts[k % m], pts[(k + 1) % m]
        if kinds[k % m] == 'L' and kinds[(k - 1) % m] == 'L':
            out.append(f"L{p2[0]:.2f} {p2[1]:.2f}")
        else:
            c1 = p1 + (p2 - p0) / 6; c2 = p2 - (p3 - p1) / 6
            if kinds[(k - 1) % m] == 'L': c1 = p1 + (p2 - p1) / 3
            if kinds[k % m] == 'L': c2 = p2 - (p2 - p1) / 3
            out.append(f"C{c1[0]:.2f} {c1[1]:.2f} {c2[0]:.2f} {c2[1]:.2f} {p2[0]:.2f} {p2[1]:.2f}")
    out.append("Z")
    return "".join(out)

def build(mask):
    padded = np.pad(mask, 4)
    cs = measure.find_contours(padded, 0.5)
    paths, report = [], []
    for c in cs:
        if len(c) < 20: continue
        c = c - 4
        Q, runs = rebuild_contour(c)
        paths.append(to_path(Q, runs))
        report.append({'points': len(Q), 'straight_runs': len(runs),
                       'straight_len_px': round(sum((b - a) * 0.2 for a, b in runs), 1)})
    return "".join(paths), report

if __name__ == '__main__':
    (H, W), sr, M = masks()
    out = {'W': W, 'H': H, 'sym_right': int(sr)}
    rep = {}
    for k, m in M.items():
        out[k], rep[k] = build(m)
    # the dot of the i is a circle: fit it exactly (algebraic least squares on the
    # sub-pixel edge) rather than trace it, so it stays round at any size
    c = max(measure.find_contours(np.pad(M['dot'], 4), 0.5), key=len) - 4
    x, y = c[:, 1], c[:, 0]
    A = np.c_[2 * x, 2 * y, np.ones_like(x)]
    sol, *_ = np.linalg.lstsq(A, x ** 2 + y ** 2, rcond=None)
    cx, cy = sol[0], sol[1]; r = np.sqrt(sol[2] + cx ** 2 + cy ** 2)
    resid = np.hypot(x - cx, y - cy) - r
    out['dot'] = (f"M{cx - r:.2f} {cy:.2f}A{r:.2f} {r:.2f} 0 1 0 {cx + r:.2f} {cy:.2f}"
                  f"A{r:.2f} {r:.2f} 0 1 0 {cx - r:.2f} {cy:.2f}Z")
    rep['dot'] = {'circle': [round(cx, 2), round(cy, 2), round(r, 2)], 'rms_px': round(float(np.sqrt((resid ** 2).mean())), 3)}
    json.dump(out, open(sys.argv[1] if len(sys.argv) > 1 else 'paths.json', 'w'))
    print(json.dumps(rep))
