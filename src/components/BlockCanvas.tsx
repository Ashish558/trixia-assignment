import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import type { EditorBlock, EmailTemplate } from '../types/template';
import { CanvasBlockCard } from './CanvasBlockCard';

export interface BlockCanvasProps {
  activeTemplate: EmailTemplate | null;
  blocks: readonly EditorBlock[];
  selectedBlockId: string | null;
  failedImageUrls: ReadonlySet<string>;
  isDraggingFromPalette: boolean;
  overId: string | null;
  onSelectBlock: (blockId: string) => void;
  onDuplicateBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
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
  onSelectBlock,
  onDuplicateBlock,
  onDeleteBlock,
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
          <h2 className="pane__title">Canvas</h2>
          <span className="badge badge--muted">
            {blocks.length} block{blocks.length === 1 ? '' : 's'}
          </span>
        </div>
        <span className="pane__subtitle">Drag ⋮⋮ to reorder · Click to edit</span>
      </div>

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
            This template has 0 blocks. Drag a component from the left palette or click{' '}
            <strong>+</strong> to add your first block.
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
                  onDuplicate={onDuplicateBlock}
                  onDelete={onDeleteBlock}
                  onImageError={onImageError}
                  onRetryImage={onRetryImage}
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
