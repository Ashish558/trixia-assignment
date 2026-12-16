import type { EditorBlock } from '../types/template';

interface BlockSettingsProps {
  selectedBlock: EditorBlock;
  selectedBlockIndex: number;
  totalBlocks: number;
  failedImageUrls: ReadonlySet<string>;
  onUpdateBlock: (blockId: string, patch: { text?: string; alt?: string }) => void;
  onDuplicateBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onRetryImage: (url: string) => void;
}

function splitButtonForEditing(rawText: string): { label: string; url: string } {
  const separatorIndex = rawText.indexOf('|');
  if (separatorIndex === -1) {
    return { label: rawText, url: '' };
  }
  return {
    label: rawText.slice(0, separatorIndex),
    url: rawText.slice(separatorIndex + 1),
  };
}

export function BlockSettings({
  selectedBlock,
  selectedBlockIndex,
  totalBlocks,
  failedImageUrls,
  onUpdateBlock,
  onDuplicateBlock,
  onDeleteBlock,
  onMoveBlock,
  onRetryImage,
}: BlockSettingsProps) {
  return (
    <section className="block-settings" aria-label="Block settings">
      {selectedBlock.type === 'header' && (
        <label className="form-field">
          <span className="form-label">Heading</span>
          <textarea
            className="form-textarea"
            rows={2}
            value={selectedBlock.text}
            placeholder="Enter heading text…"
            onChange={(event) =>
              onUpdateBlock(selectedBlock.id, { text: event.target.value })
            }
          />
        </label>
      )}

      {selectedBlock.type === 'paragraph' && (
        <label className="form-field">
          <span className="sr-only">Paragraph text</span>
          <textarea
            className="form-textarea"
            rows={3}
            value={selectedBlock.text}
            placeholder="Write paragraph copy…"
            onChange={(event) =>
              onUpdateBlock(selectedBlock.id, { text: event.target.value })
            }
          />
        </label>
      )}

      {selectedBlock.type === 'column' && (
        <div className="inspector-fields">
          <label className="form-field">
            <span className="form-label">Column text</span>
            <textarea
              className="form-textarea"
              rows={3}
              value={selectedBlock.text}
              placeholder="Column cell content…"
              onChange={(event) =>
                onUpdateBlock(selectedBlock.id, { text: event.target.value })
              }
            />
          </label>
          <p className="inspector-hint">
            Adjacent column blocks share a row.
          </p>
        </div>
      )}

      {selectedBlock.type === 'button' && (() => {
        const { label, url } = splitButtonForEditing(selectedBlock.text);
        return (
          <div className="inspector-fields">
            <label className="form-field">
              <span className="form-label">Button label</span>
              <input
                type="text"
                className="form-input"
                value={label}
                placeholder="e.g. Shop Now"
                onChange={(event) => {
                  const safeLabel = event.target.value.replace(/\|/g, '');
                  onUpdateBlock(selectedBlock.id, {
                    text: `${safeLabel}|${url}`,
                  });
                }}
              />
            </label>
            <label className="form-field">
              <span className="form-label">Destination URL</span>
              <input
                type="url"
                className="form-input"
                value={url}
                placeholder="https://example.com"
                onChange={(event) =>
                  onUpdateBlock(selectedBlock.id, {
                    text: `${label}|${event.target.value}`,
                  })
                }
              />
            </label>
          </div>
        );
      })()}

      {selectedBlock.type === 'image' && (() => {
        const trimmedUrl = selectedBlock.text.trim();
        const isBroken =
          trimmedUrl.length > 0 && failedImageUrls.has(trimmedUrl);
        return (
          <div className="inspector-fields">
            <label className="form-field">
              <span className="form-label">Image URL</span>
              <input
                type="url"
                className="form-input"
                value={selectedBlock.text}
                placeholder="https://example.com/banner.png"
                onChange={(event) =>
                  onUpdateBlock(selectedBlock.id, { text: event.target.value })
                }
              />
            </label>
            <label className="form-field">
              <span className="form-label">Alt text</span>
              <input
                type="text"
                className="form-input"
                value={selectedBlock.alt ?? ''}
                placeholder="Describe image for accessibility"
                onChange={(event) =>
                  onUpdateBlock(selectedBlock.id, { alt: event.target.value })
                }
              />
            </label>
            {isBroken && (
              <div className="inspector-warn-box">
                <span>
                  Image failed to load in canvas; preview substitutes an SVG
                  placeholder without changing your URL.
                </span>
                <button
                  type="button"
                  className="btn btn--secondary btn--xs"
                  onClick={() => onRetryImage(trimmedUrl)}
                >
                  Retry Load
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {selectedBlock.type === 'divider' && (
        <p className="inspector-hint">Dividers have no editable content.</p>
      )}

      {selectedBlock.type === 'rawHtml' && (
        <div className="inspector-fields">
          <label className="form-field">
            <span className="form-label">HTML markup</span>
            <textarea
              className="form-textarea form-textarea--code"
              rows={7}
              value={selectedBlock.text}
              placeholder="<div>Custom HTML…</div>"
              onChange={(event) =>
                onUpdateBlock(selectedBlock.id, { text: event.target.value })
              }
            />
          </label>
          <p className="inspector-hint">
            Rendered inside the sandboxed preview after DOMPurify sanitization.
          </p>
        </div>
      )}
      <div className="inspector-block-toolbar">
        <div className="inspector-block-toolbar__group">
          <button
            type="button"
            className="btn btn--secondary btn--xs"
            disabled={selectedBlockIndex <= 0}
            onClick={() =>
              onMoveBlock(selectedBlockIndex, selectedBlockIndex - 1)
            }
            title="Move block up"
            aria-label="Move block up"
          >
            ↑
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--xs"
            disabled={selectedBlockIndex >= totalBlocks - 1}
            onClick={() =>
              onMoveBlock(selectedBlockIndex, selectedBlockIndex + 1)
            }
            title="Move block down"
            aria-label="Move block down"
          >
            ↓
          </button>
        </div>
        <div className="inspector-block-toolbar__group">
          <button
            type="button"
            className="btn btn--secondary btn--xs"
            onClick={() => onDuplicateBlock(selectedBlock.id)}
          >
            Duplicate
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--xs btn--danger-text"
            onClick={() => onDeleteBlock(selectedBlock.id)}
          >
            Delete
          </button>
        </div>
      </div>

    </section>
  );
}
