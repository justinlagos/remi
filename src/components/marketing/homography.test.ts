import { describe, expect, it } from "vitest";
import plates from "../../../public/media/phone-plates.json";
import {
  applyHomography, quadFromPercent, quadToPolygon, rectToQuad, screenTransform, solveHomography, toMatrix3d,
  type Homography, type Point, type Quad,
} from "./homography";

const close = (actual: Point, expected: Point, digits = 6) => {
  expect(actual[0]).toBeCloseTo(expected[0], digits);
  expect(actual[1]).toBeCloseTo(expected[1], digits);
};

/** Applies a CSS matrix3d string to a point the way the browser does (column-major, then divide by w). */
function applyMatrix3d(css: string, [x, y]: Point): Point {
  const m = css.replace(/^matrix3d\(|\)$/g, "").split(",").map(Number);
  expect(m).toHaveLength(16);
  const X = m[0]! * x + m[4]! * y + m[12]!;
  const Y = m[1]! * x + m[5]! * y + m[13]!;
  const W = m[3]! * x + m[7]! * y + m[15]!;
  return [X / W, Y / W];
}

const tilted: Quad = { tl: [742.1, 461.7], tr: [1276, 530.6], br: [1113.9, 1694.9], bl: [585.1, 1624.6] };

describe("solveHomography", () => {
  it("is the identity when source and destination match", () => {
    const square: Point[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
    const h = solveHomography(square, square);
    [1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((value, index) => expect(h[index]).toBeCloseTo(value, 9));
  });

  it("sends every corner to its target, including a perspective quad", () => {
    const h = rectToQuad(360, 780, tilted);
    close(applyHomography(h, [0, 0]), tilted.tl);
    close(applyHomography(h, [360, 0]), tilted.tr);
    close(applyHomography(h, [360, 780]), tilted.br);
    close(applyHomography(h, [0, 780]), tilted.bl);
  });

  it("keeps straight lines straight: the centre lands on the crossing of the diagonals", () => {
    const h = rectToQuad(360, 780, tilted);
    const [cx, cy] = applyHomography(h, [180, 390]);
    // The crossing of tl-br and tr-bl.
    const [x1, y1] = tilted.tl, [x2, y2] = tilted.br, [x3, y3] = tilted.tr, [x4, y4] = tilted.bl;
    const d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    const px = ((x1 * y2 - y1 * x2) * (x3 - x4) - (x1 - x2) * (x3 * y4 - y3 * x4)) / d;
    const py = ((x1 * y2 - y1 * x2) * (y3 - y4) - (y1 - y2) * (x3 * y4 - y3 * x4)) / d;
    expect(cx).toBeCloseTo(px, 6);
    expect(cy).toBeCloseTo(py, 6);
  });

  it("is a plain scale and translate when the target is an upright rectangle", () => {
    const h = rectToQuad(100, 200, { tl: [10, 20], tr: [60, 20], br: [60, 120], bl: [10, 120] });
    expect(h[0]).toBeCloseTo(0.5, 9);
    expect(h[4]).toBeCloseTo(0.5, 9);
    expect(h[2]).toBeCloseTo(10, 9);
    expect(h[5]).toBeCloseTo(20, 9);
    expect(h[6]).toBeCloseTo(0, 12);
    expect(h[7]).toBeCloseTo(0, 12);
  });

  it("refuses points that do not span a plane", () => {
    const line: Point[] = [[0, 0], [1, 1], [2, 2], [3, 3]];
    expect(() => solveHomography([[0, 0], [1, 0], [1, 1], [0, 1]], line)).toThrow(/projective/);
    expect(() => solveHomography([[0, 0]], [[0, 0]])).toThrow(/four/);
    expect(() => rectToQuad(0, 10, tilted)).toThrow(/positive/);
  });
});

describe("toMatrix3d", () => {
  it("writes the matrix column by column so the browser maps the corners onto the quad", () => {
    const css = toMatrix3d(rectToQuad(360, 780, tilted));
    expect(css).toMatch(/^matrix3d\(/);
    close(applyMatrix3d(css, [0, 0]), tilted.tl, 3);
    close(applyMatrix3d(css, [360, 0]), tilted.tr, 3);
    close(applyMatrix3d(css, [360, 780]), tilted.br, 3);
    close(applyMatrix3d(css, [0, 780]), tilted.bl, 3);
  });

  it("never prints negative zero or exponent noise for an identity", () => {
    const identity: Homography = [1, -0, 0, 0, 1, 0, 0, 0, 1];
    expect(toMatrix3d(identity)).toBe("matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1)");
  });
});

describe("plates", () => {
  for (const [name, plate] of Object.entries(plates)) {
    const percent = plate.screenQuadPercent as unknown as Quad;

    it(`${name}: percent corners agree with the pixel corners in the source file`, () => {
      const scaled = quadFromPercent(percent, plate.width, plate.height);
      for (const corner of ["tl", "tr", "br", "bl"] as const) {
        const pixels = plate.screenQuad[corner] as unknown as Point;
        expect(Math.abs(scaled[corner][0] - pixels[0])).toBeLessThan(1);
        expect(Math.abs(scaled[corner][1] - pixels[1])).toBeLessThan(1);
      }
    });

    it(`${name}: the screen transform fits the glass at any displayed size`, () => {
      for (const [width, height] of [[480, 600], [720, 900], [1200, 1500]] as const) {
        const css = screenTransform({ width: 360, height: 780 }, percent, width, height);
        const target = quadFromPercent(percent, width, height);
        close(applyMatrix3d(css, [0, 0]), target.tl, 2);
        close(applyMatrix3d(css, [360, 780]), target.br, 2);
      }
    });

    it(`${name}: the backdrop polygon lists the four corners in order`, () => {
      expect(quadToPolygon(percent)).toBe(`polygon(${percent.tl[0]}% ${percent.tl[1]}%, ${percent.tr[0]}% ${percent.tr[1]}%, ${percent.br[0]}% ${percent.br[1]}%, ${percent.bl[0]}% ${percent.bl[1]}%)`);
    });
  }
});
