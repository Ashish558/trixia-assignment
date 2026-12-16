import type { ButtonAppearance } from '../types/template';
import { normalizeTextAppearance, readInlineDeclarations, readPixels } from './textAppearance';

const BUTTON_PADDING = {
  compact: '8px 14px',
  regular: '12px 24px',
  large: '16px 32px',
} as const;

export function normalizeButtonAppearance(input: unknown): ButtonAppearance | undefined {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return undefined;
  }

  const { fontSize, color, backgroundColor, padding, borderRadius } = input as Record<string, unknown>;
  const appearance: ButtonAppearance = normalizeTextAppearance({ fontSize, color }) ?? {};
  const fill = normalizeTextAppearance({ color: backgroundColor })?.color;
  if (fill) {
    appearance.backgroundColor = fill;
  }
  if (padding === 'compact' || padding === 'regular' || padding === 'large') {
    appearance.padding = padding;
  }
  if (typeof borderRadius === 'number' && Number.isInteger(borderRadius) && borderRadius >= 0 && borderRadius <= 999) {
    appearance.borderRadius = borderRadius;
  }
  return Object.keys(appearance).length ? appearance : undefined;
}

export function readButtonAppearance(style: string | null): ButtonAppearance | null {
  const declarations = readInlineDeclarations(style);
  if (!declarations) {
    return null;
  }
  const count = Object.keys(declarations).length;
  if (!count) {
    return {};
  }
  const padding = (Object.keys(BUTTON_PADDING) as Array<keyof typeof BUTTON_PADDING>)
    .find((size) => BUTTON_PADDING[size] === declarations.padding?.replace(/\s+/g, ' '));
  const appearance = normalizeButtonAppearance({
    fontSize: readPixels(declarations['font-size']),
    color: declarations.color,
    backgroundColor: declarations.background,
    borderRadius: readPixels(declarations['border-radius']),
    padding,
  });
  return appearance && Object.keys(appearance).length === count ? appearance : null;
}

export function buttonStyle(appearance: ButtonAppearance | undefined) {
  const { fontSize, color, backgroundColor, padding, borderRadius } = appearance ?? {};
  return {
    fontSize,
    color,
    background: backgroundColor,
    padding: padding && BUTTON_PADDING[padding],
    borderRadius,
  };
}

export function buttonInlineStyle(appearance: ButtonAppearance | undefined): string {
  const { fontSize, color, background, padding, borderRadius } = buttonStyle(appearance);
  return [
    fontSize && `font-size: ${fontSize}px`,
    color && `color: ${color}`,
    background && `background: ${background}`,
    padding && `padding: ${padding}`,
    borderRadius !== undefined && `border-radius: ${borderRadius}px`,
  ].filter(Boolean).join('; ');
}
