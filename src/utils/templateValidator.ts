import type {
  BlockType,
  EditorBlock,
  EmailTemplate,
  SerializedBlock,
  TemplateDateValue,
  TemplateLongValue,
} from '../types/template';
import { normalizeTextAppearance, supportsTextAppearance } from './textAppearance';
import { normalizeButtonAppearance } from './buttonAppearance';

export interface TemplateValidationResult {
  templates: EmailTemplate[];
  warnings: string[];
  errors: string[];
}

export interface SingleTemplateValidationResult {
  template: EmailTemplate | null;
  warnings: string[];
  errors: string[];
}

const VALID_BLOCK_TYPES: ReadonlySet<BlockType> = new Set<BlockType>([
  'header',
  'paragraph',
  'image',
  'button',
  'divider',
  'column',
  'rawHtml',
]);

const BLOCK_TYPE_ALIASES: Readonly<Record<string, BlockType>> = {
  header: 'header',
  heading: 'header',
  h1: 'header',
  title: 'header',
  paragraph: 'paragraph',
  text: 'paragraph',
  p: 'paragraph',
  image: 'image',
  img: 'image',
  button: 'button',
  btn: 'button',
  cta: 'button',
  divider: 'divider',
  hr: 'divider',
  column: 'column',
  col: 'column',
  rawhtml: 'rawHtml',
  raw: 'rawHtml',
  html: 'rawHtml',
};

const OPTIONAL_STRING_KEYS = [
  'orgId',
  'folderId',
  'assetId',
  'createdBy',
  '_class',
] as const;

const DATE_KEYS = ['createdAt', 'updatedAt'] as const;

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function generateFallbackId(prefix = 'tpl'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${randomPart}`;
}

function looksLikeHtml(value: string): boolean {
  return /<[a-zA-Z][\w:-]*(\s[^>]*)?>/.test(value);
}

function coerceStringField(
  value: unknown,
  fallback: string,
  fieldLabel: string,
  warnings: string[],
): string {
  if (typeof value === 'string') {
    return value;
  }
  if (value === undefined || value === null) {
    return fallback;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    warnings.push(`${fieldLabel} was coerced from ${typeof value} to string.`);
    return String(value);
  }
  warnings.push(`${fieldLabel} had invalid type; reset to default.`);
  return fallback;
}

function coerceNonEmptyStringField(
  value: unknown,
  fallback: string,
  fieldLabel: string,
  warnings: string[],
): string {
  if (typeof value === 'string') {
    if (value.trim().length > 0) {
      return value;
    }
    warnings.push(`${fieldLabel} was empty; defaulted to "${fallback}".`);
    return fallback;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    const str = String(value).trim();
    if (str.length > 0) {
      warnings.push(`${fieldLabel} was coerced from ${typeof value} to string.`);
      return str;
    }
  }
  if (value !== undefined && value !== null) {
    warnings.push(`${fieldLabel} had invalid type; defaulted to "${fallback}".`);
  } else {
    warnings.push(`${fieldLabel} was missing; defaulted to "${fallback}".`);
  }
  return fallback;
}

function coerceVersion(
  value: unknown,
  label: string,
  warnings: string[],
): TemplateLongValue | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (isPlainObject(value)) {
    const rawLong = value.$numberLong;
    if (typeof rawLong === 'string' && rawLong.trim().length > 0) {
      return { $numberLong: rawLong };
    }
    if (typeof rawLong === 'number' && Number.isFinite(rawLong)) {
      warnings.push(`${label}.version.$numberLong was coerced from number to string.`);
      return { $numberLong: String(rawLong) };
    }
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    warnings.push(`${label}.version was coerced from number to {$numberLong}.`);
    return { $numberLong: String(value) };
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    warnings.push(`${label}.version was coerced from string to {$numberLong}.`);
    return { $numberLong: value.trim() };
  }
  warnings.push(`${label}.version had invalid format and was omitted.`);
  return undefined;
}

function coerceDateValue(
  value: unknown,
  fieldPath: string,
  warnings: string[],
): TemplateDateValue | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (isPlainObject(value) && typeof value.$date === 'string') {
    return { $date: value.$date };
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    warnings.push(`${fieldPath} was coerced from string to {$date}.`);
    return { $date: value.trim() };
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const iso = new Date(value).toISOString();
    warnings.push(`${fieldPath} was coerced from timestamp to {$date}.`);
    return { $date: iso };
  }
  warnings.push(`${fieldPath} had invalid format and was omitted.`);
  return undefined;
}

export function isValidBlockType(value: unknown): value is BlockType {
  return typeof value === 'string' && VALID_BLOCK_TYPES.has(value as BlockType);
}

export function normalizeBlock(
  input: unknown,
  blockLabel = 'block',
): { block: SerializedBlock | null; warnings: string[] } {
  const warnings: string[] = [];

  if (typeof input === 'string') {
    const inferredType: BlockType = looksLikeHtml(input) ? 'rawHtml' : 'paragraph';
    warnings.push(`${blockLabel} was a plain string; coerced to "${inferredType}" block.`);
    return {
      block: { text: input, type: inferredType },
      warnings,
    };
  }

  if (!isPlainObject(input)) {
    warnings.push(`${blockLabel} is not an object and was skipped.`);
    return { block: null, warnings };
  }

  // Extract text (with fallback to common alternative keys on malformed payloads)
  let text = '';
  if (typeof input.text === 'string') {
    text = input.text;
  } else if (typeof input.text === 'number' || typeof input.text === 'boolean') {
    text = String(input.text);
    warnings.push(`${blockLabel}.text was coerced from ${typeof input.text} to string.`);
  } else if (typeof input.content === 'string') {
    text = input.content;
    warnings.push(`${blockLabel}.content was mapped to text.`);
  } else if (typeof input.html === 'string') {
    text = input.html;
    warnings.push(`${blockLabel}.html was mapped to text.`);
  } else if (input.text !== undefined && input.text !== null) {
    warnings.push(`${blockLabel}.text had invalid type; reset to empty string.`);
  }

  // Normalize block type
  let blockType: BlockType;
  if (isValidBlockType(input.type)) {
    blockType = input.type;
  } else if (typeof input.type === 'string') {
    const normalizedKey = input.type.trim().toLowerCase();
    const mapped = BLOCK_TYPE_ALIASES[normalizedKey];
    if (mapped) {
      blockType = mapped;
      warnings.push(`${blockLabel}.type "${input.type}" was normalized to "${mapped}".`);
    } else {
      blockType = looksLikeHtml(text) ? 'rawHtml' : 'paragraph';
      warnings.push(
        `${blockLabel}.type "${input.type}" is unrecognized; coerced to "${blockType}".`,
      );
    }
  } else {
    blockType = looksLikeHtml(text) ? 'rawHtml' : 'paragraph';
    warnings.push(`${blockLabel}.type was missing; coerced to "${blockType}".`);
  }

  const normalized: SerializedBlock = {
    text,
    type: blockType,
  };

  if (typeof input.alt === 'string') {
    if (input.alt.length > 0) {
      normalized.alt = input.alt;
    }
  } else if (input.alt !== undefined && input.alt !== null) {
    warnings.push(`${blockLabel}.alt had invalid type and was omitted.`);
  }

  if (input.textAppearance !== undefined) {
    const appearance = supportsTextAppearance(blockType)
      ? normalizeTextAppearance(input.textAppearance)
      : undefined;
    if (appearance) {
      normalized.textAppearance = appearance;
    } else {
      warnings.push(`${blockLabel}.textAppearance had no supported settings and was omitted.`);
    }
  }
  if (input.buttonAppearance !== undefined) {
    const appearance = blockType === 'button'
      ? normalizeButtonAppearance(input.buttonAppearance)
      : undefined;
    if (appearance) {
      normalized.buttonAppearance = appearance;
    } else {
      warnings.push(`${blockLabel}.buttonAppearance had no supported settings and was omitted.`);
    }
  }

  return { block: normalized, warnings };
}

export function validateTemplate(
  input: unknown,
  index?: number,
): SingleTemplateValidationResult {
  const label = index !== undefined ? `Template[${index}]` : 'Template';
  const warnings: string[] = [];

  if (!isPlainObject(input)) {
    return {
      template: null,
      warnings,
      errors: [`${label} is not a JSON object.`],
    };
  }

  // Clone all properties first so unknown fields are preserved verbatim.
  const out: Record<string, unknown> = { ...input };

  // _id
  if (typeof input._id === 'string' && input._id.trim().length > 0) {
    out._id = input._id;
  } else if (isPlainObject(input._id) && typeof input._id.$oid === 'string' && input._id.$oid.trim().length > 0) {
    out._id = input._id.$oid.trim();
    warnings.push(`${label}._id was extracted from {$oid}.`);
  } else if (typeof input._id === 'number' && Number.isFinite(input._id)) {
    out._id = String(input._id);
    warnings.push(`${label}._id was coerced from number to string.`);
  } else {
    out._id = generateFallbackId('tpl');
    warnings.push(`${label}._id was missing or invalid; generated "${String(out._id)}".`);
  }

  out.name = coerceNonEmptyStringField(
    input.name,
    'Untitled Template',
    `${label}.name`,
    warnings,
  );
  out.description = coerceStringField(
    input.description,
    '',
    `${label}.description`,
    warnings,
  );
  out.status = coerceNonEmptyStringField(
    input.status,
    'draft',
    `${label}.status`,
    warnings,
  );
  out.styles = coerceStringField(input.styles, '', `${label}.styles`, warnings);

  // metadata
  if (isPlainObject(input.metadata)) {
    out.metadata = { ...input.metadata };
  } else {
    if (input.metadata !== undefined && input.metadata !== null) {
      warnings.push(`${label}.metadata was not an object; reset to {}.`);
    }
    out.metadata = {};
  }

  // Optional string fields
  for (const key of OPTIONAL_STRING_KEYS) {
    const val = input[key];
    if (val === undefined) {
      continue;
    }
    if (val === null) {
      delete out[key];
      continue;
    }
    if (typeof val === 'string') {
      out[key] = val;
    } else if (typeof val === 'number' || typeof val === 'boolean') {
      out[key] = String(val);
      warnings.push(`${label}.${key} was coerced to string.`);
    } else {
      delete out[key];
      warnings.push(`${label}.${key} had invalid type and was omitted.`);
    }
  }

  // version
  const coercedVersion = coerceVersion(input.version, label, warnings);
  if (coercedVersion !== undefined) {
    out.version = coercedVersion;
  } else {
    delete out.version;
  }

  // createdAt & updatedAt
  for (const dateKey of DATE_KEYS) {
    const coercedDate = coerceDateValue(input[dateKey], `${label}.${dateKey}`, warnings);
    if (coercedDate !== undefined) {
      out[dateKey] = coercedDate;
    } else {
      delete out[dateKey];
    }
  }

  // blocks
  const blocks: SerializedBlock[] = [];
  if (Array.isArray(input.blocks)) {
    for (let i = 0; i < input.blocks.length; i += 1) {
      const { block, warnings: blockWarnings } = normalizeBlock(
        input.blocks[i],
        `${label}.blocks[${i}]`,
      );
      warnings.push(...blockWarnings);
      if (block) {
        blocks.push(block);
      }
    }
  } else if (isPlainObject(input.blocks)) {
    const { block, warnings: blockWarnings } = normalizeBlock(
      input.blocks,
      `${label}.blocks`,
    );
    warnings.push(...blockWarnings);
    if (block) {
      blocks.push(block);
    }
    warnings.push(`${label}.blocks was a single object; wrapped in an array.`);
  } else {
    if (input.blocks !== undefined && input.blocks !== null) {
      warnings.push(`${label}.blocks was not an array; defaulted to [].`);
    } else {
      warnings.push(`${label}.blocks was missing; defaulted to [].`);
    }
  }
  out.blocks = blocks;

  return {
    template: out as EmailTemplate,
    warnings,
    errors: [],
  };
}

export function validateTemplates(input: unknown): TemplateValidationResult {
  const templates: EmailTemplate[] = [];
  const warnings: string[] = [];
  const errors: string[] = [];

  if (Array.isArray(input)) {
    for (let i = 0; i < input.length; i += 1) {
      const res = validateTemplate(input[i], i);
      warnings.push(...res.warnings);
      errors.push(...res.errors);
      if (res.template) {
        templates.push(res.template);
      }
    }
    return { templates, warnings, errors };
  }

  if (isPlainObject(input)) {
    const res = validateTemplate(input);
    warnings.push(...res.warnings);
    errors.push(...res.errors);
    if (res.template) {
      templates.push(res.template);
    }
    return { templates, warnings, errors };
  }

  errors.push('Expected a template JSON object or an array of template objects.');
  return { templates, warnings, errors };
}

export function parseAndValidateTemplates(jsonText: string): TemplateValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return {
      templates: [],
      warnings: [],
      errors: [`JSON parse error: ${message}`],
    };
  }
  return validateTemplates(parsed);
}

export function serializeBlockForExport(
  block: SerializedBlock | EditorBlock,
): SerializedBlock {
  const exported: SerializedBlock = {
    text: block.text,
    type: block.type,
  };
  if (typeof block.alt === 'string' && block.alt.trim().length > 0) {
    exported.alt = block.alt;
  }
  if (block.textAppearance) {
    exported.textAppearance = { ...block.textAppearance };
  }
  if (block.buttonAppearance) {
    exported.buttonAppearance = { ...block.buttonAppearance };
  }
  return exported;
}

export function serializeTemplateForExport(
  template: EmailTemplate,
  blocks?: readonly (SerializedBlock | EditorBlock)[],
  nowIso: string = new Date().toISOString(),
): EmailTemplate {
  const sourceBlocks = blocks ?? template.blocks;
  const serializedBlocks = sourceBlocks.map(serializeBlockForExport);

  return {
    ...template,
    metadata: { ...template.metadata },
    blocks: serializedBlocks,
    updatedAt: { $date: nowIso },
  };
}

export function toEditorBlocks(blocks: readonly SerializedBlock[]): EditorBlock[] {
  return blocks.map((block, index) => ({
    ...block,
    id: generateFallbackId(`blk_${index}`),
  }));
}

export function stripBlockIds(blocks: readonly EditorBlock[]): SerializedBlock[] {
  return blocks.map(serializeBlockForExport);
}
