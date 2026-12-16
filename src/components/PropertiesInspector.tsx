import { useEffect, useState } from 'react';
import type { UpdateTemplateMetadataInput } from '../hooks/useTemplateEditor';
import type { EditorBlock, EmailTemplate } from '../types/template';
import { formatShortId } from './TemplateSelector';

export interface PropertiesInspectorProps {
  activeTemplate: EmailTemplate | null;
  selectedBlock: EditorBlock | null;
  selectedBlockIndex: number;
  totalBlocks: number;
  failedImageUrls: ReadonlySet<string>;
  onUpdateBlock: (blockId: string, patch: { text?: string; alt?: string }) => void;
  onDuplicateBlock: (blockId: string) => void;
  onDeleteBlock: (blockId: string) => void;
  onMoveBlock: (fromIndex: number, toIndex: number) => void;
  onRetryImage: (url: string) => void;
  onUpdateTemplateMetadata: (patch: UpdateTemplateMetadataInput) => void;
}

const STANDARD_STATUSES = ['draft', 'active', 'published', 'archived'] as const;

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

function readMetadataTags(metadata: Record<string, unknown>): string[] {
  const raw = metadata.tags;
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw.filter((item): item is string => typeof item === 'string');
}

function parseTagsInput(value: string): string[] {
  return value
    .split(',')
    .map((tag) => tag.trim())
    .filter((tag) => tag.length > 0);
}

export function PropertiesInspector({
  activeTemplate,
  selectedBlock,
  selectedBlockIndex,
  totalBlocks,
  failedImageUrls,
  onUpdateBlock,
  onDuplicateBlock,
  onDeleteBlock,
  onMoveBlock,
  onRetryImage,
  onUpdateTemplateMetadata,
}: PropertiesInspectorProps) {
  const [tagsDraft, setTagsDraft] = useState('');
  const [isEditingTags, setIsEditingTags] = useState(false);

  const templateId = activeTemplate?._id ?? null;
  const templateTags = activeTemplate
    ? readMetadataTags(activeTemplate.metadata)
    : [];
  const joinedTags = templateTags.join(', ');

  useEffect(() => {
    setTagsDraft(joinedTags);
    setIsEditingTags(false);
  }, [templateId, joinedTags]);

  const categoryValue =
    typeof activeTemplate?.metadata?.category === 'string'
      ? activeTemplate.metadata.category
      : '';

  const extraMetadataEntries = activeTemplate
    ? Object.entries(activeTemplate.metadata).filter(
        ([key]) => key !== 'category' && key !== 'tags',
      )
    : [];

  const statusOptions = activeTemplate
    ? STANDARD_STATUSES.includes(
        activeTemplate.status as (typeof STANDARD_STATUSES)[number],
      )
      ? [...STANDARD_STATUSES]
      : [activeTemplate.status, ...STANDARD_STATUSES]
    : [...STANDARD_STATUSES];

  const handleCategoryChange = (nextCategory: string) => {
    if (!activeTemplate) {
      return;
    }
    const nextMetadata: Record<string, unknown> = { ...activeTemplate.metadata };
    if (nextCategory.trim().length > 0) {
      nextMetadata.category = nextCategory;
    } else {
      delete nextMetadata.category;
    }
    onUpdateTemplateMetadata({ metadata: nextMetadata });
  };

  const commitTagsDraft = (rawValue: string) => {
    if (!activeTemplate) {
      return;
    }
    const parsed = parseTagsInput(rawValue);
    const nextMetadata: Record<string, unknown> = { ...activeTemplate.metadata };
    if (parsed.length > 0) {
      nextMetadata.tags = parsed;
    } else {
      delete nextMetadata.tags;
    }
    onUpdateTemplateMetadata({ metadata: nextMetadata });
  };

  return (
    <aside className="pane pane--inspector" aria-label="Properties Inspector">
      <div className="pane__header">
        <div className="pane__title-group">
          <h2 className="pane__title">Properties</h2>
        </div>
        {selectedBlock && (
          <span className="badge badge--type">{selectedBlock.type}</span>
        )}
      </div>

      <div className="pane__body">
        {/* Selected Block Section */}
        <section className="inspector-section" aria-label="Selected Block Properties">
          <div className="inspector-section__header">
            <h3 className="inspector-section__title">Selected Block</h3>
            {selectedBlock && (
              <span className="canvas-block__index">
                #{selectedBlockIndex + 1} of {totalBlocks}
              </span>
            )}
          </div>

          {!activeTemplate ? (
            <div className="inspector-empty">No active template selected.</div>
          ) : !selectedBlock ? (
            <div className="inspector-empty">
              Click any block on the canvas to edit its content and attributes.
            </div>
          ) : (
            <div className="inspector-card">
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
                  >
                    ↑ Up
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--xs"
                    disabled={selectedBlockIndex >= totalBlocks - 1}
                    onClick={() =>
                      onMoveBlock(selectedBlockIndex, selectedBlockIndex + 1)
                    }
                    title="Move block down"
                  >
                    ↓ Down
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

              {selectedBlock.type === 'header' && (
                <label className="form-field">
                  <span className="form-label">Heading Text (&lt;h1&gt;)</span>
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
                  <span className="form-label">Paragraph Text (&lt;p&gt;)</span>
                  <textarea
                    className="form-textarea"
                    rows={5}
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
                    <span className="form-label">Column Cell Text</span>
                    <textarea
                      className="form-textarea"
                      rows={4}
                      value={selectedBlock.text}
                      placeholder="Column cell content…"
                      onChange={(event) =>
                        onUpdateBlock(selectedBlock.id, { text: event.target.value })
                      }
                    />
                  </label>
                  <p className="inspector-hint">
                    Adjacent <code>column</code> blocks are grouped into a single{' '}
                    <code>&lt;table class=&quot;columns&quot;&gt;</code> row in HTML/preview.
                  </p>
                </div>
              )}

              {selectedBlock.type === 'button' && (() => {
                const { label, url } = splitButtonForEditing(selectedBlock.text);
                return (
                  <div className="inspector-fields">
                    <label className="form-field">
                      <span className="form-label">Button Label</span>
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
                      <span className="form-label">Button URL</span>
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
                    <div className="inspector-serialized">
                      <span className="inspector-serialized__label">Stored value:</span>
                      <code className="inspector-serialized__code">
                        {selectedBlock.text}
                      </code>
                    </div>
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
                      <span className="form-label">Image URL (src)</span>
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
                      <span className="form-label">Alt Text (optional)</span>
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
                <div className="inspector-hint">
                  Divider blocks render a horizontal rule (
                  <code>&lt;div class=&quot;divider&quot;&gt;</code>) and have no
                  editable text fields.
                </div>
              )}

              {selectedBlock.type === 'rawHtml' && (
                <div className="inspector-fields">
                  <label className="form-field">
                    <span className="form-label">Raw HTML Markup</span>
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
            </div>
          )}
        </section>

        {/* Template Metadata Section */}
        <section className="inspector-section" aria-label="Template Metadata">
          <div className="inspector-section__header">
            <h3 className="inspector-section__title">Template Metadata</h3>
            {activeTemplate && (
              <code className="info-card__code" title={activeTemplate._id}>
                #{formatShortId(activeTemplate._id)}
              </code>
            )}
          </div>

          {!activeTemplate ? (
            <div className="inspector-empty">
              Select or create a template to edit metadata.
            </div>
          ) : (
            <div className="inspector-card inspector-fields">
              <label className="form-field">
                <span className="form-label">Name</span>
                <input
                  type="text"
                  className="form-input"
                  value={activeTemplate.name}
                  placeholder="Template name"
                  onChange={(event) =>
                    onUpdateTemplateMetadata({ name: event.target.value })
                  }
                  onBlur={() => {
                    if (activeTemplate.name.trim().length === 0) {
                      onUpdateTemplateMetadata({ name: 'Untitled Template' });
                    }
                  }}
                />
              </label>

              <label className="form-field">
                <span className="form-label">Description</span>
                <textarea
                  className="form-textarea"
                  rows={2}
                  value={activeTemplate.description}
                  placeholder="Short description of this template"
                  onChange={(event) =>
                    onUpdateTemplateMetadata({ description: event.target.value })
                  }
                />
              </label>

              <div className="inspector-two-col">
                <label className="form-field">
                  <span className="form-label">Status</span>
                  <select
                    className="form-input"
                    value={activeTemplate.status}
                    onChange={(event) =>
                      onUpdateTemplateMetadata({ status: event.target.value })
                    }
                  >
                    {statusOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  <span className="form-label">Category</span>
                  <input
                    type="text"
                    className="form-input"
                    value={categoryValue}
                    placeholder="marketing…"
                    onChange={(event) => handleCategoryChange(event.target.value)}
                  />
                </label>
              </div>

              <label className="form-field">
                <span className="form-label">Tags (comma-separated)</span>
                <input
                  type="text"
                  className="form-input"
                  value={isEditingTags ? tagsDraft : joinedTags}
                  placeholder="promo, holiday, newsletter"
                  onFocus={() => {
                    setIsEditingTags(true);
                    setTagsDraft(joinedTags);
                  }}
                  onChange={(event) => {
                    const val = event.target.value;
                    setTagsDraft(val);
                    commitTagsDraft(val);
                  }}
                  onBlur={() => {
                    setIsEditingTags(false);
                    setTagsDraft(joinedTags);
                  }}
                />
              </label>

              {templateTags.length > 0 && (
                <div className="info-card__tags">
                  {templateTags.map((tag, idx) => (
                    <span key={`${tag}-${idx}`} className="badge badge--tag">
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="inspector-meta-readonly">
                {activeTemplate.version?.$numberLong && (
                  <div className="info-card__row">
                    <span className="info-card__label">Version</span>
                    <span>v{activeTemplate.version.$numberLong}</span>
                  </div>
                )}
                {activeTemplate.updatedAt?.$date && (
                  <div className="info-card__row">
                    <span className="info-card__label">Updated</span>
                    <span title={activeTemplate.updatedAt.$date}>
                      {new Date(activeTemplate.updatedAt.$date).toLocaleString()}
                    </span>
                  </div>
                )}
                {extraMetadataEntries.map(([key, value]) => (
                  <div key={key} className="info-card__row">
                    <span className="info-card__label">{key}</span>
                    <span className="inspector-extra-val">
                      {typeof value === 'string' || typeof value === 'number'
                        ? String(value)
                        : JSON.stringify(value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
