// Font Switcher — replaces the page font with ADHD/dyslexia-friendly alternatives
// Supported fonts: OpenDyslexic (OFL), Atkinson Hyperlegible (OFL), Lexend (OFL)
//
// Font loading strategy:
//   1. Try local files in assets/fonts/ (run scripts/download-fonts.js first)
//   2. Fall back to CDN (Google Fonts / cdnfonts) if local files are absent

(function () {
  const STYLE_ID = 'adhd-font-switcher-style';

  const FONTS = {
    opendyslexic: {
      name: 'OpenDyslexic',
      family: "'OpenDyslexic', sans-serif",
      // Local woff2 files (relative to assets/fonts/)
      local: [
        { file: 'OpenDyslexic/OpenDyslexic-Regular.woff2', weight: 400, style: 'normal' },
        { file: 'OpenDyslexic/OpenDyslexic-Bold.woff2',    weight: 700, style: 'normal' },
        { file: 'OpenDyslexic/OpenDyslexic-Italic.woff2',  weight: 400, style: 'italic' },
      ],
      cdnImport: 'https://fonts.cdnfonts.com/css/opendyslexic',
    },
    atkinson: {
      name: 'Atkinson Hyperlegible',
      family: "'Atkinson Hyperlegible', sans-serif",
      local: [
        { file: 'AtkinsonHyperlegible/AtkinsonHyperlegible-Regular.woff2', weight: 400, style: 'normal' },
        { file: 'AtkinsonHyperlegible/AtkinsonHyperlegible-Bold.woff2',    weight: 700, style: 'normal' },
        { file: 'AtkinsonHyperlegible/AtkinsonHyperlegible-Italic.woff2',  weight: 400, style: 'italic' },
        { file: 'AtkinsonHyperlegible/AtkinsonHyperlegible-BoldItalic.woff2', weight: 700, style: 'italic' },
      ],
      cdnImport: 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&display=swap',
    },
    lexend: {
      name: 'Lexend',
      family: "'Lexend', sans-serif",
      local: [
        { file: 'Lexend/Lexend-Regular.woff2', weight: 400, style: 'normal' },
        { file: 'Lexend/Lexend-Bold.woff2',    weight: 700, style: 'normal' },
        { file: 'Lexend/Lexend-Light.woff2',   weight: 300, style: 'normal' },
        { file: 'Lexend/Lexend-Medium.woff2',  weight: 500, style: 'normal' },
      ],
      cdnImport: 'https://fonts.googleapis.com/css2?family=Lexend:wght@300;400;500;700&display=swap',
    },
  };

  const FAMILY_CSS = (family) => `
    body, p, div, span, li, td, th, h1, h2, h3, h4, h5, h6, a, button, input, textarea, label {
      font-family: ${family} !important;
    }
  `;

  // Check if the first local font file exists in the extension bundle
  async function localFontsAvailable(font) {
    try {
      const url = chrome.runtime.getURL(`assets/fonts/${font.local[0].file}`);
      const res = await fetch(url, { method: 'HEAD' });
      return res.ok;
    } catch {
      return false;
    }
  }

  function buildLocalFontFaces(font) {
    const base = chrome.runtime.getURL('assets/fonts/');
    return font.local.map(({ file, weight, style }) => `
      @font-face {
        font-family: '${font.name}';
        src: url('${base}${file}') format('woff2');
        font-weight: ${weight};
        font-style: ${style};
        font-display: swap;
      }
    `).join('\n');
  }

  async function inject(fontKey) {
    remove();
    const font = FONTS[fontKey];
    if (!font) return;

    const style = document.createElement('style');
    style.id = STYLE_ID;

    if (await localFontsAvailable(font)) {
      style.textContent = buildLocalFontFaces(font) + FAMILY_CSS(font.family);
    } else {
      style.textContent = `@import url('${font.cdnImport}');\n` + FAMILY_CSS(font.family);
    }

    document.head.appendChild(style);
  }

  function remove() {
    document.getElementById(STYLE_ID)?.remove();
  }

  window.ADHDFeatures = window.ADHDFeatures || {};
  window.ADHDFeatures.fontSwitcher = {
    enable({ font = 'atkinson' } = {}) { inject(font); },
    disable() { remove(); },
  };
})();
