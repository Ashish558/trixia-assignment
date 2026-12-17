import { useEffect, useRef, useState } from 'react';
import type { UpdateTemplateMetadataInput } from '../hooks/useTemplateEditor';
import type { EmailTemplate } from '../types/template';

interface TemplateSettingsModalProps {
  activeTemplate: EmailTemplate;
  onClose: () => void;
  onUpdateTemplateMetadata: (patch: UpdateTemplateMetadataInput) => void;
}

const STANDARD_STATUSES = ['draft', 'active', 'published', 'archived'] as const;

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

export function TemplateSettingsModal({
  activeTemplate,
  onClose,
  onUpdateTemplateMetadata,
}: TemplateSettingsModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }, []);

  const [tagsDraft, setTagsDraft] = useState('');
  const [isEditingTags, setIsEditingTags] = useState(false);

  const joinedTags = readMetadataTags(activeTemplate.metadata).join(', ');
  const categoryValue =
    typeof activeTemplate.metadata.category === 'string' ? activeTemplate.metadata.category : '';
  const extraMetadataEntries = Object.entries(activeTemplate.metadata).filter(
    ([key]) => key !== 'category' && key !== 'tags',
  );
  const statusOptions: readonly string[] = STANDARD_STATUSES.some(
    (status) => status === activeTemplate.status,
  )
    ? STANDARD_STATUSES
    : [activeTemplate.status, ...STANDARD_STATUSES];

  const handleCategoryChange = (nextCategory: string) => {
    const nextMetadata: Record<string, unknown> = { ...activeTemplate.metadata };
    if (nextCategory.trim().length > 0) {
      nextMetadata.category = nextCategory;
    } else {
      delete nextMetadata.category;
    }
    onUpdateTemplateMetadata({ metadata: nextMetadata });
  };

  const commitTagsDraft = (rawValue: string) => {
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
    <dialog
      ref={dialogRef}
      className="modal-dialog template-settings-dialog"
      aria-labelledby="template-settings-title"
      onClose={onClose}
    >
      <header className="modal-header">
        <h2 id="template-settings-title">Template settings</h2>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          aria-label="Close template settings"
          onClick={() => dialogRef.current?.close()}
        >
          Close
        </button>
      </header>
      <div className="modal-form inspector-fields">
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

        <details className="inspector-meta-readonly inspector-disclosure">
          <summary>Template details</summary>
          <code className="info-card__code" title={activeTemplate._id}>{activeTemplate._id}</code>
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
        </details>
        <div className="modal-footer">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => dialogRef.current?.close()}
          >
            Done
          </button>
        </div>
      </div>
    </dialog>
  );
}
