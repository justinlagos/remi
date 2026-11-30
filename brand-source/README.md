# Brand source

- `Remi_Brand_Identity_Standards_v02.pdf`: the client's guideline (version 02, November 2026, proposed).
- `trace.py`: rebuilds the logo as vector artwork from the raster logo embedded in that PDF. Traced at
  6x with potrace; the dent on the lower terminal of the "e" is repaired before tracing; the violet
  symbol and i-dot are separated from the Midnight letters so each colourway uses exact brand colours.
- `build_svg.py`: writes every colourway and the symbol, app icon, avatar and favicon to `public/brand/`.

This is a careful trace, not the designer's master file. Before launch, replace it with master
vector artwork from the identity designer (brand standards, Governance: "Rebuild source logo as
precision vector artwork").
