import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { ReactNode } from 'react';
import type { EditorBlock, EmailTemplate } from '../types/template';
import { CanvasBlockCard } from './CanvasBlockCard';

export interface BlockCanvasProps {
  activeTemplate: EmailTemplate | null;
  blocks: readonly EditorBlock[];
  selectedBlockId: string | null;
  failedImageUrls: ReadonlySet<string>;
  isDraggingFromPalette: boolean;
  overId: string | null;
  isPaletteOpen: boolean;
  palette: ReactNode;
  blockSettings: ReactNode;
  onTogglePalette: () => void;
  onOpenTemplateSettings: () => void;
  onSelectBlock: (blockId: string) => void;
  onImageError: (url: string) => void;
  onRetryImage: (url: string) => void;
}

export function BlockCanvas({
  activeTemplate,
  blocks,
  selectedBlockId,
  failedImageUrls,
  isDraggingFromPalette,
  overId,
  isPaletteOpen,
  palette,
  blockSettings,
  onTogglePalette,
  onOpenTemplateSettings,
  onSelectBlock,
  onImageError,
  onRetryImage,
}: BlockCanvasProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: 'canvas-dropzone',
    data: { kind: 'canvas-dropzone' },
    disabled: !activeTemplate,
  });

  const blockIds = blocks.map((block) => block.id);
  const showDropHighlight = isDraggingFromPalette && (isOver || overId !== null);

  return (
    <main className="pane pane--center" aria-label="Template Blocks Canvas">
      <div className="pane__header">
        <div className="pane__title-group">
          <h2 className="pane__title">Email content</h2>
          <span className="pane__subtitle">
            {blocks.length} block{blocks.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="canvas-toolbar">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={onOpenTemplateSettings}
            disabled={!activeTemplate}
          >
            Template settings
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            aria-expanded={isPaletteOpen}
            aria-controls="block-palette"
            disabled={!activeTemplate}
            onClick={onTogglePalette}
          >
            {isPaletteOpen ? 'Close blocks' : '+ Add block'}
          </button>
        </div>
      </div>

      {isPaletteOpen && palette}

      <div
        ref={setNodeRef}
        className={`pane__body canvas-scroll ${
          showDropHighlight ? 'is-drop-active' : ''
        }`}
      >
        {!activeTemplate ? (
          <div className="empty-state">
            No templates available. Click <strong>+ New Template</strong>,{' '}
            <strong>Import JSON</strong>, or <strong>Reset Samples</strong>.
          </div>
        ) : blocks.length === 0 ? (
          <div
            className={`empty-state canvas-empty-drop ${
              isDraggingFromPalette && isOver ? 'is-drop-active' : ''
            }`}
          >
            Use <strong>Add block</strong> to start building your email.
          </div>
        ) : (
          <SortableContext items={blockIds} strategy={verticalListSortingStrategy}>
            <div className="canvas-list">
              {blocks.map((block, index) => (
                <CanvasBlockCard
                  key={block.id}
                  block={block}
                  index={index}
                  isSelected={block.id === selectedBlockId}
                  isDropTargetBefore={
                    isDraggingFromPalette && overId === block.id
                  }
                  failedImageUrls={failedImageUrls}
                  onSelect={onSelectBlock}
                  onImageError={onImageError}
                  onRetryImage={onRetryImage}
                  settings={block.id === selectedBlockId ? blockSettings : null}
                />
              ))}
              {isDraggingFromPalette && overId === 'canvas-dropzone' && (
                <div className="canvas-drop-tail">Drop here to append at end</div>
              )}
            </div>
          </SortableContext>
        )}
      </div>
    </main>
  );
}
