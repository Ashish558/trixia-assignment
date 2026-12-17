import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { CreateTemplateInput } from '../hooks/useTemplateEditor';

export interface CreateTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (input: CreateTemplateInput) => void;
}

const STARTER_STYLE_PRESETS: Readonly<Record<string, { label: string; css: string }>> = {
  clean: {
    label: 'Clean Minimal',
    css: `body {
  background-color: #f8fafc;
  color: #1e293b;
  padding: 24px;
}
h1 {
  font-size: 24px;
  margin: 0 0 12px;
  color: #0f172a;
}
p {
  font-size: 15px;
  margin: 0 0 16px;
  color: #475569;
}
a.button {
  background-color: #2563eb;
  color: #ffffff;
  border-radius: 6px;
  padding: 10px 20px;
}`,
  },
  card: {
    label: 'Bold Accent',
    css: `body {
  background-color: #ffffff;
  color: #111827;
  padding: 24px;
}
h1 {
  font-size: 26px;
  margin: 0 0 12px;
  color: #111827;
}
p {
  font-size: 16px;
  margin: 0 0 18px;
  color: #374151;
}
a.button {
  background-color: #059669;
  color: #ffffff;
  border-radius: 9999px;
  padding: 12px 24px;
}`,
  },
  blank: {
    label: 'Blank (Fallback Defaults)',
    css: '',
  },
};

export function CreateTemplateModal({
  isOpen,
  onClose,
  onCreate,
}: CreateTemplateModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('marketing');
  const [tagsText, setTagsText] = useState('newsletter, promo');
  const [status, setStatus] = useState('draft');
  const [styles, setStyles] = useState(STARTER_STYLE_PRESETS.clean.css);
  const [startBlank, setStartBlank] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setName('');
    setDescription('');
    setCategory('marketing');
    setTagsText('newsletter, promo');
    setStatus('draft');
    setStyles(STARTER_STYLE_PRESETS.clean.css);
    setStartBlank(false);
    setError(null);

    const timer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Template name is required.');
      nameInputRef.current?.focus();
      return;
    }

    const tags = tagsText
      .split(',')
      .map((tag) => tag.trim())
      .filter((tag) => tag.length > 0);

    onCreate({
      name: name.trim(),
      description: description.trim(),
      category: category.trim(),
      tags,
      status,
      styles,
      startBlank,
    });
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-template-modal-title"
      >
        <div className="modal-header">
          <h2 id="create-template-modal-title">Create New Template</h2>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        <form className="modal-form" onSubmit={handleSubmit}>
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}

          <div className="form-grid">
            <label className="form-field form-field--full">
              <span className="form-label">Name *</span>
              <input
                ref={nameInputRef}
                type="text"
                className="form-input"
                placeholder="e.g. Spring Product Launch"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) {
                    setError(null);
                  }
                }}
              />
            </label>

            <label className="form-field form-field--full">
              <span className="form-label">Description</span>
              <input
                type="text"
                className="form-input"
                placeholder="Brief summary of this template"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Category</span>
              <input
                type="text"
                className="form-input"
                placeholder="marketing, transactional…"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Status</span>
              <select
                className="form-input"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="draft">draft</option>
                <option value="active">active</option>
                <option value="published">published</option>
                <option value="archived">archived</option>
              </select>
            </label>

            <label className="form-field form-field--full">
              <span className="form-label">Tags (comma-separated)</span>
              <input
                type="text"
                className="form-input"
                placeholder="promo, holiday, onboarding"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
              />
            </label>

            <label className="form-field">
              <span className="form-label">Starting content</span>
              <select
                className="form-input"
                value={startBlank ? 'blank' : 'starter'}
                onChange={(event) => setStartBlank(event.currentTarget.value === 'blank')}
              >
                <option value="starter">Starter blocks</option>
                <option value="blank">Blank template</option>
              </select>
            </label>

            <div className="form-field form-field--full">
              <div className="form-label-row">
                <label className="form-label" htmlFor="starter-styles-textarea">
                  Starter Styles (CSS)
                </label>
                <div className="preset-chips">
                  {Object.entries(STARTER_STYLE_PRESETS).map(([key, preset]) => (
                    <button
                      key={key}
                      type="button"
                      className="btn btn--ghost btn--xs"
                      onClick={() => setStyles(preset.css)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                id="starter-styles-textarea"
                className="form-textarea form-textarea--code"
                rows={6}
                value={styles}
                onChange={(e) => setStyles(e.target.value)}
                placeholder="Optional CSS rules for this template…"
              />
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary">
              Create Template
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
