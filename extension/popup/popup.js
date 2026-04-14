// Popup controller — manages UI toggles and syncs state with the content script

const FEATURES = ['focusBold', 'textSpacing', 'colorFlow', 'fontSwitcher', 'readingRuler', 'colorOverlay'];

// Local mirror of chrome.storage.sync
let settings = {};

// ─── Utilities ────────────────────────────────────────────────────────────────

function sendToContent(type, payload) {
  chrome.runtime.sendMessage({ type: 'RELAY_TO_CONTENT', payload: { type, ...payload } });
}

function saveSettings() {
  chrome.storage.sync.set({ settings });
}

function readConfig(feature) {
  switch (feature) {
    case 'focusBold':
      return { intensity: +document.getElementById('focusBold-intensity').value };
    case 'fontSwitcher':
      return { font: document.getElementById('fontSwitcher-font').value };
    case 'readingRuler':
      return {
        color: document.querySelector('#ruler-colors .color-swatch.active')?.dataset.color || '#ffff00',
        opacity: +document.getElementById('readingRuler-opacity').value / 100,
        height: +document.getElementById('readingRuler-height').value,
      };
    case 'colorOverlay':
      return {
        color: document.querySelector('#overlay-colors .color-swatch.active')?.dataset.color || '#ffe599',
        opacity: +document.getElementById('colorOverlay-opacity').value / 100,
      };
    case 'textSpacing':
      return { level: +document.getElementById('textSpacing-level').value };
    case 'colorFlow':
      return { preset: document.getElementById('colorFlow-preset').value };
    default:
      return {};
  }
}

function applyUIState(feature, enabled) {
  const ctrl = document.getElementById(`ctrl-${feature}`);
  if (ctrl) ctrl.classList.toggle('open', enabled);
}

// ─── Toggle feature ───────────────────────────────────────────────────────────

function onToggle(feature, enabled) {
  const config = readConfig(feature);
  settings[feature] = { enabled, ...config };
  saveSettings();
  applyUIState(feature, enabled);
  sendToContent('FEATURE_TOGGLE', { key: feature, enabled, config });
}

// ─── Config change (sliders, selects, color swatches) ────────────────────────

function onConfigChange(feature) {
  if (!settings[feature]?.enabled) return;
  const config = readConfig(feature);
  settings[feature] = { ...settings[feature], ...config };
  saveSettings();
  sendToContent('FEATURE_TOGGLE', { key: feature, enabled: true, config });
}

// ─── Color swatch selection ───────────────────────────────────────────────────

function setupColorSwatches(groupId, feature) {
  document.getElementById(groupId).querySelectorAll('.color-swatch').forEach((swatch) => {
    swatch.addEventListener('click', () => {
      document.getElementById(groupId).querySelectorAll('.color-swatch').forEach((s) => s.classList.remove('active'));
      swatch.classList.add('active');
      onConfigChange(feature);
    });
  });
}

// ─── Expand/collapse feature controls on header click ────────────────────────

function setupFeatureHeaders() {
  document.querySelectorAll('.feature-header').forEach((header) => {
    header.addEventListener('click', () => {
      const feature = header.dataset.feature;
      const ctrl = document.getElementById(`ctrl-${feature}`);
      if (ctrl) ctrl.classList.toggle('open');
    });
  });
}

// ─── Toggle inputs ────────────────────────────────────────────────────────────

function setupToggles() {
  FEATURES.forEach((feature) => {
    const input = document.getElementById(`toggle-${feature}`);
    if (!input) return;
    input.addEventListener('change', () => onToggle(feature, input.checked));
  });
}

// ─── Sliders ─────────────────────────────────────────────────────────────────

function setupSliders() {
  ['focusBold-intensity', 'readingRuler-opacity', 'readingRuler-height',
   'colorOverlay-opacity', 'textSpacing-level'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const feature = id.split('-')[0];
    el.addEventListener('input', () => onConfigChange(feature));
  });
}

// ─── Selects ─────────────────────────────────────────────────────────────────

function setupSelects() {
  [
    ['fontSwitcher-font', 'fontSwitcher'],
    ['colorFlow-preset',  'colorFlow'],
  ].forEach(([id, feature]) => {
    document.getElementById(id)?.addEventListener('change', () => onConfigChange(feature));
  });
}

// ─── Init: load settings and restore UI state ─────────────────────────────────

function restoreUI(savedSettings) {
  settings = savedSettings;

  FEATURES.forEach((feature) => {
    const config = savedSettings[feature] || {};
    const input  = document.getElementById(`toggle-${feature}`);
    if (input) input.checked = config.enabled || false;
    applyUIState(feature, config.enabled || false);

    // Restore control values
    switch (feature) {
      case 'focusBold':
        if (config.intensity !== undefined)
          document.getElementById('focusBold-intensity').value = config.intensity;
        break;
      case 'fontSwitcher':
        if (config.font)
          document.getElementById('fontSwitcher-font').value = config.font;
        break;
      case 'readingRuler':
        if (config.color) {
          document.querySelectorAll('#ruler-colors .color-swatch').forEach((s) => {
            s.classList.toggle('active', s.dataset.color === config.color);
          });
        }
        if (config.opacity !== undefined)
          document.getElementById('readingRuler-opacity').value = Math.round(config.opacity * 100);
        if (config.height !== undefined)
          document.getElementById('readingRuler-height').value = config.height;
        break;
      case 'colorOverlay':
        if (config.color) {
          document.querySelectorAll('#overlay-colors .color-swatch').forEach((s) => {
            s.classList.toggle('active', s.dataset.color === config.color);
          });
        }
        if (config.opacity !== undefined)
          document.getElementById('colorOverlay-opacity').value = Math.round(config.opacity * 100);
        break;
      case 'textSpacing':
        if (config.level !== undefined)
          document.getElementById('textSpacing-level').value = config.level;
        break;
      case 'colorFlow':
        if (config.preset)
          document.getElementById('colorFlow-preset').value = config.preset;
        break;
    }
  });
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  setupFeatureHeaders();
  setupToggles();
  setupSliders();
  setupSelects();
  setupColorSwatches('ruler-colors', 'readingRuler');
  setupColorSwatches('overlay-colors', 'colorOverlay');

  chrome.storage.sync.get('settings', (data) => {
    restoreUI(data.settings || {});
  });
});
