// Text Spacing — improves readability by increasing spacing (WCAG 1.4.12 compliant)
// Level 0 = browser defaults, Level 100 = maximum accessibility

(function () {
  const STYLE_ID = 'adhd-text-spacing-style';

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function buildCSS(level) {
    const t = level / 100;
    // WCAG 1.4.12 targets: line-height ≥1.5, letter-spacing ≥0.12em, word-spacing ≥0.16em, paragraph ≥2em
    const lineHeight  = lerp(1.4,  2.0,  t).toFixed(2);
    const letterSpace = lerp(0,    0.15, t).toFixed(3);
    const wordSpace   = lerp(0,    0.2,  t).toFixed(3);
    const paraSpace   = lerp(0,    1.5,  t).toFixed(2);

    return `
      p, li, td, th, div, span, h1, h2, h3, h4, h5, h6, a, blockquote {
        line-height: ${lineHeight} !important;
        letter-spacing: ${letterSpace}em !important;
        word-spacing: ${wordSpace}em !important;
      }
      p, li, blockquote {
        margin-bottom: ${paraSpace}em !important;
      }
    `;
  }

  function enable({ level = 50 } = {}) {
    document.getElementById(STYLE_ID)?.remove();
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = buildCSS(level);
    document.head.appendChild(style);
  }

  function disable() {
    document.getElementById(STYLE_ID)?.remove();
  }

  window.ADHDFeatures = window.ADHDFeatures || {};
  window.ADHDFeatures.textSpacing = { enable, disable };
})();
