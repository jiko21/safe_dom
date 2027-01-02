import { copyFileSync } from "node:fs";
import { chromium } from "playwright";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.goto(new URL("../docs/dist/index.html", import.meta.url).href);
  await page.evaluate(() => {
    const logo = document.querySelector(".brand");
    const title = document.querySelector("h1");
    const illustration = document.querySelector(".hero img");
    if (!logo || !title || !illustration) throw new Error("Missing social card elements");
    const caption = document.createElement("p");
    caption.textContent = "Generate TypeScript types from IDs and data attributes in HTML or JSX.";
    document.body.replaceChildren(logo, title, illustration, caption);
  });
  await page.addStyleTag({ content: `
    body { position:relative; height:630px; overflow:hidden }
    .brand { position:absolute; top:78px; left:66px; font-size:38px; letter-spacing:-.8px; gap:12px }
    .brand img { width:64px; height:64px }
    h1 { position:absolute; left:70px; top:205px; font-size:68px; line-height:1.06; letter-spacing:-.045em }
    body>img { position:absolute; width:570px; height:auto; right:6px; top:111px }
    p { position:absolute; left:73px; top:407px; font-size:26px; line-height:1.42; width:540px; letter-spacing:-.02em; color:#555550 }
  ` });
  await page.evaluate(async () => {
    await Promise.all(Array.from(document.images, image => image.decode()));
    for (const weight of [400, 700, 720]) {
      const faces = await document.fonts.load(`${weight} 32px Inter`);
      if (!faces.length) throw new Error("Missing Inter font");
    }
    await document.fonts.ready;
  });
  await page.screenshot({ path: "docs/site/og.png" });
  copyFileSync("docs/site/og.png", "docs/dist/og.png");
} finally {
  await browser.close();
}
