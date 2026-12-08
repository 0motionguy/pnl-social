// The case as a still picture: the link preview on X, Telegram and Discord, and the front page's cards.
//   npm run dev   (in another terminal)
//   node scripts/case-still.cjs [base] [--front]     default base http://127.0.0.1:4321
// Opens /embed/case/<id>?still=1 (the finished case at rest, no motion, no live marking) and saves the case alone on a
// transparent ground at 2x as public/case/still/<id>.png, so it sits on dark and light cards alike.
// --front saves the Telegram post's picture instead: the case facing the viewer straight on, at its full height, on
// black, as public/case/still/front/<id>.png (scripts/telegram-post.ts).
const { chromium } = require("playwright");
const path = require("path");
const fs = require("fs");
const trades = require("../src/case/trades.json");

const args = process.argv.slice(2);
const front = args.includes("--front");
const base = args.find((a) => !a.startsWith("--")) ?? "http://127.0.0.1:4321";
(async () => {
  const b = await chromium.launch({ args: ["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"] });
  const page = await b.newPage({ viewport: { width: 520, height: 760 }, deviceScaleFactor: 2, colorScheme: "dark" });
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  const out = path.join(__dirname, "..", "public", "case", "still", front ? "front" : "");
  fs.mkdirSync(out, { recursive: true });
  for (const { id } of trades) {
    await page.goto(`${base}/embed/case/${id}?still=1&theme=dark${front ? "&front=1" : ""}`, { waitUntil: "load" });
    await page.waitForSelector("body[data-ready]", { timeout: 30000 });
    await page.waitForTimeout(800);
    const file = path.join(out, `${id}.png`);
    if (front) await page.evaluate(() => { document.documentElement.style.background = "#000"; document.body.style.background = "#000"; });
    await page.locator("[data-kc-stage]").first().screenshot({ path: file, omitBackground: !front });
    console.log("still", front ? "front" : "", id, fs.statSync(file).size, "bytes");
  }
  await b.close();
})();
