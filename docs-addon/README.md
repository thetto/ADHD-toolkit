# ADHD Toolkit — Google Workspace Add-on

Applies reading-aid formatting directly inside Google Docs: accessible fonts, text spacing, and focus bold — all via the Docs API, no copy-paste required.

---

## Features

| Feature | Description |
|---|---|
| **Font** | Replaces document font with Atkinson Hyperlegible, Lexend, or OpenDyslexic |
| **Text spacing** | Adjusts line spacing and paragraph spacing |
| **Focus bold** | Bolds the first letters of every word in the document |

---

## Installation

Google Workspace Add-ons are deployed via Apps Script. There is no standalone package to install — you copy the source files into a new Apps Script project.

### Step 1 — Create the Apps Script project

1. Open any Google Doc
2. Go to **Extensions → Apps Script**
3. This opens the Apps Script editor for that document

### Step 2 — Copy the source files

In the Apps Script editor:

| Apps Script file | Source file |
|---|---|
| `Code.gs` | `docs-addon/Code.js` |
| `Sidebar.html` | `docs-addon/Sidebar.html` |

To create `Sidebar.html`: click **+** next to Files → **HTML** → name it `Sidebar`.

### Step 3 — Update the manifest

1. In the Apps Script editor click **Project Settings** (gear icon) → enable **Show "appsscript.json" manifest file in editor**
2. Open `appsscript.json` and replace its contents with `docs-addon/appsscript.json`

### Step 4 — Deploy

1. Click **Deploy → New deployment**
2. Click the gear icon next to **Type** → select **Add-on**
3. Click **Deploy**
4. When prompted, grant the requested permissions

### Step 5 — Use it

Refresh the Google Doc. A new **ADHD Toolkit** menu appears in the menu bar.  
Click **ADHD Toolkit → Open toolkit** to open the sidebar.

---

## Development / testing without deploying

You can test without a full deployment:

1. In the Apps Script editor, select `onOpen` from the function dropdown
2. Click **Run** — this adds the menu to your current document immediately
3. Make changes and re-run to iterate

---

## Project structure

```
docs-addon/
├── appsscript.json   # Add-on manifest — scopes, triggers, metadata
├── Code.js           # Server-side functions (DocumentApp API)
└── Sidebar.html      # Client-side sidebar UI (google.script.run calls)
```

---

## Required OAuth scopes

| Scope | Reason |
|---|---|
| `https://www.googleapis.com/auth/documents` | Read and modify the active document |
| `https://www.googleapis.com/auth/script.container.ui` | Show the sidebar inside Docs |
