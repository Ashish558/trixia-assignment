import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { CSSProperties } from 'react';
import type { EditorBlock } from '../types/template';
import { parseButtonText } from '../utils/htmlCodec';

export interface CanvasBlockCardProps {
  block: EditorBlock;
  index: number;
  isSelected: boolean;
  isDropTargetBefore?: boolean;
  failedImageUrls: ReadonlySet<string>;
  onSelect: (blockId: string) => void;
  onDuplicate: (blockId: string) => void;
  onDelete: (blockId: string) => void;
  onImageError: (url: string) => void;
  onRetryImage: (url: string) => void;
}

function renderBlockPreviewSummary(
  block: EditorBlock,
  failedImageUrls: ReadonlySet<string>,
  onImageError: (url: string) => void,
  onRetryImage: (url: string) => void,
) {
  switch (block.type) {
    case 'header':
      return <div className="canvas-block__heading">{block.text || '(Empty header)'}</div>;
    case 'paragraph':
      return <p className="canvas-block__text">{block.text || '(Empty paragraph)'}</p>;
    case 'button': {
      const { label, url } = parseButtonText(block.text);
      return (
        <div className="canvas-block__button-row">
          <span className="canvas-block__button-pill">{label}</span>
          <span className="canvas-block__muted-url">{url}</span>
        </div>
      );
    }
    case 'divider':
      return <hr className="canvas-block__divider" />;
    case 'column':
      return (
        <div className="canvas-block__column-box">
          <span className="canvas-block__column-tag">Column cell</span>
          <span>{block.text || '(Empty column)'}</span>
        </div>
      );
    case 'rawHtml':
      return (
        <pre className="canvas-block__code">
          {block.text || '(Empty raw HTML)'}
        </pre>
      );
    case 'image': {
      const trimmedUrl = block.text.trim();
      const hasFailed = trimmedUrl.length > 0 && failedImageUrls.has(trimmedUrl);
      if (!trimmedUrl) {
        return (
          <div className="canvas-block__img-fallback">
            <strong>No image URL provided</strong>
            <span className="canvas-block__muted-url">
              Enter an Image URL in the Properties Inspector.
            </span>
          </div>
        );
      }
      if (hasFailed) {
        return (
          <div className="canvas-block__img-fallback">
            <div className="canvas-block__img-fallback-row">
              <strong>Image failed to load</strong>
              <button
                type="button"
                className="btn btn--ghost btn--xs"
                onClick={(event) => {
                  event.stopPropagation();
                  onRetryImage(trimmedUrl);
                }}
              >
                Retry
              </button>
            </div>
            <span className="canvas-block__muted-url">{trimmedUrl}</span>
          </div>
        );
      }
      return (
        <div className="canvas-block__img-wrap">
          <img
            src={trimmedUrl}
            alt={block.alt ?? ''}
            className="canvas-block__img"
            onError={() => onImageError(trimmedUrl)}
          />
          {block.alt && (
            <span className="canvas-block__muted-url">alt: {block.alt}</span>
          )}
        </div>
      );
    }
  }
}

export function CanvasBlockCard({
  block,
  index,
  isSelected,
  isDropTargetBefore = false,
  failedImageUrls,
  onSelect,
  onDuplicate,
  onDelete,
  onImageError,
  onRetryImage,
}: CanvasBlockCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: block.id,
    data: {
      kind: 'canvas-block',
      index,
      block,
    },
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`canvas-block ${isSelected ? 'is-selected' : ''} ${
        isDragging ? 'is-dragging' : ''
      } ${isDropTargetBefore ? 'is-drop-before' : ''}`}
      onClick={() => onSelect(block.id)}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          onSelect(block.id);
        }
      }}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      aria-label={`${block.type} block ${index + 1}`}
    >
      <div className="canvas-block__meta">
        <div className="canvas-block__meta-left">
          <button
            type="button"
            className="canvas-block__drag-handle"
            {...attributes}
            {...listeners}
            onClick={(event) => event.stopPropagation()}
            aria-label={`Reorder ${block.type} block ${index + 1}`}
            title="Drag to reorder"
          >
            ⋮⋮
          </button>
          <span className="badge badge--type">{block.type}</span>
          <span className="canvas-block__index">#{index + 1}</span>
        </div>

        <div className="canvas-block__actions">
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={(event) => {
              event.stopPropagation();
              onDuplicate(block.id);
            }}
            title="Duplicate block"
            aria-label={`Duplicate ${block.type} block ${index + 1}`}
          >
            Duplicate
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--xs btn--danger-text"
            onClick={(event) => {
              event.stopPropagation();
              onDelete(block.id);
            }}
            title="Delete block"
            aria-label={`Delete ${block.type} block ${index + 1}`}
          >
            Delete
          </button>
        </div>
      </div>

      <div className="canvas-block__content">
        {renderBlockPreviewSummary(
          block,
          failedImageUrls,
          onImageError,
          onRetryImage,
        )}
      </div>
    </div>
  );
}
