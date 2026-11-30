/**
 * Prints /brand/print to public/brand/Remi-Brand-Standards-v03.pdf: 16:9 pages of 1920 by
 * 1080 px, with backgrounds, a tagged structure and bookmarks built from the headings.
 *
 * Run after `npm run build`:  node scripts/brand-pdf.mjs
 * It starts `next start` on BRAND_PDF_PORT (default 3399) and stops it when done.
 * Set BRAND_PDF_URL to print from a server that is already running instead.
 * Uses an installed Chrome by default (PW_CHANNEL, default "chrome").
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(root, process.argv[2] ?? "public/brand/Remi-Brand-Standards-v03.pdf");
const port = Number(process.env.BRAND_PDF_PORT ?? 3399);
let url = process.env.BRAND_PDF_URL;
let server;

async function waitFor(target, ms = 60000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try { if ((await fetch(target)).ok) return; } catch { /* not up yet */ }
    await new Promise((done) => setTimeout(done, 500));
  }
  throw new Error(`No answer from ${target}`);
}

try {
  if (!url) {
    url = `http://localhost:${port}/brand/print`;
    // Own process group, so stopping it also stops the next-server child that npx starts.
    server = spawn("npx", ["next", "start", "-p", String(port)], { cwd: root, stdio: "ignore", detached: true, env: { ...process.env, NEXT_PUBLIC_API_MODE: "mock" } });
    await waitFor(url);
  }
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? "chrome" });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(url, { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print", reducedMotion: "reduce" });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((done) => { img.onload = img.onerror = done; }))));
  });
  mkdirSync(dirname(out), { recursive: true });
  await page.pdf({
    path: out, width: "1920px", height: "1080px", printBackground: true, margin: { top: "0", right: "0", bottom: "0", left: "0" },
    outline: true, tagged: true,
  });
  const slides = await page.locator(".bs-slide").count();
  await browser.close();
  console.log(`Wrote ${out} (${slides} slides)`);
} finally {
  if (server?.pid) {
    try { process.kill(-server.pid, "SIGTERM"); } catch { server.kill(); }
  }
}
