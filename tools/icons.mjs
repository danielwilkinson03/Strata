/**
 * Makes every picture of the app icon from `packages/app/public/icon.svg`: the web version's, the iPhone app's, and
 * the picture the iPhone app starts with. Android draws its own copy, in `ic_launcher_scene.xml`.
 * Usage: npm run icons
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const app = (path) => fileURLToPath(new URL(`../packages/app/${path}`, import.meta.url));
const icon = `data:image/svg+xml;base64,${readFileSync(app('public/icon.svg')).toString('base64')}`;
const ASSETS = 'ios/App/App/Assets.xcassets';
/** [file, size of the picture, size of the icon in it] */
const PICTURES = [
  ['public/icon-180.png', 180, 180],
  ['public/icon-192.png', 192, 192],
  ['public/icon-512.png', 512, 512],
  [`${ASSETS}/AppIcon.appiconset/AppIcon-512@2x.png`, 1024, 1024],
  [`${ASSETS}/Splash.imageset/splash.png`, 1366, 230],
];

const browser = await chromium.launch();
try {
  for (const [file, size, inner] of PICTURES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const round = inner < size ? inner * 0.22 : 0;
    await page.setContent(
      `<body style="margin:0;height:100vh;display:grid;place-items:center;background:#241b1e"><img src="${icon}" style="width:${inner}px;height:${inner}px;border-radius:${round}px">`,
    );
    await page.locator('img').evaluate((img) => img.decode());
    await page.screenshot({ path: app(file) });
    await page.close();
  }
} finally {
  await browser.close();
}
