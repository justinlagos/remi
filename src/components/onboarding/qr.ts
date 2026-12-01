import { create } from "qrcode";

/** Modules of light margin around the code, as the QR specification asks. */
export const QR_QUIET_ZONE = 4;

export type QrDrawing = {
  /** Width and height of the whole drawing in modules, quiet zone included. */
  size: number;
  /** One SVG path of the dark modules, drawn as runs along each row. */
  path: string;
};

/**
 * The QR code for `value` as an SVG path (error correction M). Built from the module matrix, so
 * the page draws it with its own elements and tokens, never with injected markup.
 */
export function qrDrawing(value: string): QrDrawing {
  const { modules } = create(value, { errorCorrectionLevel: "M" });
  const { size } = modules;
  const parts: string[] = [];
  for (let row = 0; row < size; row += 1) {
    let column = 0;
    while (column < size) {
      if (!modules.get(row, column)) { column += 1; continue; }
      const start = column;
      while (column < size && modules.get(row, column)) column += 1;
      parts.push(`M${start + QR_QUIET_ZONE} ${row + QR_QUIET_ZONE}h${column - start}v1h-${column - start}z`);
    }
  }
  return { size: size + QR_QUIET_ZONE * 2, path: parts.join("") };
}
