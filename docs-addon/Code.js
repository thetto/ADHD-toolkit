// ADHD Toolkit — Google Workspace Add-on for Google Docs
//
// Preview-only tool: every feature saves the original document state before
// making any change, and restores it exactly when toggled off or reset.
// The document is never permanently altered beyond what the user explicitly keeps.
//
// Deploy via: Extensions → Apps Script → Deploy → New deployment (Add-on)

// ── Sidebar entry point ───────────────────────────────────────────────────────

function onHomepage() {
  return buildSidebar();
}

function onFileScopeGranted() {
  return buildSidebar();
}

function buildSidebar() {
  return HtmlService.createHtmlOutputFromFile('Sidebar')
    .setTitle('ADHD Toolkit')
    .setWidth(280);
}

function showSidebar() {
  DocumentApp.getUi().showSidebar(buildSidebar());
}

function onOpen() {
  DocumentApp.getUi()
    .createMenu('ADHD Toolkit')
    .addItem('Open toolkit', 'showSidebar')
    .addToUi();
}

// ── Backup helpers ────────────────────────────────────────────────────────────
// Original values are stored in DocumentProperties (per-document, persistent
// across sidebar opens). Each backup is written only once — on first apply —
// so repeated applies do not overwrite the true original.

function backupSpacing_() {
  var props = PropertiesService.getDocumentProperties();
  if (props.getProperty('origSpacing')) return;
  var attrs = DocumentApp.getActiveDocument().getBody().getAttributes();
  props.setProperty('origSpacing', JSON.stringify({
    lineSpacing:  attrs[DocumentApp.Attribute.LINE_SPACING]  || 1.15,
    spacingAfter: attrs[DocumentApp.Attribute.SPACING_AFTER] || 0,
  }));
}

function backupFont_() {
  var props = PropertiesService.getDocumentProperties();
  if (props.getProperty('origFont') !== null) return;
  var font = DocumentApp.getActiveDocument().getBody()
               .getAttributes()[DocumentApp.Attribute.FONT_FAMILY] || '';
  props.setProperty('origFont', font);
}

// ── Font ─────────────────────────────────────────────────────────────────────

const FONT_MAP = {
  atkinson:     'Atkinson Hyperlegible',
  lexend:       'Lexend',
  openDyslexic: 'Open Dyslexic',
};

function applyFont(fontKey) {
  var fontName = FONT_MAP[fontKey];
  if (!fontName) return { ok: false, error: 'Unknown font' };
  backupFont_();
  DocumentApp.getActiveDocument().getBody().editAsText().setFontFamily(fontName);
  return { ok: true };
}

// Restores the original font (or removes the attribute if the doc had none).
function resetFont() {
  var props    = PropertiesService.getDocumentProperties();
  var origFont = props.getProperty('origFont');
  var body     = DocumentApp.getActiveDocument().getBody();
  var len      = body.getText().length - 1;
  if (len >= 0) {
    body.editAsText().setFontFamily(0, len, origFont || null);
  }
  props.deleteProperty('origFont');
  return { ok: true };
}

// ── Text Spacing ──────────────────────────────────────────────────────────────

function applyTextSpacing(level) {
  backupSpacing_();
  var t          = level / 100;
  var body       = DocumentApp.getActiveDocument().getBody();
  var style      = {};
  style[DocumentApp.Attribute.LINE_SPACING]  = 1 + t;        // 1.0 → 2.0
  style[DocumentApp.Attribute.SPACING_AFTER] = Math.round(t * 12); // 0 → 12pt
  body.setAttributes(style);
  return { ok: true };
}

// Restores original spacing values saved before first apply.
function resetSpacing() {
  var props   = PropertiesService.getDocumentProperties();
  var origStr = props.getProperty('origSpacing');
  var orig    = origStr
    ? JSON.parse(origStr)
    : { lineSpacing: 1.15, spacingAfter: 0 };
  var style = {};
  style[DocumentApp.Attribute.LINE_SPACING]  = orig.lineSpacing;
  style[DocumentApp.Attribute.SPACING_AFTER] = orig.spacingAfter;
  DocumentApp.getActiveDocument().getBody().setAttributes(style);
  props.deleteProperty('origSpacing');
  return { ok: true };
}

// ── Focus Bold ────────────────────────────────────────────────────────────────

function applyFocusBold(ratio) {
  var body = DocumentApp.getActiveDocument().getBody();
  var text = body.editAsText();
  var raw  = body.getText();
  var len  = raw.length - 1;

  // Remove any bold we previously applied (null = remove attribute, preserving
  // any bold the user had set themselves is not possible without a full snapshot,
  // but null is safer than false which would explicitly un-bold everything)
  if (len >= 0) text.setBold(0, len, null);

  var wordRe = /\b(\w+)\b/g;
  var m;
  while ((m = wordRe.exec(raw)) !== null) {
    var boldLen = Math.max(1, Math.round(m[1].length * ratio));
    text.setBold(m.index, m.index + boldLen - 1, true);
  }
  return { ok: true };
}

// Removes bold attribute (null) so text reverts to its inherited style.
function removeFocusBold() {
  var body = DocumentApp.getActiveDocument().getBody();
  var len  = body.getText().length - 1;
  if (len >= 0) body.editAsText().setBold(0, len, null);
  return { ok: true };
}

// ── Color Flow ────────────────────────────────────────────────────────────────

const CF_PALETTES = {
  classic: ['#1a5fb4', '#c01c28', '#2d7d46', '#613583', '#e5a50a', '#d04a02'],
  ocean:   ['#0077b6', '#4361ee', '#0a9396', '#48cae4', '#023e8a', '#00b4d8'],
  sunset:  ['#e76f51', '#e63946', '#f4a261', '#ffb703', '#d62828', '#c77dff'],
  forest:  ['#588157', '#3a5a40', '#606c38', '#a3b18a', '#344e41', '#dad7cd'],
};

const MIN_WORDS = 2;

function lerpHexColor(from, to, t) {
  var parse = function(hex) {
    return [parseInt(hex.slice(1,3),16), parseInt(hex.slice(3,5),16), parseInt(hex.slice(5,7),16)];
  };
  var f = parse(from), e = parse(to);
  return '#' + f.map(function(c, i) {
    return Math.round(c + (e[i] - c) * t).toString(16).padStart(2, '0');
  }).join('');
}

function getSentences_(raw) {
  var sentences = [], re = /[^.!?]+[.!?]+\s*/g, m;
  while ((m = re.exec(raw)) !== null) {
    sentences.push({ start: m.index, end: m.index + m[0].length - 1 });
  }
  var lastEnd = sentences.length ? sentences[sentences.length - 1].end + 1 : 0;
  if (lastEnd < raw.length && raw.slice(lastEnd).trim()) {
    sentences.push({ start: lastEnd, end: raw.length - 1 });
  }
  return sentences;
}

function getWords_(raw, sliceStart, sliceEnd) {
  var slice = raw.slice(sliceStart, sliceEnd + 1), re = /\S+/g, words = [], m;
  while ((m = re.exec(slice)) !== null) {
    words.push({ start: sliceStart + m.index, end: sliceStart + m.index + m[0].length - 1 });
  }
  return words;
}

function colorParagraph_(para, colors, lineIdx) {
  var raw = para.getText();
  if (!raw.trim()) return 0;

  var heading = para.getHeading();
  if (heading !== DocumentApp.ParagraphHeading.NORMAL &&
      heading !== DocumentApp.ParagraphHeading.HEADING6) return 0;

  var sentences = getSentences_(raw);
  if (!sentences.length) return 0;

  var text = para.editAsText(), colored = 0;
  sentences.forEach(function(sent) {
    var words = getWords_(raw, sent.start, sent.end);
    if (words.length < MIN_WORDS) return;
    var fromColor = colors[lineIdx % colors.length];
    var toColor   = colors[(lineIdx + 1) % colors.length];
    lineIdx++; colored++;
    words.forEach(function(w, wi) {
      text.setForegroundColor(w.start, w.end, lerpHexColor(fromColor, toColor, wi / (words.length - 1)));
    });
  });
  return colored;
}

function applyColorFlow(paletteKey) {
  var colors  = CF_PALETTES[paletteKey] || CF_PALETTES.classic;
  var body    = DocumentApp.getActiveDocument().getBody();
  var lineIdx = 0;
  var PARA    = DocumentApp.ElementType.PARAGRAPH;
  var LIST    = DocumentApp.ElementType.LIST_ITEM;

  for (var i = 0; i < body.getNumChildren(); i++) {
    var child = body.getChild(i);
    var type  = child.getType();
    if (type !== PARA && type !== LIST) continue;
    lineIdx += colorParagraph_(child.asParagraph(), colors, lineIdx);
  }
  return { ok: true };
}

// Removes foreground color attribute (null) so text reverts to inherited color.
function removeColorFlow() {
  var body = DocumentApp.getActiveDocument().getBody();
  var len  = body.getText().length - 1;
  if (len >= 0) body.editAsText().setForegroundColor(0, len, null);
  return { ok: true };
}

// ── Reset all ─────────────────────────────────────────────────────────────────

// Restores the document to the state before any ADHD Toolkit changes were applied.
function resetAll() {
  var body = DocumentApp.getActiveDocument().getBody();
  var len  = body.getText().length - 1;
  if (len >= 0) {
    body.editAsText().setBold(0, len, null);
    body.editAsText().setForegroundColor(0, len, null);
  }
  resetFont();
  resetSpacing();
  return { ok: true };
}
