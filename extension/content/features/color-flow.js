// Color Flow — BeeLine Reader-style gradient coloring
//
// Each line flows from color A to color B.
// The next line starts exactly from B, so the eye follows the color chain
// seamlessly from line to line.
//
// Example (Classic palette):
//   Line 1: dark ──► blue
//   Line 2: blue ──► dark
//   Line 3: dark ──► red
//   Line 4: red  ──► dark
//   ...

(function () {
  const ATTR = 'data-adhd-cf';
  let observer = null;
  let resizeHandler = null;

  // Palettes: ordered list of HSL waypoints [H, S%, L%].
  // Lines cycle through consecutive pairs: line 0 = stops[0]→stops[1],
  // line 1 = stops[1]→stops[2], line 2 = stops[2]→stops[3], ...
  // wrapping around when the list is exhausted.
  const PALETTES = {
    classic: [
      [0,   0, 12],   // near-black
      [213, 75, 42],  // blue
      [0,   0, 12],   // near-black
      [2,   72, 44],  // red
      [0,   0, 12],   // near-black
      [145, 62, 36],  // green
      [0,   0, 12],   // near-black
      [268, 65, 48],  // purple
    ],
    ocean: [
      [215, 55, 18],  // deep navy
      [188, 78, 45],  // cyan
      [215, 55, 18],  // deep navy
      [245, 70, 55],  // indigo
      [215, 55, 18],  // deep navy
      [163, 65, 40],  // teal
    ],
    sunset: [
      [240, 25, 12],  // near-black
      [22,  88, 52],  // orange
      [240, 25, 12],  // near-black
      [338, 78, 50],  // rose
      [240, 25, 12],  // near-black
      [46,  90, 52],  // amber
    ],
    forest: [
      [120, 20, 12],  // dark green-black
      [88,  60, 38],  // lime green
      [120, 20, 12],  // dark green-black
      [162, 58, 34],  // emerald
      [120, 20, 12],  // dark green-black
      [47,  65, 42],  // olive
    ],
  };

  function lerp(a, b, t) { return a + (b - a) * t; }

  function lerpHsl(from, to, t) {
    return [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)];
  }

  function toCSS([h, s, l]) {
    return `hsl(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%)`;
  }

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'CODE', 'PRE', 'KBD', 'SAMP', 'BUTTON']);

  const FB_ATTR = 'data-adhd-fb-original'; // set by focus-bold — skip its internals

  // ── DOM wrapping ──────────────────────────────────────────────────────────

  function wrapWords(el) {
    if (SKIP_TAGS.has(el.tagName)) return;
    if (el.hasAttribute(ATTR)) return;
    if (el.hasAttribute(FB_ATTR)) return; // already wrapped by focus-bold, leave it alone

    const children = Array.from(el.childNodes);
    for (const node of children) {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent;
        if (!text.trim()) continue;
        const parts = text.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(part));
          } else {
            const span = document.createElement('span');
            span.setAttribute(ATTR, '1');
            span.textContent = part;
            frag.appendChild(span);
          }
        }
        node.parentNode.replaceChild(frag, node);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        wrapWords(node);
      }
    }
  }

  // ── Colorizing ────────────────────────────────────────────────────────────

  // Block-level tags that define independent text flows.
  // Words in different block containers are never on the same visual line.
  const BLOCK_TAGS = new Set([
    'P','DIV','ARTICLE','SECTION','MAIN','ASIDE','HEADER','FOOTER','NAV',
    'H1','H2','H3','H4','H5','H6','LI','TD','TH','BLOCKQUOTE','FIGURE',
    'FIGCAPTION','DT','DD','ADDRESS','FORM',
  ]);

  // Walk up from a span to find its nearest block-level ancestor.
  // This is the container that owns this word's text flow.
  function blockAncestor(el) {
    let node = el.parentElement;
    while (node && node !== document.body) {
      if (BLOCK_TAGS.has(node.tagName)) return node;
      node = node.parentElement;
    }
    return document.body;
  }

  // Groups spans into visual lines respecting DOM structure:
  // Pass 1 — assign each span its block ancestor; sort by DOM order of blocks,
  //           then by Y within the same block, then by X.
  // Pass 2 — merge consecutive spans within the same block that share the same
  //           visual line (Y within adaptive tolerance).
  //
  // Grouping by block ancestor first means words in different columns, sidebars,
  // table cells, or list items are never merged into the same line, regardless
  // of their Y position on screen.
  function groupByLine(spans) {
    // Measure all at once to minimize layout thrashing
    const measured = spans.map((span) => {
      const rect  = span.getBoundingClientRect();
      const block = blockAncestor(span);
      return { span, top: rect.top + window.scrollY, left: rect.left, h: rect.height, block };
    });

    // Sort: block DOM order first, then Y, then X within same block.
    // compareDocumentPosition is native and fast enough for typical page sizes.
    measured.sort((a, b) => {
      if (a.block !== b.block) {
        const rel = a.block.compareDocumentPosition(b.block);
        return rel & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
      }
      return a.top - b.top || a.left - b.left;
    });

    // Group into lines: same block + Y within tolerance
    const lines = [];
    for (const item of measured) {
      const last = lines[lines.length - 1];
      const tol  = Math.max(4, item.h * 0.4);
      if (last && last.block === item.block && item.top - last.refTop <= tol) {
        last.words.push(item);
      } else {
        lines.push({ refTop: item.top, block: item.block, words: [item] });
      }
    }

    // Sort words within each line left-to-right
    lines.forEach((l) => l.words.sort((a, b) => a.left - b.left));

    return lines;
  }

  // Minimum number of visual lines a block must have to receive color-flow.
  // Blocks with fewer lines (headings, captions, nav labels, etc.) are skipped.
  const MIN_LINES = 3;

  function colorize(stops) {
    const spans = Array.from(document.querySelectorAll(`[${ATTR}]`));
    if (!spans.length) return;

    const allLines = groupByLine(spans);

    // Count how many visual lines each block contributes
    const blockLineCount = new Map();
    for (const { block } of allLines) {
      blockLineCount.set(block, (blockLineCount.get(block) || 0) + 1);
    }

    // Only colorize blocks that have enough lines; skip the rest
    let lineIdx = 0;
    for (const { block, words } of allLines) {
      if ((blockLineCount.get(block) || 0) < MIN_LINES) continue;

      const fromStop = stops[lineIdx % stops.length];
      const toStop   = stops[(lineIdx + 1) % stops.length];
      lineIdx++;

      words.forEach(({ span }, wordIdx) => {
        const t = words.length === 1 ? 0 : wordIdx / (words.length - 1);
        span.style.color = toCSS(lerpHsl(fromStop, toStop, t));
      });
    }
  }

  // ── Cleanup ───────────────────────────────────────────────────────────────

  function restore() {
    document.querySelectorAll(`[${ATTR}]`).forEach((span) => {
      span.replaceWith(document.createTextNode(span.textContent));
    });
    document.body.normalize();
  }

  // ── Google Docs support ───────────────────────────────────────────────────
  //
  // Google Docs renders text in complex internal spans (.kix-wordhtmlgenerator-word-node)
  // that must not be wrapped or mutated (breaks the editor).
  // Instead: select each rendered line (.kix-lineview), treat its word-nodes as
  // the word list for that line, and color them directly without DOM wrapping.

  function isGoogleDocs() {
    return location.hostname === 'docs.google.com' &&
           document.querySelector('.kix-page') !== null;
  }

  function colorizeGoogleDocs(stops) {
    // Remove previous inline colors
    document.querySelectorAll('.kix-wordhtmlgenerator-word-node[data-adhd-cf-docs]').forEach((el) => {
      el.style.color = '';
      el.removeAttribute('data-adhd-cf-docs');
    });

    const lines = document.querySelectorAll('.kix-lineview');
    lines.forEach((line, lineIdx) => {
      const words = Array.from(line.querySelectorAll('.kix-wordhtmlgenerator-word-node'));
      if (!words.length) return;

      const fromStop = stops[lineIdx % stops.length];
      const toStop   = stops[(lineIdx + 1) % stops.length];

      words.forEach((word, wordIdx) => {
        const t = words.length === 1 ? 0 : wordIdx / (words.length - 1);
        word.style.color = toCSS(lerpHsl(fromStop, toStop, t));
        word.setAttribute('data-adhd-cf-docs', '1');
      });
    });
  }

  function restoreGoogleDocs() {
    document.querySelectorAll('[data-adhd-cf-docs]').forEach((el) => {
      el.style.color = '';
      el.removeAttribute('data-adhd-cf-docs');
    });
  }

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  function enable({ preset = 'classic' } = {}) {
    disable();
    const stops = PALETTES[preset] || PALETTES.classic;
    let debounce = null;

    if (isGoogleDocs()) {
      colorizeGoogleDocs(stops);

      // Re-colorize when Docs re-renders (user edits, scroll, layout changes)
      let processing = false;
      observer = new MutationObserver(() => {
        if (processing) return;
        processing = true;
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          colorizeGoogleDocs(stops);
          processing = false;
        }, 150);
      });
      observer.observe(document.body, { childList: true, subtree: true, characterData: true });
      return;
    }

    // Standard path for all other pages
    wrapWords(document.body);
    colorize(stops);

    // Re-colorize on resize only — scroll doesn't change line breaks.
    // (getBoundingClientRect().top + scrollY gives document-absolute position,
    //  which is scroll-invariant; only a viewport-width change causes reflow.)
    resizeHandler = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => colorize(stops), 120);
    };
    window.addEventListener('resize', resizeHandler, { passive: true });

    // Watch for new content (SPAs, lazy sections)
    let processing = false;
    observer = new MutationObserver(() => {
      if (processing) return;
      processing = true;
      observer.disconnect();
      wrapWords(document.body);
      colorize(stops);
      observer.observe(document.body, { childList: true, subtree: true });
      processing = false;
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function disable() {
    observer?.disconnect();
    observer = null;
    if (resizeHandler) {
      window.removeEventListener('resize', resizeHandler);
      resizeHandler = null;
    }
    if (isGoogleDocs()) {
      restoreGoogleDocs();
    } else {
      restore();
    }
  }

  window.ADHDFeatures = window.ADHDFeatures || {};
  window.ADHDFeatures.colorFlow = { enable, disable };
})();
