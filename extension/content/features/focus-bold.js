// Focus Bold — bolds the first letters of each word
// Inspired by OpenBionic (open source), NOT "Bionic Reading" (trademark)

(function () {
  const ATTR = 'data-adhd-fb-original';
  const CLASS = 'adhd-focus-bold';
  let observer = null;

  function boldRatio(intensity) {
    // intensity: 0–100 → ratio: 0.25–0.75
    return 0.25 + (intensity / 100) * 0.5;
  }

  function boldWord(word, ratio) {
    if (word.length <= 1) return `<b>${word}</b>`;
    const boldLen = Math.max(1, Math.round(word.length * ratio));
    return `<b>${word.slice(0, boldLen)}</b>${word.slice(boldLen)}`;
  }

  function escapeHtml(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function processText(text, ratio) {
    return escapeHtml(text).replace(/(\b\w+\b)/g, (match) => boldWord(match, ratio));
  }

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'KBD', 'SAMP']);

  function shouldSkipNode(node) {
    return SKIP_TAGS.has(node.nodeName);
  }

  let processing = false;

  function processElement(el, ratio) {
    if (shouldSkipNode(el)) return;
    // Skip already-processed nodes
    if (el.hasAttribute(ATTR)) return;
    // Use a static snapshot to avoid iterating over newly inserted nodes
    const children = Array.from(el.childNodes);
    for (const node of children) {
      if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
        const span = document.createElement('span');
        span.setAttribute(ATTR, node.textContent);
        span.className = CLASS;
        span.innerHTML = processText(node.textContent, ratio);
        node.parentNode.replaceChild(span, node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        processElement(node, ratio);
      }
    }
  }

  function restore() {
    document.querySelectorAll(`[${ATTR}]`).forEach((el) => {
      el.replaceWith(document.createTextNode(el.getAttribute(ATTR)));
    });
  }

  window.ADHDFeatures = window.ADHDFeatures || {};
  window.ADHDFeatures.focusBold = {
    enable({ intensity = 50 } = {}) {
      restore();
      const ratio = boldRatio(intensity);
      processElement(document.body, ratio);

      // Watch for new nodes (SPAs, infinite scroll)
      // The processing flag prevents the observer from triggering itself
      observer = new MutationObserver((mutations) => {
        if (processing) return;
        processing = true;
        observer.disconnect();
        for (const m of mutations) {
          m.addedNodes.forEach((n) => {
            if (n.nodeType === Node.ELEMENT_NODE) processElement(n, ratio);
          });
        }
        observer.observe(document.body, { childList: true, subtree: true });
        processing = false;
      });
      observer.observe(document.body, { childList: true, subtree: true });
    },
    disable() {
      observer?.disconnect();
      observer = null;
      processing = false;
      restore();
    },
  };
})();
