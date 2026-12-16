import type { BlockType, EditorBlock } from '../types/template';
import { generateFallbackId } from './templateValidator';

export interface PaletteBlockDefinition {
  type: BlockType;
  label: string;
  hint: string;
  defaultText: string;
  defaultAlt?: string;
}

export const PALETTE_BLOCK_DEFINITIONS: readonly PaletteBlockDefinition[] = [
  {
    type: 'header',
    label: 'Header',
    hint: '<h1> heading',
    defaultText: 'New Heading',
  },
  {
    type: 'paragraph',
    label: 'Paragraph',
    hint: '<p> body copy',
    defaultText: 'Write your paragraph content here.',
  },
  {
    type: 'image',
    label: 'Image',
    hint: '<img> URL & alt',
    defaultText: '',
  },
  {
    type: 'button',
    label: 'Button',
    hint: 'Label|URL CTA',
    defaultText: 'Learn More|https://example.com',
  },
  {
    type: 'divider',
    label: 'Divider',
    hint: 'Horizontal rule',
    defaultText: '',
  },
  {
    type: 'column',
    label: 'Column',
    hint: 'Grouped table cell',
    defaultText: 'Column content',
  },
  {
    type: 'rawHtml',
    label: 'Raw HTML',
    hint: 'Custom markup',
    defaultText:
      '<div style="padding: 12px; background: #f8fafc; border-radius: 6px;">Custom HTML block</div>',
  },
];

const DEFINITION_BY_TYPE: Readonly<Record<BlockType, PaletteBlockDefinition>> =
  PALETTE_BLOCK_DEFINITIONS.reduce(
    (acc, def) => {
      acc[def.type] = def;
      return acc;
    },
    {} as Record<BlockType, PaletteBlockDefinition>,
  );

export function getPaletteBlockDefinition(type: BlockType): PaletteBlockDefinition {
  return DEFINITION_BY_TYPE[type];
}

export function createEditorBlock(type: BlockType): EditorBlock {
  const def = getPaletteBlockDefinition(type);
  const block: EditorBlock = {
    id: generateFallbackId('blk'),
    type,
    text: def.defaultText,
  };
  if (def.defaultAlt) {
    block.alt = def.defaultAlt;
  }
  return block;
}
