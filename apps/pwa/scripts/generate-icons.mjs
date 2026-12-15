import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const iconDirectory = new URL('../public/icons/', import.meta.url);
const source = await readFile(new URL('u-scan.svg', iconDirectory), 'utf8');
const browser = await chromium.launch({
  ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
});
try {
  await mkdir(iconDirectory, { recursive: true });
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [name, size] of [
    ['icon-192.png', 192],
    ['icon-512.png', 512],
    ['maskable-192.png', 192],
    ['maskable-512.png', 512],
    ['apple-touch-icon.png', 180],
  ]) {
    // Android e iOS aplican su propio recorte sobre un fondo opaco.
    const fullBleed = name.startsWith('maskable-') || name === 'apple-touch-icon.png';
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<style>html,body{margin:0}svg{display:block;width:100vw;height:100vh}${fullBleed ? 'rect{rx:0}' : ''}</style>${source}`,
    );
    await page.screenshot({
      path: fileURLToPath(new URL(name, iconDirectory)),
      omitBackground: !fullBleed,
    });
  }
} finally {
  await browser.close();
}
