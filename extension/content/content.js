// Content script entry point — loads and manages all features
// Features self-register on window.ADHDFeatures (loaded before this script via manifest)

function loadSettings() {
  return new Promise((resolve) => {
    chrome.storage.sync.get('settings', (data) => {
      resolve(data.settings || {});
    });
  });
}

function applySettings(settings) {
  for (const [key, config] of Object.entries(settings)) {
    const feature = window.ADHDFeatures?.[key];
    if (!feature) continue;
    if (config.enabled) {
      feature.enable(config);
    } else {
      feature.disable();
    }
  }
}

// Listen for updates from the popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'FEATURE_TOGGLE') {
    const feature = window.ADHDFeatures?.[message.key];
    if (!feature) return sendResponse({ ok: false });
    message.enabled ? feature.enable(message.config) : feature.disable();
    sendResponse({ ok: true });
  }
});

// Apply saved settings on page load
loadSettings().then(applySettings);
