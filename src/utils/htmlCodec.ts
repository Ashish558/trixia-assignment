import DOMPurify from 'dompurify';
import type { SerializedBlock } from '../types/template';
import { buttonInlineStyle, readButtonAppearance } from './buttonAppearance';
import { replaceSampleHtmlImages } from './sampleImages';
import { readTextAppearance, textAppearanceStyle } from './textAppearance';

export interface ParsedButtonText {
  label: string;
  url: string;
}

export type HtmlSyncStatus = 'synced' | 'pending' | 'error';

export interface HtmlBalanceResult {
  status: 'balanced' | 'pending' | 'error';
  reason?: string;
}

export interface BuildPreviewSrcDocOptions {
  blocks?: readonly SerializedBlock[];
  html?: string;
  styles?: string;
  failedImageUrls?: ReadonlySet<string> | readonly string[];
  title?: string;
  resolveVariables?: boolean;
}

const PREVIEW_VARIABLES: Readonly<Record<string, string>> = {
  firstName: 'Alex',
  lastName: 'Taylor',
  company: 'Example Company',
  email: 'alex@example.com',
};

const BROKEN_IMAGE_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="180" viewBox="0 0 480 180">',
  '<rect width="480" height="180" rx="8" fill="#f3f4f6" stroke="#d1d5db" stroke-width="2" stroke-dasharray="6 4"/>',
  '<g transform="translate(216, 48)" fill="none" stroke="#9ca3af" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">',
  '<rect x="2" y="4" width="44" height="36" rx="4"/>',
  '<circle cx="15" cy="16" r="4"/>',
  '<path d="M6 34l11-11 8 8 6-6 11 9"/>',
  '</g>',
  '<text x="240" y="118" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="600" fill="#6b7280">Image unavailable</text>',
  '<text x="240" y="138" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#9ca3af">Preview placeholder substituted</text>',
  '</svg>',
].join('');

export const BROKEN_IMAGE_PLACEHOLDER_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(BROKEN_IMAGE_SVG)}`;

/**
 * Minimal fallback CSS prepended inside the preview iframe only.
 * Never written back to template.styles; template rules override via cascade.
 */
export const FALLBACK_PREVIEW_CSS = `
*, *::before, *::after {
  box-sizing: border-box;
}
body {
  margin: 0;
  padding: 16px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  line-height: 1.5;
  color: #1f2937;
  background-color: #ffffff;
}
img {
  max-width: 100%;
  height: auto;
  display: block;
}
a.button {
  display: inline-block;
  padding: 10px 20px;
  background-color: #2563eb;
  color: #ffffff;
  text-decoration: none;
  border-radius: 6px;
  font-weight: 600;
}
table.columns {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
td.column {
  vertical-align: top;
  padding: 8px;
}
.divider {
  border: 0;
  border-top: 1px solid #e5e7eb;
  margin: 16px 0;
}
`.trim();

const FORBIDDEN_HTML_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'meta',
  'link',
  'base',
];

const FORBIDDEN_HTML_ATTRS = ['srcdoc', 'formaction'];

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeHtmlAttr(value: string): string {
  return escapeHtml(value);
}

export function parseButtonText(text: string): ParsedButtonText {
  const separatorIndex = text.indexOf('|');
  if (separatorIndex === -1) {
    return {
      label: text.trim() || 'Button',
      url: '#',
    };
  }
  const label = text.slice(0, separatorIndex).trim() || 'Button';
  const url = text.slice(separatorIndex + 1).trim() || '#';
  return { label, url };
}

export function formatButtonText(label: string, url: string): string {
  return `${label.trim()}|${url.trim()}`;
}

function renderSingleBlock(block: SerializedBlock): string {
  const textStyle = textAppearanceStyle(block.textAppearance);
  const style = textStyle ? ` style="${escapeHtmlAttr(textStyle)}"` : '';
  switch (block.type) {
    case 'header':
      return `<h1${style}>${escapeHtml(block.text)}</h1>`;
    case 'paragraph':
      return `<p${style}>${escapeHtml(block.text)}</p>`;
    case 'image':
      return `<img src="${escapeHtmlAttr(block.text.trim())}" alt="${escapeHtmlAttr(block.alt ?? '')}" />`;
    case 'button': {
      const { label, url } = parseButtonText(block.text);
      const buttonCss = buttonInlineStyle(block.buttonAppearance);
      const buttonAttr = buttonCss ? ` style="${escapeHtmlAttr(buttonCss)}"` : '';
      return `<a class="button" href="${escapeHtmlAttr(url)}"${buttonAttr}>${escapeHtml(label)}</a>`;
    }
    case 'divider':
      return '<div class="divider"></div>';
    case 'column':
      return `<td class="column"${style}>${escapeHtml(block.text)}</td>`;
    case 'rawHtml':
      return block.text;
  }
}

export function blocksToHtml(blocks: readonly SerializedBlock[]): string {
  const chunks: string[] = [];
  let i = 0;

  while (i < blocks.length) {
    const current = blocks[i];

    if (current.type === 'column') {
      const cells: string[] = [];
      while (i < blocks.length && blocks[i].type === 'column') {
        cells.push(`    ${renderSingleBlock(blocks[i])}`);
        i += 1;
      }
      chunks.push(
        `<table class="columns" role="presentation">\n  <tr>\n${cells.join('\n')}\n  </tr>\n</table>`,
      );
      continue;
    }

    chunks.push(renderSingleBlock(current));
    i += 1;
  }

  return chunks.join('\n');
}

const VOID_HTML_TAGS: ReadonlySet<string> = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

const RAW_TEXT_HTML_TAGS: ReadonlySet<string> = new Set([
  'script',
  'style',
  'textarea',
  'title',
]);

const IMG_ALLOWED_ATTRS: ReadonlySet<string> = new Set(['src', 'alt']);
const BUTTON_ALLOWED_ATTRS: ReadonlySet<string> = new Set(['class', 'href', 'style']);
const CLASS_ONLY_ATTRS: ReadonlySet<string> = new Set(['class']);
const TEXT_ATTRS: ReadonlySet<string> = new Set(['style']);
const COLUMN_ATTRS: ReadonlySet<string> = new Set(['class', 'style']);
const COLUMNS_CONTAINER_ATTRS: ReadonlySet<string> = new Set(['class', 'role']);

function hasOnlyAllowedAttrs(
  el: Element,
  allowed: ReadonlySet<string>,
): boolean {
  for (const attr of el.attributes) {
    if (!allowed.has(attr.name.toLowerCase())) {
      return false;
    }
  }
  return true;
}

function mapTextBlock(el: Element, type: 'header' | 'paragraph' | 'column'): SerializedBlock | null {
  const allowed = type === 'column' ? COLUMN_ATTRS : TEXT_ATTRS;
  if (el.children.length || !hasOnlyAllowedAttrs(el, allowed)) {
    return null;
  }
  const appearance = readTextAppearance(el.getAttribute('style'));
  if (!appearance) {
    return null;
  }
  const block: SerializedBlock = { type, text: el.textContent ?? '' };
  if (Object.keys(appearance).length) {
    block.textAppearance = appearance;
  }
  return block;
}

function mapColumnsContainer(el: Element): SerializedBlock[] | null {
  if (!hasOnlyAllowedAttrs(el, COLUMNS_CONTAINER_ATTRS)) {
    return null;
  }

  const tag = el.tagName.toLowerCase();
  const blocks: SerializedBlock[] = [];

  if (tag === 'div') {
    for (const child of el.children) {
      if (
        child.tagName.toLowerCase() !== 'div' ||
        !child.classList.contains('column') ||
        child.classList.length !== 1
      ) {
        return null;
      }
      const block = mapTextBlock(child, 'column');
      if (!block) {
        return null;
      }
      blocks.push(block);
    }
    return blocks.length > 0 ? blocks : null;
  }

  if (tag === 'table') {
    const rows: Element[] = [];
    for (const child of el.children) {
      const childTag = child.tagName.toLowerCase();
      if (childTag === 'tr') {
        rows.push(child);
      } else if (childTag === 'tbody' && child.attributes.length === 0) {
        for (const tbodyChild of child.children) {
          if (tbodyChild.tagName.toLowerCase() !== 'tr') {
            return null;
          }
          rows.push(tbodyChild);
        }
      } else {
        return null;
      }
    }

    const [row] = rows;
    if (rows.length !== 1 || row.attributes.length > 0) {
      return null;
    }

    for (const cell of row.children) {
      if (
        cell.tagName.toLowerCase() !== 'td' ||
        !cell.classList.contains('column') ||
        cell.classList.length !== 1
      ) {
        return null;
      }
      const block = mapTextBlock(cell, 'column');
      if (!block) {
        return null;
      }
      blocks.push(block);
    }

    return blocks.length > 0 ? blocks : null;
  }

  return null;
}

export function checkHtmlBalance(html: string): HtmlBalanceResult {
  const stack: string[] = [];
  const len = html.length;
  let i = 0;

  while (i < len) {
    if (html[i] !== '<') {
      i += 1;
      continue;
    }

    if (i + 1 >= len) {
      return { status: 'pending', reason: 'Incomplete tag "<" at end of HTML.' };
    }

    // HTML comment
    if (html.startsWith('<!--', i)) {
      const closeIdx = html.indexOf('-->', i + 4);
      if (closeIdx === -1) {
        return { status: 'pending', reason: 'Unclosed HTML comment.' };
      }
      i = closeIdx + 3;
      continue;
    }

    const nextChar = html[i + 1];

    // Declaration or processing instruction (<!DOCTYPE ...>, <?...?>)
    if (nextChar === '!' || nextChar === '?') {
      let quote: '"' | "'" | null = null;
      let j = i + 2;
      while (j < len) {
        const ch = html[j];
        if (quote) {
          if (ch === quote) {
            quote = null;
          }
        } else if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (ch === '>') {
          break;
        }
        j += 1;
      }
      if (j >= len) {
        return { status: 'pending', reason: 'Unclosed HTML declaration.' };
      }
      i = j + 1;
      continue;
    }

    // Closing tag </tag>
    if (nextChar === '/') {
      const nameMatch = /^[a-zA-Z][a-zA-Z0-9:-]*/.exec(html.slice(i + 2));
      if (!nameMatch) {
        const closeIdx = html.indexOf('>', i + 2);
        if (closeIdx === -1) {
          return { status: 'pending', reason: 'Incomplete closing tag.' };
        }
        return { status: 'error', reason: 'Malformed closing tag.' };
      }
      const tagName = nameMatch[0];
      const lowerTag = tagName.toLowerCase();
      let j = i + 2 + tagName.length;
      while (j < len && html[j] !== '>') {
        if (html[j] === '<') {
          return { status: 'pending', reason: `Unclosed </${tagName}> tag.` };
        }
        j += 1;
      }
      if (j >= len) {
        return { status: 'pending', reason: `Incomplete </${tagName}> closing tag.` };
      }
      if (stack.length === 0) {
        return {
          status: 'error',
          reason: `Unexpected closing tag </${tagName}>.`,
        };
      }
      const expected = stack[stack.length - 1];
      if (expected !== lowerTag) {
        return {
          status: 'error',
          reason: `Mismatched closing tag </${tagName}> (expected </${expected}>).`,
        };
      }
      stack.pop();
      i = j + 1;
      continue;
    }

    // Opening tag <tag ...>
    if (/[a-zA-Z]/.test(nextChar)) {
      const nameMatch = /^[a-zA-Z][a-zA-Z0-9:-]*/.exec(html.slice(i + 1));
      if (!nameMatch) {
        i += 1;
        continue;
      }
      const tagName = nameMatch[0];
      const lowerTag = tagName.toLowerCase();
      let j = i + 1 + tagName.length;
      let quote: '"' | "'" | null = null;

      while (j < len) {
        const ch = html[j];
        if (quote) {
          if (ch === quote) {
            quote = null;
          }
        } else if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (ch === '<') {
          return { status: 'pending', reason: `Unclosed <${tagName}> tag.` };
        } else if (ch === '>') {
          break;
        }
        j += 1;
      }

      if (quote !== null) {
        return {
          status: 'pending',
          reason: `Unclosed attribute quote inside <${tagName}>.`,
        };
      }
      if (j >= len) {
        return { status: 'pending', reason: `Unclosed <${tagName}> tag.` };
      }

      const isSelfClosing = html[j - 1] === '/';
      if (!isSelfClosing && !VOID_HTML_TAGS.has(lowerTag)) {
        if (RAW_TEXT_HTML_TAGS.has(lowerTag)) {
          const rest = html.slice(j + 1);
          const closePattern = new RegExp(`</${lowerTag}\\s*>`, 'i');
          const closeMatch = closePattern.exec(rest);
          if (!closeMatch) {
            return {
              status: 'pending',
              reason: `Waiting for closing </${tagName}> tag.`,
            };
          }
          i = j + 1 + closeMatch.index + closeMatch[0].length;
          continue;
        }
        stack.push(lowerTag);
      }

      i = j + 1;
      continue;
    }

    // Stray '<' followed by whitespace or comparison operator (e.g. "1 < 2")
    i += 1;
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return {
      status: 'pending',
      reason: `Waiting for closing </${unclosed}> tag.`,
    };
  }

  return { status: 'balanced' };
}

export function htmlToBlocks(html: string): SerializedBlock[] {
  if (!html.trim()) {
    return [];
  }
  if (typeof DOMParser === 'undefined') {
    return [{ type: 'rawHtml', text: html }];
  }

  const doc = new DOMParser().parseFromString(html, 'text/html');
  const blocks: SerializedBlock[] = [];

  for (const node of doc.body.childNodes) {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? '').trim();
      if (text.length > 0) {
        blocks.push({ type: 'paragraph', text });
      }
      continue;
    }

    if (node.nodeType === Node.COMMENT_NODE) {
      const commentText = node.textContent ?? '';
      if (commentText.trim().length > 0) {
        blocks.push({ type: 'rawHtml', text: `<!--${commentText}-->` });
      }
      continue;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
      continue;
    }

    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === 'h1' || tag === 'p') {
      blocks.push(
        mapTextBlock(el, tag === 'h1' ? 'header' : 'paragraph') ?? { type: 'rawHtml', text: el.outerHTML },
      );
      continue;
    }

    if (tag === 'img' && hasOnlyAllowedAttrs(el, IMG_ALLOWED_ATTRS)) {
      const src = el.getAttribute('src') ?? '';
      const alt = el.getAttribute('alt') ?? '';
      const imageBlock: SerializedBlock = { type: 'image', text: src };
      if (alt.trim().length > 0) {
        imageBlock.alt = alt;
      }
      blocks.push(imageBlock);
      continue;
    }

    if (
      tag === 'a' &&
      el.classList.contains('button') &&
      el.classList.length === 1 &&
      el.children.length === 0 &&
      hasOnlyAllowedAttrs(el, BUTTON_ALLOWED_ATTRS)
    ) {
      const label = (el.textContent ?? '').trim() || 'Button';
      const href = el.getAttribute('href') ?? '#';
      const appearance = readButtonAppearance(el.getAttribute('style'));
      if (!appearance) {
        blocks.push({ type: 'rawHtml', text: el.outerHTML });
        continue;
      }
      const block: SerializedBlock = { type: 'button', text: formatButtonText(label, href) };
      if (Object.keys(appearance).length) {
        block.buttonAppearance = appearance;
      }
      blocks.push(block);
      continue;
    }

    if (
      tag === 'hr' &&
      (el.attributes.length === 0 ||
        (el.classList.contains('divider') &&
          el.classList.length === 1 &&
          hasOnlyAllowedAttrs(el, CLASS_ONLY_ATTRS)))
    ) {
      blocks.push({ type: 'divider', text: '' });
      continue;
    }

    if (
      tag === 'div' &&
      el.classList.contains('divider') &&
      el.classList.length === 1 &&
      el.children.length === 0 &&
      (el.textContent ?? '').trim() === '' &&
      hasOnlyAllowedAttrs(el, CLASS_ONLY_ATTRS)
    ) {
      blocks.push({ type: 'divider', text: '' });
      continue;
    }

    if (
      (tag === 'table' || tag === 'div') &&
      el.classList.contains('columns') &&
      el.classList.length === 1
    ) {
      const mappedColumns = mapColumnsContainer(el);
      if (mappedColumns) {
        blocks.push(...mappedColumns);
        continue;
      }
    }

    blocks.push({ type: 'rawHtml', text: el.outerHTML });
  }

  return blocks;
}

export function sanitizeEmailHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    FORBID_TAGS: FORBIDDEN_HTML_TAGS,
    FORBID_ATTR: FORBIDDEN_HTML_ATTRS,
    ADD_ATTR: ['role', 'target'],
  });
}

export function sanitizeEmailCss(css: string): string {
  if (!css) {
    return '';
  }

  let sanitized = css;

  // Prevent breaking out of the <style> element or injecting HTML comments/tags.
  sanitized = sanitized.replace(/<!--|-->/g, '');
  sanitized = sanitized.replace(/<\/?style\b[^>]*>/gi, '');
  sanitized = sanitized.replace(/</g, '');

  // Strip external @import rules and legacy scriptable CSS features.
  sanitized = sanitized.replace(/@import\b[^;]*(?:;|$)/gi, '');
  sanitized = sanitized.replace(/(?:-moz-binding|behavior)\s*:[^;]*(?:;|$)/gi, '');
  sanitized = sanitized.replace(/\bexpression\s*\(/gi, '/* blocked */(');

  // Neutralize dangerous schemes inside url(...) and stray protocol tokens.
  sanitized = sanitized.replace(
    /url\s*\(\s*(['"]?)\s*(?:javascript|vbscript|livescript|data\s*:\s*(?:text\/html|image\/svg\+xml))[^)]*\)/gi,
    'url("about:invalid")',
  );
  sanitized = sanitized.replace(/\b(?:javascript|vbscript|livescript)\s*:/gi, '');

  return sanitized.trim();
}

export function substituteFailedImageUrls(
  html: string,
  failedImageUrls: ReadonlySet<string>,
): string {
  if (failedImageUrls.size === 0 || !html) {
    return html;
  }

  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const images = doc.querySelectorAll('img');
    for (const img of images) {
      const src = img.getAttribute('src');
      if (src !== null && (failedImageUrls.has(src) || failedImageUrls.has(src.trim()))) {
        img.setAttribute('src', BROKEN_IMAGE_PLACEHOLDER_URI);
        img.setAttribute('data-image-fallback', 'true');
      }
    }
    return doc.body.innerHTML;
  }

  return html.replace(
    /(<img\b[^>]*?\bsrc\s*=\s*)(["'])(.*?)\2/gi,
    (fullMatch, prefix: string, quote: string, src: string) => {
      if (failedImageUrls.has(src) || failedImageUrls.has(src.trim())) {
        return `${prefix}${quote}${BROKEN_IMAGE_PLACEHOLDER_URI}${quote}`;
      }
      return fullMatch;
    },
  );
}

export function buildPreviewSrcDoc(options: BuildPreviewSrcDocOptions): string {
  const rawHtml = options.html ?? blocksToHtml(options.blocks ?? []);
  const previewHtml = options.resolveVariables
    ? rawHtml.replace(/\{\{\s*([a-zA-Z][\w]*)\s*\}\}/g, (token, name: string) =>
        Object.hasOwn(PREVIEW_VARIABLES, name) ? escapeHtml(PREVIEW_VARIABLES[name]) : token,
      )
    : rawHtml;
  const sanitizedHtml = replaceSampleHtmlImages(sanitizeEmailHtml(previewHtml));

  const failedSet =
    options.failedImageUrls instanceof Set
      ? options.failedImageUrls
      : new Set(options.failedImageUrls ?? []);
  const bodyHtml = substituteFailedImageUrls(sanitizedHtml, failedSet);

  const sanitizedCss = sanitizeEmailCss(options.styles ?? '');
  const combinedCss = sanitizedCss
    ? `${FALLBACK_PREVIEW_CSS}\n\n${sanitizedCss}`
    : FALLBACK_PREVIEW_CSS;

  const safeTitle = escapeHtml(options.title ?? 'Email Preview');

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    `  <title>${safeTitle}</title>`,
    '  <style>',
    combinedCss,
    '  </style>',
    '</head>',
    '<body>',
    bodyHtml,
    '</body>',
    '</html>',
  ].join('\n');
}
