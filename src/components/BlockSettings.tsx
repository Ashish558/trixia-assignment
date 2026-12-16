import type { BlockUpdate, EditorBlock, TextAppearance } from '../types/template';
import { supportsTextAppearance } from '../utils/textAppearance';

interface BlockSettingsProps {
  selectedBlock: EditorBlock;
  selectedBlockIndex: number;
  totalBlocks: number;
  failedImageUrls: ReadonlySet<string>;
  onUpdateBlock: (blockId: string, patch: BlockUpdate) => void;
  onDuplicateBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onRetryImage: (url: string) => void;
}

const FONT_SIZES = [12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64];

function TextFormatting({
  appearance,
  onChange,
}: {
  appearance: TextAppearance | undefined;
  onChange: (appearance: TextAppearance | undefined) => void;
}) {
  const fontSize = appearance?.fontSize;
  const sizes = fontSize && !FONT_SIZES.includes(fontSize)
    ? [...FONT_SIZES, fontSize].sort((a, b) => a - b)
    : FONT_SIZES;

  return (
    <fieldset className="text-formatting">
      <legend>Text formatting</legend>
      <div className="text-formatting__fields">
        <label className="form-field">
          <span className="form-label">Alignment</span>
          <select
            className="form-input"
            value={appearance?.textAlign ?? ''}
            onChange={(event) => {
              const value = event.currentTarget.value as TextAppearance['textAlign'] | '';
              onChange({ ...appearance, textAlign: value || undefined });
            }}
          >
            <option value="">Template</option>
            <option value="left">Left</option>
            <option value="center">Center</option>
            <option value="right">Right</option>
          </select>
        </label>
        <label className="form-field">
          <span className="form-label">Font size</span>
          <select
            className="form-input"
            value={fontSize ?? ''}
            onChange={(event) => {
              const value = event.currentTarget.value;
              onChange({ ...appearance, fontSize: value ? Number(value) : undefined });
            }}
          >
            <option value="">Template</option>
            {sizes.map((size) => <option key={size} value={size}>{size} px</option>)}
          </select>
        </label>
        <label className="form-field">
          <span className="form-label">Text color</span>
          <input
            type="color"
            className="form-input text-formatting__color"
            value={appearance?.color ?? '#18233c'}
            onChange={(event) => onChange({ ...appearance, color: event.currentTarget.value })}
          />
        </label>
      </div>
      {appearance && (
        <button type="button" className="btn btn--ghost btn--xs" onClick={() => onChange(undefined)}>
          Reset formatting
        </button>
      )}
    </fieldset>
  );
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

      {supportsTextAppearance(selectedBlock.type) && (
        <TextFormatting
          appearance={selectedBlock.textAppearance}
          onChange={(textAppearance) => onUpdateBlock(selectedBlock.id, { textAppearance })}
        />
      )}

      <div className="inspector-block-toolbar" role="group" aria-label="Block actions">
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
            Move up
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
            Move down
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
