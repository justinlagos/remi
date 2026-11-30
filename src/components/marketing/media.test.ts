import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mt } from "@/messages/marketing.en";
import { allMediaFiles, MEDIA, PLATES, srcSetFor, VIDEO } from "./media";

const root = join(__dirname, "../../..");
const contentTodo = readFileSync(join(root, "docs/CONTENT-TODO.md"), "utf8");

describe("media manifest", () => {
  const files = allMediaFiles();

  it("points only at files that exist in public/media", () => {
    const missing = files.filter((file) => !existsSync(join(root, "public", file.src)) || statSync(join(root, "public", file.src)).size === 0);
    expect(missing.map((file) => file.src)).toEqual([]);
  });

  it("marks every people photo and video as a generated placeholder until commissioned photography arrives", () => {
    expect(files.every((file) => file.status === "placeholder-generated")).toBe(true);
  });

  it("lists every placeholder file in docs/CONTENT-TODO.md", () => {
    const unlisted = files.filter((file) => file.status === "placeholder-generated" && !contentTodo.includes(`\`${file.src.replace("/media/", "")}\``));
    expect(unlisted.map((file) => file.src)).toEqual([]);
  });

  it("gives every image descriptive alt text", () => {
    for (const asset of Object.values(MEDIA)) {
      const alt = mt(asset.alt);
      expect(alt.length, asset.src).toBeGreaterThan(30);
      expect(alt, asset.src).not.toMatch(/^(image|photo|picture) of/i);
      expect(alt, asset.src).not.toMatch(/[–—]/);
    }
  });

  it("offers each video size as WebM and MP4, with a poster", () => {
    for (const video of Object.values(VIDEO)) {
      expect(video.poster.src).toMatch(/\.webp$/);
      for (const source of video.sources) expect(source.files.map((file) => file.type)).toEqual(["video/webm", "video/mp4"]);
    }
  });

  it("builds a srcset from the small and full copies", () => {
    expect(srcSetFor(MEDIA.senderBus)).toBe("/media/sender-bus-900.webp 900w, /media/sender-bus.webp 1400w");
    expect(srcSetFor(MEDIA.heroPoster)).toBeUndefined();
  });

  it("has a screen quad inside the image for each phone plate", () => {
    for (const plate of Object.values(PLATES)) {
      for (const [x, y] of [plate.quad.tl, plate.quad.tr, plate.quad.br, plate.quad.bl]) {
        expect(x).toBeGreaterThan(0);
        expect(x).toBeLessThan(100);
        expect(y).toBeGreaterThan(0);
        expect(y).toBeLessThan(100);
      }
    }
  });
});
