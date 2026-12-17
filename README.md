# Email Template Editor

A visual, code-aware email template editor built with **Vite**, **React**, and **TypeScript** (`strict: true`). The repository contains **zero `.js`/`.jsx` files in `src/`**.

---

## Setup & Run Instructions

### Prerequisites
- Node.js and npm

### Commands
```bash
# Install dependencies
npm install

# Start the Vite development server
npm run dev

# Run TypeScript type-checking
npm run typecheck

# Build for production
npm run build
```

> Verified commands: `npm run typecheck` runs `tsc -b --pretty false` and `npm run build` runs `tsc -b && vite build`.

---

## Architecture & Key Decisions

### Stack & Modules
- **UI & Drag-and-Drop:** React + `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`
- **Sanitization:** `dompurify` (with bundled TypeScript types)
- **Workspace (`src/App.tsx`, `src/index.css`)**
  1. The toolbar keeps template search, Undo/Redo, New Template, and Export JSON visible. Open **More** to view and copy the current template JSON, import JSON, export all templates, or reset samples.
  2. Open **Add block** and drag a block into position, or click to append it. Use a block's drag handle to reorder it.
  3. Select a block to edit, move, duplicate, or delete it in the content list. Heading, paragraph, and column blocks offer text formatting. Buttons offer label, destination, and appearance controls. Open **Template settings** to edit the name, description, status, category, or tags.
  4. The sandboxed live preview supports Desktop and Mobile widths. **Preview variables** substitutes sample values for `{{firstName}}`, `{{lastName}}`, `{{company}}`, and `{{email}}` in the preview. The visual content, code, and JSON retain the tokens. Open **HTML / CSS** to edit code alongside the preview. On narrow screens, switch between **Edit** and **Preview**.

### State Management (`src/hooks/useTemplateEditor.ts`)
- Centralizes `templates`, `activeTemplateId`, `activeBlocks`, `selectedBlockId`, `activeCodeTab`, buffered `htmlDraft` / `cssDraft`, `syncStatus` / `syncMessage`, `viewport`, `searchQuery`, `failedImageUrls`, `storageNotice`, and per-template undo/redo history (up to 50 snapshots with 800ms typing coalescing).
- Auto-syncs state to browser `localStorage` under:
  - `email_editor_v1:templates`
  - `email_editor_v1:activeState`
  - `email_editor_v1:uiPrefs`

### Key Design Decisions
- **Keying templates by `_id`:** Seed data contains duplicate template names (`"Holiday Greetings"` x3, `"Advanced Marketing Email"` x2). `TemplateSelector` keys by `_id` and disambiguates duplicate names using `status`, `version`, and `#shortId`.
- **Metadata-preserving JSON Import/Export (`src/utils/jsonExport.ts`, `src/utils/templateValidator.ts`):**
  - **Export JSON** exports the active template as a single JSON object, stripping internal editor block `id`s, updating `updatedAt` and block order, and preserving all template metadata and unknown extra fields (`[extra: string]: unknown`).
  - **Export All** exports the full template array.
  - **Import JSON** (`src/components/ImportJsonModal.tsx`) accepts a single template object or an array and resolves `_id` collisions with `'new-id'`, `'overwrite'`, or `'skip'`.
- **Non-mutating preview fallbacks (`src/utils/htmlCodec.ts`):**
  - Legacy sample image URLs are migrated to assets in `public/sample-assets` for new, saved, and imported templates. Custom image URLs are retained. Other failed image blocks show a placeholder with a retry control, and the preview uses the same failure state.
  - Minimal `a.button` fallback CSS (`FALLBACK_PREVIEW_CSS`) is prepended inside the preview `iframe` only, never mutating `template.styles`.

---

## Visual Block-to-JSON Mapping

### Core Types (`src/types/template.ts`)
- `BlockType`: `'header' | 'paragraph' | 'image' | 'button' | 'divider' | 'column' | 'rawHtml'`
- `SerializedBlock`: `{ text: string; type: BlockType; alt?: string; textAppearance?: TextAppearance; buttonAppearance?: ButtonAppearance }`. The optional `textAppearance` field stores alignment, font size in pixels, and hex color for heading, paragraph, and column blocks. For buttons, `text` retains the `Label|URL` format and the optional `buttonAppearance` field stores text color, fill, font size, padding, and corner radius. Blocks using template defaults omit appearance settings.
- `EditorBlock`: `SerializedBlock & { id: string }` (runtime `id` is added for canvas/DnD tracking and stripped on export)
- `EmailTemplate`:
  ```ts
  {
    _id, orgId?, name, description, status,
    version?: { $numberLong: string },
    folderId?, assetId?,
    blocks: SerializedBlock[],
    styles: string,
    metadata: Record<string, unknown>,
    createdBy?,
    createdAt?: { $date: string },
    updatedAt?: { $date: string },
    _class?,
    [extra: string]: unknown
  }
  ```

### Block Mapping Rules
| `BlockType` | JSON Representation | Rendered HTML (`blocksToHtml` / `htmlToBlocks`) |
| :--- | :--- | :--- |
| `header` | `{ type: "header", text }` | `<h1>...</h1>` |
| `paragraph` | `{ type: "paragraph", text }` | `<p>...</p>` |
| `image` | `{ type: "image", text: "<url>", alt?: "..." }` (`alt` omitted on export if empty) | `<img src="..." alt="...">` |
| `button` | `{ type: "button", text: "Label\|URL" }` | `<a class="button" href="URL">Label</a>` |
| `divider` | `{ type: "divider", text }` | `<div class="divider">...</div>` or `<hr>` |
| `column` | `{ type: "column", text }` | Consecutive `column` blocks grouped into `<table class="columns" role="presentation"><tr><td class="column">...</td></tr></table>` (also matches `div.columns` on parse) |
| `rawHtml` | `{ type: "rawHtml", text: "<html...>" }` | Fallback for complex or unrecognized top-level HTML markup |

---

## Bidirectional Visual / Code / Preview Sync

Canonical template state is `blocks[]` + `styles` + template metadata inside `useTemplateEditor`.

1. **Visual → Code & Preview:**
   - Content edits (`addBlock`, `updateBlock`, `duplicateBlock`, `deleteBlock`, `moveBlock`) update `activeBlocks`, regenerate `htmlDraft` via `blocksToHtml`, and rebuild the preview `srcDoc`.
2. **Code → Visual & Preview (`src/utils/htmlCodec.ts`):**
   - Typing in the HTML tab updates the buffered `htmlDraft` (`setHtmlDraft`) without immediately overwriting `blocks[]`.
   - `checkHtmlBalance` checks whether tags are balanced and reports `syncStatus` (`'synced' | 'pending' | 'error'`) and `syncMessage`.
   - When tags are balanced, `htmlToBlocks` uses `DOMParser` to map clean top-level tags (`h1`, `p`, `img`, `a.button`, `div.divider`/`hr`, `table.columns`/`div.columns`) back to `EditorBlock[]` and falls back to `rawHtml` for complex or unrecognized markup.
   - Text and button appearance round-trip between their JSON fields and inline CSS. Blocks with inline styles outside those controls remain editable as Raw HTML.
   - Unbalanced edits stay buffered so visual blocks are not corrupted mid-edit; users can also revert via `discardHtmlDraft`.
   - Edits in the CSS tab update `cssDraft` / `template.styles`.
3. **Preview Rendering:**
   - `PreviewPane` builds `srcDoc` from the active buffered drafts (`htmlDraft`, `cssDraft`) via `buildPreviewSrcDoc`, giving immediate live feedback across Desktop and Mobile viewports.

---

## How New Templates Are Initialized

1. **Initial Seed (`src/utils/storage.ts`):**
   - On startup, `loadTemplatesWithMeta` reads `email_editor_v1:templates` from `localStorage`.
   - If empty or uninitialized, `getSeedTemplates` loads the 10 seed templates from `src/data/user_templates.json`, validates and normalizes them through `templateValidator.ts` (with malformed JSON recovery), saves them to `localStorage`, and restores or selects the active template (`email_editor_v1:activeState`).
   - Bundled templates receive responsive spacing rules in their editable CSS. The Monthly Newsletter refresh also restores the intended order when all its sample blocks are still present and its CSS matches the original or the previous responsive layout. Block styling overrides and custom CSS are preserved.
   - **More → Restore this sample** restores the current sample's blocks and CSS while keeping its template details. Use Undo to recover the prior blocks and styles.
   - **Reset Samples** (`resetTemplatesToSeed`) restores the bundled templates with the responsive spacing.
2. **Create New Template (`src/components/CreateTemplateModal.tsx`):**
   - Triggered from `TopBar`, collects `CreateTemplateInput`, generates a new template entry via `createTemplate`, selects it as active, and persists it to `localStorage`. Choose **Blank template** under **Starting content** to start with zero blocks, or keep the default starter blocks.
3. **Import JSON (`src/components/ImportJsonModal.tsx`):**
   - Validates single-template or array JSON input (`parseAndValidateTemplates`), analyzes `_id` collisions (`analyzeImportCollisions`), and initializes imported templates according to the chosen collision strategy (`'new-id' | 'overwrite' | 'skip'`).

---

## HTML/CSS Sanitization & Sandboxing

- **HTML Sanitization (`sanitizeEmailHtml`):** Runs `DOMPurify` over template HTML before rendering in the preview document.
- **CSS Sanitization (`sanitizeEmailCss`):** Sanitizes template CSS before embedding `<style>` rules in the preview `srcDoc`.
- **Iframe Sandboxing (`PreviewPane`):** Renders the final `srcDoc` inside `<iframe sandbox="" srcDoc={...} />` with an empty `sandbox=""` attribute, blocking script execution, same-origin access, form submission, and top-level navigation.
- **Preview-Only Transformations:** `FALLBACK_PREVIEW_CSS` (`a.button` defaults) and `substituteFailedImageUrls` (`BROKEN_IMAGE_PLACEHOLDER_URI`) are applied during `buildPreviewSrcDoc` without altering persisted template data.

---

## Limitations & Trade-Offs

- **Local-only persistence:** Templates and UI preferences live solely in browser `localStorage` (`email_editor_v1:*`); there is no backend database or multi-device sync, so exporting JSON is required to back up or share templates.
- **Partial HTML round-tripping:** `htmlToBlocks` maps recognized top-level elements (`h1`, `p`, `img`, `a.button`, `div.divider`/`hr`, `table.columns`/`div.columns`) to structured blocks. Arbitrary nested layouts or custom markup collapse into `rawHtml` blocks, which cannot be edited field-by-field in the visual inspector.
- **String-encoded block fields:** `button` stores `"Label|URL"` in `block.text`, and `column` blocks are grouped into a single `table.columns` only when consecutive.
- **Strict sandbox & sanitization:** `<iframe sandbox="" />` and `DOMPurify` / CSS sanitization intentionally strip scripts and unsafe HTML/CSS constructs, which prioritizes security over rendering interactive or non-standard markup.
- **Assets and preview CSS:** Bundled replacement images are served by the editor. If you reuse exported JSON elsewhere, provide the assets at the referenced paths. Preview renders styles inside `<style>` rather than inlining CSS for legacy email clients.

## Demo

[Assignment demo video](https://drive.google.com/file/d/16b6Ablj5vSbKuFAUUVM5K_a2d3PfiD9c/view?usp=drive_link)
