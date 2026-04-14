// Color Overlay — semi-transparent tint over the entire page (Irlen syndrome style)
// Reduces visual stress caused by high-contrast black-on-white text

(function () {
  const ID = 'adhd-color-overlay';
  const PRESETS = {
    yellow:    '#ffe599',
    blue:      '#b3d9ff',
    green:     '#c8f0c8',
    peach:     '#ffd6b3',
    lavender:  '#e0d0ff',
    rose:      '#ffc0cb',
    aqua:      '#b3fff0',
    gray:      '#d0d0d0',
    goldenrod: '#ffd700',
    white:     '#ffffff',
  };

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }

  function enable({ color = '#ffe599', opacity = 0.15 } = {}) {
    disable();
    const { r, g, b } = hexToRgb(color);
    const el = document.createElement('div');
    el.id = ID;
    Object.assign(el.style, {
      position: 'fixed',
      inset: '0',
      backgroundColor: `rgba(${r}, ${g}, ${b}, ${opacity})`,
      pointerEvents: 'none',
      zIndex: '2147483645',
    });
    document.body.appendChild(el);
  }

  function disable() {
    document.getElementById(ID)?.remove();
  }

  window.ADHDFeatures = window.ADHDFeatures || {};
  window.ADHDFeatures.colorOverlay = { enable, disable };
})();
