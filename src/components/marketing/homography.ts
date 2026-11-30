/**
 * Projective mapping from a flat rectangle to any four points.
 *
 * The marketing phone plates are photographs with a transparent screen. A live HTML screen is
 * drawn at a fixed design size (see --mkt-screen-width/height) and placed under the plate with a
 * CSS matrix3d that maps its corners onto the four corners of the glass. Pure maths, no DOM.
 */

export type Point = readonly [number, number];
export type Quad = { tl: Point; tr: Point; br: Point; bl: Point };
/** Row-major 3 by 3 matrix [a, b, c, d, e, f, g, h, 1]. */
export type Homography = readonly number[];

/** Solves A x = b by Gaussian elimination with partial pivoting. Throws if A is singular. */
function solveLinear(matrix: number[][], vector: number[]): number[] {
  const n = vector.length;
  const a = matrix.map((row, index) => [...row, vector[index]!]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(a[row]![col]!) > Math.abs(a[pivot]![col]!)) pivot = row;
    if (Math.abs(a[pivot]![col]!) < 1e-12) throw new Error("The four points do not define a projective transform.");
    [a[col], a[pivot]] = [a[pivot]!, a[col]!];
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = a[row]![col]! / a[col]![col]!;
      for (let k = col; k <= n; k++) a[row]![k]! -= factor * a[col]![k]!;
    }
  }
  return a.map((row, index) => row[n]! / row[index]!);
}

/** The homography that sends each source point to the destination point at the same index. */
export function solveHomography(source: readonly Point[], destination: readonly Point[]): Homography {
  if (source.length !== 4 || destination.length !== 4) throw new Error("A homography needs exactly four point pairs.");
  const rows: number[][] = [];
  const values: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = source[i]!;
    const [u, v] = destination[i]!;
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    values.push(u);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    values.push(v);
  }
  return [...solveLinear(rows, values), 1];
}

/** Maps a width by height rectangle, origin at its top left corner, onto a quad. */
export function rectToQuad(width: number, height: number, quad: Quad): Homography {
  if (!(width > 0 && height > 0)) throw new Error("The rectangle needs a positive width and height.");
  return solveHomography([[0, 0], [width, 0], [width, height], [0, height]], [quad.tl, quad.tr, quad.br, quad.bl]);
}

/** Where the homography sends one point. */
export function applyHomography(h: Homography, [x, y]: Point): Point {
  const w = h[6]! * x + h[7]! * y + 1;
  return [(h[0]! * x + h[1]! * y + h[2]!) / w, (h[3]! * x + h[4]! * y + h[5]!) / w];
}

const tidy = (value: number) => {
  const rounded = Number(value.toPrecision(9));
  return Object.is(rounded, -0) ? 0 : rounded;
};

/**
 * The CSS matrix3d for a homography. CSS lists the 4 by 4 matrix column by column, and the
 * element needs `transform-origin: 0 0` so its top left corner is the source origin.
 */
export function toMatrix3d(h: Homography): string {
  const [a, b, c, d, e, f, g, k] = h.map(tidy) as number[];
  return `matrix3d(${[a, d, 0, g, b, e, 0, k, 0, 0, 1, 0, c, f, 0, 1].join(", ")})`;
}

/** Scales a quad given in percent of an image to pixels of the image as displayed. */
export function quadFromPercent(percent: Quad, width: number, height: number): Quad {
  const scale = ([x, y]: Point): Point => [(x / 100) * width, (y / 100) * height];
  return { tl: scale(percent.tl), tr: scale(percent.tr), br: scale(percent.br), bl: scale(percent.bl) };
}

/** The CSS polygon() for a quad in percent, for the clip-path of a screen backdrop. */
export function quadToPolygon(percent: Quad): string {
  return `polygon(${[percent.tl, percent.tr, percent.br, percent.bl].map(([x, y]) => `${x}% ${y}%`).join(", ")})`;
}

/** The matrix3d that fits a screen of the given design size onto a plate shown at plateWidth by plateHeight. */
export function screenTransform(screen: { width: number; height: number }, quadPercent: Quad, plateWidth: number, plateHeight: number): string {
  return toMatrix3d(rectToQuad(screen.width, screen.height, quadFromPercent(quadPercent, plateWidth, plateHeight)));
}
