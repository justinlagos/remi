# Brand source

- `Remi_Brand_Identity_Standards_v02.pdf`: the client's guideline (version 02, November 2026, proposed).
- `trace.py`: rebuilds the logo as vector artwork from the raster logo embedded in that PDF. Traced at
  6x with potrace; the dent on the lower terminal of the "e" is repaired before tracing; the violet
  symbol and i-dot are separated from the Midnight letters so each colourway uses exact brand colours.
- `rebuild.py` (current artwork, 30 Nov 2026): rebuilds the outlines from the raster's anti-aliased
  edge at sub-pixel precision instead of thresholding it. Long straight runs (the 50 degree
  diagonals, the horizontals) are snapped to fitted lines, which removes the pixel stairs the
  261 px source leaves; curves are smoothed in proportion to how gentle they are, so the bowl is
  round and the small corner roundings stay crisp; the i-dot is an exact fitted circle (0.18 px
  RMS). Against the source alpha: symbol area within 0.3 per cent, mean edge difference about 0.2 px.
  Edge angles re-measured: top cut 50.5, lower diagonal outer 50.4, inner 51.8, leg 51.5 to 52.3
  degrees. Needs numpy, scipy, scikit-image and Pillow. `python3 rebuild.py paths-dense.json`, then
  `python3 compact.py paths-dense.json paths.json` re-vectorises the clean outlines at 12x with
  potrace's curve optimisation (shape change about 0.02 source px, files about ten times smaller),
  then `python3 build_svg.py` writes the colourways.
- `trace.py`: the first trace (potrace at 6x). Kept for reference; superseded by `rebuild.py`.
- The small knob where the lower terminal of the "e" begins is in the supplied artwork and is kept;
  confirm it with the identity designer.
- `build_svg.py`: writes every colourway and the symbol, app icon, avatar and favicon to `public/brand/`.

This is a careful trace, not the designer's master file. Before launch, replace it with master
vector artwork from the identity designer (brand standards, Governance: "Rebuild source logo as
precision vector artwork").
