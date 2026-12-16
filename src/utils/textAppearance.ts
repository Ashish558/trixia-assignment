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
  if (typeof color === 'string' && /^#[\da-f]{6}$/i.test(color)) {
    appearance.color = color.toLowerCase();
  }
  return Object.keys(appearance).length ? appearance : undefined;
}

const CSS_PROPERTIES = {
  'text-align': 'textAlign',
  'font-size': 'fontSize',
  color: 'color',
} as const;

// Return null for styles the visual editor cannot represent so the markup stays Raw HTML.
export function readTextAppearance(style: string | null): TextAppearance | null {
  if (!style?.trim()) {
    return {};
  }

  const input: Record<string, string | number> = {};
  for (const declaration of style.split(';')) {
    if (!declaration.trim()) {
      continue;
    }
    const match = /^\s*(text-align|font-size|color)\s*:\s*([^:]+?)\s*$/i.exec(declaration);
    if (!match) {
      return null;
    }
    const property = match[1].toLowerCase() as keyof typeof CSS_PROPERTIES;
    const key = CSS_PROPERTIES[property];
    if (key in input) {
      return null;
    }
    const value = match[2].toLowerCase();
    input[key] = key === 'fontSize' && /^\d+px$/.test(value) ? Number.parseInt(value, 10) : value;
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
