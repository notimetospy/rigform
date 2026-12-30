import { chromium } from "playwright-core";
import fs from "node:fs";
import sharp from "sharp";
const base = "http://127.0.0.1:3120";
const list = await (await fetch(base + "/api/parts/request?library=1")).json();
const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 760 } });
  await page.goto(base + "/models", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("canvas[data-case]");
  const input = page.getByRole("searchbox");
  for (const p of list.filter((p) => !p.thumb)) {
    try {
      await input.fill(p.slug);
      const canvas = page.locator(
        "canvas[data-" + p.category + '="' + p.slug + '"]',
      );
      await canvas.waitFor({ timeout: 18000 });
      await page.waitForTimeout(900);
      const b = await canvas.screenshot({ timeout: 8000 });
      const image = sharp(b).resize(240, 240, { fit: "cover" });
      const f =
        "public/previews/" + p.slug + (p.inspectOnly ? ".webp" : ".png");
      const result = await (
        p.inspectOnly ? image.webp({ quality: 90 }) : image.png()
      ).toBuffer();
      const { channels } = await sharp(result).stats();
      if (channels[0].stdev < 4) throw Error("blank");
      fs.writeFileSync(f, result);
      console.log(p.slug, "saved");
    } catch (e) {
      console.log(p.slug, e.message.slice(0, 120));
    }
  }
} finally {
  await browser.close();
}
