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
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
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
      className={`palette-item ${isDragging ? 'is-dragging' : ''} ${
        disabled ? 'is-disabled' : ''
      }`}
    >
      <div
        className="palette-item__drag-area"
        {...attributes}
        {...listeners}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled}
        title={disabled ? 'Select or create a template first' : `Drag or click to add ${item.label}`}
        onClick={() => {
          if (!disabled) {
            onAddBlock(item.type);
          }
        }}
        onKeyDown={(event) => {
          if (!disabled && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            onAddBlock(item.type);
          }
        }}
      >
        <span className="palette-item__glyph" aria-hidden="true">
          {BLOCK_TYPE_BADGES[item.type]}
        </span>
        <span className="palette-item__text">
          <span className="palette-item__label">{item.label}</span>
          <span className="palette-item__hint">{item.hint}</span>
        </span>
      </div>

      <button
        type="button"
        className="btn btn--ghost btn--xs palette-item__add-btn"
        disabled={disabled}
        onClick={() => onAddBlock(item.type)}
        aria-label={`Add ${item.label} block`}
        title={`Add ${item.label}`}
      >
        +
      </button>
    </li>
  );
}

export function ComponentPalette({ disabled, onAddBlock }: ComponentPaletteProps) {
  return (
    <aside className="pane pane--left" aria-label="Component Palette">
      <div className="pane__header">
        <div className="pane__title-group">
          <h2 className="pane__title">Components</h2>
        </div>
        <span className="pane__subtitle">Drag or click</span>
      </div>

      <div className="pane__body">
        <div className="palette-section">
          <div className="palette-section__heading">
            <span>Block Palette</span>
            <span className="badge badge--muted">7 types</span>
          </div>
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

        <p className="palette-tip">
          Drag a component onto the canvas to place it at a specific position, or click{' '}
          <strong>+</strong> to append it to the end. Consecutive <strong>Column</strong>{' '}
          blocks automatically group into a table row.
        </p>
      </div>
    </aside>
  );
}
