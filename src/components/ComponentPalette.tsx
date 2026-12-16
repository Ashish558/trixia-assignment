import { useDraggable } from '@dnd-kit/core';
import type { BlockType } from '../types/template';
import {
  PALETTE_BLOCK_DEFINITIONS,
  type PaletteBlockDefinition,
} from '../utils/blockDefaults';

export interface ComponentPaletteProps {
  disabled: boolean;
  onAddBlock: (type: BlockType) => void;
}

const BLOCK_TYPE_BADGES: Readonly<Record<BlockType, string>> = {
  header: 'H1',
  paragraph: '¶',
  image: 'IMG',
  button: 'BTN',
  divider: '—',
  column: 'COL',
  rawHtml: '</>',
};

interface DraggablePaletteItemProps {
  item: PaletteBlockDefinition;
  disabled: boolean;
  onAddBlock: (type: BlockType) => void;
}

function DraggablePaletteItem({
  item,
  disabled,
  onAddBlock,
}: DraggablePaletteItemProps) {
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${item.type}`,
    data: {
      kind: 'palette',
      blockType: item.type,
    },
    disabled,
  });

  return (
    <li
      ref={setNodeRef}
      className={`palette-item ${isDragging ? 'is-dragging' : ''}`}
    >
      <button
        type="button"
        className="palette-item__drag-area"
        disabled={disabled}
        aria-label={`Add ${item.label} block`}
        title={item.hint}
        onPointerDown={(event) => listeners?.onPointerDown?.(event)}
        onClick={() => onAddBlock(item.type)}
      >
        <span className="palette-item__glyph" aria-hidden="true">
          {BLOCK_TYPE_BADGES[item.type]}
        </span>
        <span className="palette-item__label">{item.label}</span>
      </button>
    </li>
  );
}

export function ComponentPalette({ disabled, onAddBlock }: ComponentPaletteProps) {
  return (
    <aside className="pane pane--left" aria-labelledby="palette-title">
      <div className="pane__header">
        <h2 className="pane__title" id="palette-title">Add blocks</h2>
        <span className="pane__subtitle">Drag or click</span>
      </div>
      <div className="pane__body">
        <ul className="palette-list">
          {PALETTE_BLOCK_DEFINITIONS.map((item) => (
            <DraggablePaletteItem
              key={item.type}
              item={item}
              disabled={disabled}
              onAddBlock={onAddBlock}
            />
          ))}
        </ul>
      </div>
    </aside>
  );
}
