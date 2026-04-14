#!/usr/bin/env node
// download-fonts.js — downloads OFL font files into extension/assets/fonts/
//
// Usage:  node scripts/download-fonts.js
// Requires: Node.js 18+ (built-in fetch)

const https = require('https');
const fs = require('fs');
const path = require('path');

const FONTS_DIR = path.join(__dirname, '..', 'extension', 'assets', 'fonts');

// Google Fonts CSS API — returns @font-face rules with real woff2 URLs
const GOOGLE_FONTS_CSS = [
  {
    dir: 'AtkinsonHyperlegible',
    url: 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&display=swap',
  },
  {
    dir: 'Lexend',
    url: 'https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;700&display=swap',
  },
];

// OpenDyslexic — direct woff2 from GitHub releases
const OPENDYSLEXIC_FILES = [
  {
    file: 'OpenDyslexic-Regular.woff2',
    url: 'https://github.com/antijingoist/opendyslexic/raw/master/compiled/OpenDyslexic-Regular.woff2',
  },
  {
    file: 'OpenDyslexic-Bold.woff2',
    url: 'https://github.com/antijingoist/opendyslexic/raw/master/compiled/OpenDyslexic-Bold.woff2',
  },
  {
    file: 'OpenDyslexic-Italic.woff2',
    url: 'https://github.com/antijingoist/opendyslexic/raw/master/compiled/OpenDyslexic-Italic.woff2',
  },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

function get(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = { headers: { 'User-Agent': 'Mozilla/5.0', ...headers } };
    https.get(url, options, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return get(res.headers.location, headers).then(resolve).catch(reject);
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    }).on('error', reject);
  });
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function parseWoff2Urls(css) {
  const results = [];
  const re = /font-weight:\s*(\d+)[\s\S]*?font-style:\s*(\w+)[\s\S]*?url\(([^)]+\.woff2)\)/g;
  let m;
  while ((m = re.exec(css)) !== null) {
    const urlRaw = m[3].replace(/['"]/g, '');
    const weight = m[1];
    const style  = m[2];
    // Derive filename from the URL path (last segment, no query)
    const base = urlRaw.split('/').pop().split('?')[0];
    results.push({ url: urlRaw, weight, style, file: base });
  }
  return results;
}

// ── Download routines ─────────────────────────────────────────────────────────

async function downloadGoogleFont({ dir, url }) {
  console.log(`\n→ Fetching CSS for ${dir}…`);
  const css = (await get(url, {
    // Spoof a modern Chrome UA so Google Fonts serves woff2 (not woff/ttf)
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
  })).toString();

  const entries = parseWoff2Urls(css);
  if (!entries.length) {
    console.warn(`  ⚠ No woff2 URLs found in ${dir} CSS response`);
    return;
  }

  const destDir = path.join(FONTS_DIR, dir);
  ensureDir(destDir);

  for (const { url: fontUrl, weight, style, file } of entries) {
    const dest = path.join(destDir, file);
    if (fs.existsSync(dest)) { console.log(`  skip  ${file} (already exists)`); continue; }
    console.log(`  ↓ ${file}  (weight ${weight}, ${style})`);
    const buf = await get(fontUrl);
    fs.writeFileSync(dest, buf);
  }
}

async function downloadOpenDyslexic() {
  console.log('\n→ Fetching OpenDyslexic…');
  const destDir = path.join(FONTS_DIR, 'OpenDyslexic');
  ensureDir(destDir);

  for (const { file, url } of OPENDYSLEXIC_FILES) {
    const dest = path.join(destDir, file);
    if (fs.existsSync(dest)) { console.log(`  skip  ${file} (already exists)`); continue; }
    console.log(`  ↓ ${file}`);
    const buf = await get(url);
    fs.writeFileSync(dest, buf);
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────

(async () => {
  ensureDir(FONTS_DIR);
  console.log(`Downloading fonts to ${FONTS_DIR}`);

  await downloadOpenDyslexic();
  for (const font of GOOGLE_FONTS_CSS) await downloadGoogleFont(font);

  console.log('\n✓ Done. Reload the extension in chrome://extensions');
})().catch((err) => { console.error(err); process.exit(1); });
