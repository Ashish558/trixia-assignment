import type { BlockType, TextAppearance } from '../types/template';

export function supportsTextAppearance(type: BlockType): boolean {
  return type === 'header' || type === 'paragraph' || type === 'column';
}

export function normalizeTextAppearance(input: unknown): TextAppearance | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return undefined;
  }

  const { textAlign, fontSize, color } = input as Record<string, unknown>;
  const appearance: TextAppearance = {};
  if (textAlign === 'left' || textAlign === 'center' || textAlign === 'right') {
    appearance.textAlign = textAlign;
  }
  if (typeof fontSize === 'number' && Number.isInteger(fontSize) && fontSize >= 10 && fontSize <= 72) {
    appearance.fontSize = fontSize;
  }
  if (typeof color === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(color)) {
    const hex = color.toLowerCase();
    appearance.color = hex.length === 4
      ? `#${[...hex.slice(1)].map((digit) => digit.repeat(2)).join('')}`
      : hex;
  }
  return Object.keys(appearance).length ? appearance : undefined;
}

const CSS_PROPERTIES = {
  'text-align': 'textAlign',
  'font-size': 'fontSize',
  color: 'color',
} as const;

export function readInlineDeclarations(style: string | null): Record<string, string> | null {
  const declarations: Record<string, string> = Object.create(null);
  for (const declaration of (style ?? '').split(';')) {
    if (!declaration.trim()) {
      continue;
    }
    const match = /^\s*([a-z-]+)\s*:\s*([^:]+?)\s*$/i.exec(declaration);
    if (!match) {
      return null;
    }
    const property = match[1].toLowerCase();
    if (property in declarations) {
      return null;
    }
    declarations[property] = match[2].toLowerCase();
  }
  return declarations;
}

export function readPixels(value: string | undefined): number | undefined {
  if (value === '0') {
    return 0;
  }
  if (!value || !/^\d+px$/.test(value)) {
    return undefined;
  }
  return Number.parseInt(value, 10);
}

// Return null for styles the visual editor cannot represent so the markup stays Raw HTML.
export function readTextAppearance(style: string | null): TextAppearance | null {
  const declarations = readInlineDeclarations(style);
  if (!declarations) {
    return null;
  }

  const input: Record<string, string | number | undefined> = {};
  for (const [property, value] of Object.entries(declarations)) {
    if (!Object.hasOwn(CSS_PROPERTIES, property)) {
      return null;
    }
    const key = CSS_PROPERTIES[property as keyof typeof CSS_PROPERTIES];
    input[key] = key === 'fontSize' ? readPixels(value) : value;
  }
  if (!Object.keys(input).length) {
    return {};
  }

  const appearance = normalizeTextAppearance(input);
  return appearance && Object.keys(appearance).length === Object.keys(input).length
    ? appearance
    : null;
}

export function textAppearanceStyle(appearance: TextAppearance | undefined): string {
  if (!appearance) {
    return '';
  }

  const { textAlign, fontSize, color } = appearance;
  return [
    textAlign && `text-align: ${textAlign}`,
    fontSize && `font-size: ${fontSize}px`,
    color && `color: ${color}`,
  ].filter(Boolean).join('; ');
}
