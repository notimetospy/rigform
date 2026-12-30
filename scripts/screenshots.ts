import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
const imported = process.argv[3] === "o11";
const folder = imported ? "screenshots/o11" : "screenshots/products";
const base = process.argv[2] || "http://127.0.0.1:3111";
const run = async () => {
  await mkdir(folder, { recursive: true });
  const browser = await chromium.launch({
    channel: "chrome",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 850 },
      deviceScaleFactor: 1.5,
      reducedMotion: "reduce",
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    });
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text().slice(0, 1200));
        errors.push(m.text());
      }
    });
    const canvas = page.locator("canvas");
    async function load(view: string) {
      await page.goto(
        base + "/?review=" + view + (imported ? "&build=o11" : ""),
      );
      if (imported)
        await page.waitForFunction(
          () =>
            document.querySelector("canvas")?.dataset.models?.split(",")
              .length === 4,
        );
      await page.waitForTimeout(700);
      await page.waitForFunction(
        () =>
          JSON.parse(document.querySelector("canvas")?.dataset.stats || "{}")
            .frame >= 2,
      );
    }
    await load("perspective");
    for (const view of [
      "perspective",
      "Front",
      "Side",
      "Top",
      "fan",
      "gpu",
      "cooler",
      "rotor",
      "board",
    ]) {
      if (
        view === "fan" ||
        view === "gpu" ||
        view === "cooler" ||
        view === "rotor" ||
        view === "board"
      )
        await load(view);
      else if (view !== "perspective") {
        await page.locator(".upper button").first().click();
        await page.locator(".menu").getByText(view, { exact: true }).click();
        await page.waitForTimeout(450);
      }
      await page.locator(".viewer").screenshot({
        style: ".upper,.dock,.hint{visibility:hidden!important}",
        path: folder + "/" + view.toLowerCase() + ".png",
      });
      console.log(view, await canvas.getAttribute("data-stats"));
      if (process.argv[3] === "preview") return;
    }
    await load("perspective");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const stats = await canvas.evaluate(async (el) => {
      const read = () => JSON.parse(el.getAttribute("data-stats")!);
      const next = () =>
        new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      for (let i = 0; i < 5; i++) await next();
      const first = read(),
        start = performance.now();
      do {
        await next();
      } while (performance.now() - start < 3000);
      const ms = performance.now() - start,
        last = read();
      const gl = (el as HTMLCanvasElement).getContext("webgl2")!;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      return {
        ...last,
        fps: ((last.frame - first.frame) * 1000) / ms,
        ms,
        gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : "unknown",
        width: gl.drawingBufferWidth,
        height: gl.drawingBufferHeight,
      };
    });
    console.log(stats);
    await writeFile(folder + "/metrics.json", JSON.stringify(stats, null, 2));
    if (errors.length || stats.triangles > 600000 || !stats.hdr)
      throw Error("Rendering check failed");
  } finally {
    await browser.close();
  }
};
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
