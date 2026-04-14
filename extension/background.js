// Service worker — handles messages and settings sync

const DEFAULT_SETTINGS = {
  focusBold: { enabled: false, intensity: 50 },
  fontSwitcher: { enabled: false, font: 'atkinson' },
  readingRuler: { enabled: false, color: '#ffff00', opacity: 0.3, height: 40 },
  colorOverlay: { enabled: false, color: '#ffe599', opacity: 0.15 },
  textSpacing: { enabled: false, level: 50 },
  colorFlow: { enabled: false, preset: 'classic' },
};

// Seed defaults on first install
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.get('settings', (data) => {
    if (!data.settings) {
      chrome.storage.sync.set({ settings: DEFAULT_SETTINGS });
    }
  });
});

// Relay messages from popup to the active tab's content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'RELAY_TO_CONTENT') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return sendResponse({ ok: false });
      chrome.tabs.sendMessage(tabs[0].id, message.payload, (resp) => {
        void chrome.runtime.lastError; // suppress errors on tabs without a content script
        sendResponse(resp || { ok: true });
      });
    });
    return true; // keep channel open for async response
  }
});
