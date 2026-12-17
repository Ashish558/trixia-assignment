import { getPaletteBlockDefinition } from '../utils/blockDefaults';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { buttonStyle } from '../utils/buttonAppearance';
import type { EditorBlock } from '../types/template';
import { parseButtonText } from '../utils/htmlCodec';

export interface CanvasBlockCardProps {
  block: EditorBlock;
  index: number;
  isSelected: boolean;
  isDropTargetBefore?: boolean;
  failedImageUrls: ReadonlySet<string>;
  onSelect: (blockId: string) => void;
  onImageError: (url: string) => void;
  onRetryImage: (url: string) => void;
  settings: ReactNode;
}

function renderBlockPreviewSummary(
  block: EditorBlock,
  failedImageUrls: ReadonlySet<string>,
  onImageError: (url: string) => void,
  onRetryImage: (url: string) => void,
) {
  switch (block.type) {
    case 'header':
      return <div className="canvas-block__heading" style={block.textAppearance}>{block.text || '(Empty header)'}</div>;
    case 'paragraph':
      return <p className="canvas-block__text" style={block.textAppearance}>{block.text || '(Empty paragraph)'}</p>;
    case 'button': {
      const { label, url } = parseButtonText(block.text);
      return (
        <div className="canvas-block__button-row">
          <span className="canvas-block__button-pill" style={buttonStyle(block.buttonAppearance)}>
            {label}
          </span>
          <span className="canvas-block__muted-url">{url}</span>
        </div>
      );
    }
    case 'divider':
      return <hr className="canvas-block__divider" />;
    case 'column':
      return (
        <div className="canvas-block__column-box" style={block.textAppearance}>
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
              Select this block to add an image URL.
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
  onImageError,
  onRetryImage,
  settings,
}: CanvasBlockCardProps) {
  const selectRef = useRef<HTMLButtonElement>(null);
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

  useEffect(() => {
    if (isSelected) {
      selectRef.current?.closest('.canvas-block')?.scrollIntoView({ block: 'nearest' });
    }
  }, [isSelected]);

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
    >
      <div className="canvas-block__meta">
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
        <button
          type="button"
          className="canvas-block__select"
          ref={selectRef}
          aria-expanded={isSelected}
          aria-label={`${block.type} block ${index + 1}`}
          onClick={() => onSelect(block.id)}
        >
          <span>{getPaletteBlockDefinition(block.type).label}</span>
          <span className="canvas-block__edit-state" aria-hidden="true">
            {isSelected ? 'Close' : 'Edit'}
          </span>
        </button>
      </div>

      <div
        className="canvas-block__content"
        hidden={isSelected && block.type !== 'image'}
        onClick={() => onSelect(block.id)}
      >
        {renderBlockPreviewSummary(
          block,
          failedImageUrls,
          onImageError,
          onRetryImage,
        )}
      </div>
      {settings}
    </div>
  );
}
