import { useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent, FormEvent } from 'react';
import type { EmailTemplate } from '../types/template';
import {
  analyzeImportCollisions,
  type ImportCollisionStrategy,
} from '../utils/jsonExport';
import { parseAndValidateTemplates } from '../utils/templateValidator';
import { formatShortId } from './TemplateSelector';

export interface ImportJsonModalProps {
  isOpen: boolean;
  existingTemplates: readonly EmailTemplate[];
  onClose: () => void;
  onImport: (
    incoming: readonly EmailTemplate[],
    strategy: ImportCollisionStrategy,
  ) => void;
}

export function ImportJsonModal({
  isOpen,
  existingTemplates,
  onClose,
  onImport,
}: ImportJsonModalProps) {
  const [jsonText, setJsonText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [strategy, setStrategy] = useState<ImportCollisionStrategy>('new-id');

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setJsonText('');
    setFileName(null);
    setFileError(null);
    setIsDraggingFile(false);
    setStrategy('new-id');

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  const validation = useMemo(() => {
    if (!jsonText.trim()) {
      return null;
    }
    return parseAndValidateTemplates(jsonText);
  }, [jsonText]);

  const collisionAnalysis = useMemo(() => {
    if (!validation || validation.templates.length === 0) {
      return null;
    }
    return analyzeImportCollisions(validation.templates, existingTemplates);
  }, [validation, existingTemplates]);

  const collidingIdSet = useMemo(
    () => new Set(collisionAnalysis?.collidingIds ?? []),
    [collisionAnalysis],
  );

  const importableCount = useMemo(() => {
    if (!validation) {
      return 0;
    }
    if (strategy !== 'skip') {
      return validation.templates.length;
    }
    const existingIds = new Set(existingTemplates.map((t) => t._id));
    const seen = new Set<string>();
    let count = 0;
    for (const tpl of validation.templates) {
      if (!existingIds.has(tpl._id) && !seen.has(tpl._id)) {
        seen.add(tpl._id);
        count += 1;
      }
    }
    return count;
  }, [validation, strategy, existingTemplates]);

  if (!isOpen) {
    return null;
  }

  const readFileObject = async (file: File) => {
    setFileError(null);
    try {
      const content = await file.text();
      setFileName(file.name);
      setJsonText(content);
    } catch {
      setFileError(`Could not read "${file.name}".`);
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void readFileObject(file);
    }
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDraggingFile(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void readFileObject(file);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validation || validation.templates.length === 0 || importableCount === 0) {
      textareaRef.current?.focus();
      return;
    }
    onImport(validation.templates, strategy);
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
        className="modal-dialog modal-dialog--wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-json-modal-title"
      >
        <div className="modal-header">
          <h2 id="import-json-modal-title">Import Templates (JSON)</h2>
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
          <div
            className={`import-dropzone ${isDraggingFile ? 'is-dragover' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="sr-only"
              onChange={handleFileChange}
            />
            <div className="import-dropzone__text">
              <strong>Upload a .json file</strong> or drag &amp; drop it here
              {fileName && (
                <span className="badge badge--tag">Loaded: {fileName}</span>
              )}
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose File
            </button>
          </div>

          {fileError && (
            <div className="form-error" role="alert">
              {fileError}
            </div>
          )}

          <label className="form-field">
            <span className="form-label">
              Or paste JSON (single template object or array of templates)
            </span>
            <textarea
              ref={textareaRef}
              className="form-textarea form-textarea--code"
              rows={8}
              value={jsonText}
              onChange={(event) => {
                setJsonText(event.target.value);
                if (fileName) {
                  setFileName(null);
                }
              }}
              placeholder='{"_id": "...", "name": "My Template", "blocks": [...], "styles": "..."}'
            />
          </label>

          {validation && (
            <div className="import-results">
              {validation.errors.length > 0 && (
                <div className="form-error" role="alert">
                  {validation.errors.map((err, idx) => (
                    <div key={idx}>{err}</div>
                  ))}
                </div>
              )}

              {validation.warnings.length > 0 && (
                <div className="import-warnings">
                  <strong>
                    Validation normalized {validation.warnings.length} item(s):
                  </strong>
                  <ul>
                    {validation.warnings.slice(0, 6).map((warn, idx) => (
                      <li key={idx}>{warn}</li>
                    ))}
                    {validation.warnings.length > 6 && (
                      <li>…and {validation.warnings.length - 6} more warning(s).</li>
                    )}
                  </ul>
                </div>
              )}

              {validation.templates.length > 0 && (
                <div className="import-preview">
                  <div className="import-preview__header">
                    <strong>
                      Ready to import {validation.templates.length} template
                      {validation.templates.length === 1 ? '' : 's'}
                    </strong>
                    {collisionAnalysis && collisionAnalysis.totalCollisions > 0 && (
                      <span className="badge badge--warn">
                        {collisionAnalysis.totalCollisions} ID collision
                        {collisionAnalysis.totalCollisions === 1 ? '' : 's'}
                      </span>
                    )}
                  </div>

                  <ul className="import-preview__list">
                    {validation.templates.map((tpl, idx) => {
                      const collides = collidingIdSet.has(tpl._id);
                      return (
                        <li key={`${tpl._id}-${idx}`} className="import-preview__item">
                          <span className="import-preview__name">{tpl.name}</span>
                          <span className="import-preview__pills">
                            <span className="badge badge--status">{tpl.status}</span>
                            <span className="badge badge--muted">
                              {tpl.blocks.length} blocks
                            </span>
                            <span
                              className={`badge badge--id ${
                                collides ? 'is-disambiguated' : ''
                              }`}
                              title={tpl._id}
                            >
                              #{formatShortId(tpl._id)}
                              {collides ? ' (exists)' : ''}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  {collisionAnalysis && collisionAnalysis.totalCollisions > 0 && (
                    <fieldset className="import-collision-box">
                      <legend>ID Collision Handling</legend>
                      <label className="import-radio">
                        <input
                          type="radio"
                          name="collision-strategy"
                          value="new-id"
                          checked={strategy === 'new-id'}
                          onChange={() => setStrategy('new-id')}
                        />
                        <span>
                          <strong>Keep both (assign new IDs)</strong> — preserves
                          existing templates and generates new IDs for colliding imports.
                        </span>
                      </label>
                      <label className="import-radio">
                        <input
                          type="radio"
                          name="collision-strategy"
                          value="overwrite"
                          checked={strategy === 'overwrite'}
                          onChange={() => setStrategy('overwrite')}
                        />
                        <span>
                          <strong>Overwrite existing</strong> — replaces templates that
                          have matching IDs.
                        </span>
                      </label>
                      <label className="import-radio">
                        <input
                          type="radio"
                          name="collision-strategy"
                          value="skip"
                          checked={strategy === 'skip'}
                          onChange={() => setStrategy('skip')}
                        />
                        <span>
                          <strong>Skip duplicates</strong> — imports only templates with
                          non-colliding IDs.
                        </span>
                      </label>
                    </fieldset>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn btn--secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={
                !validation ||
                validation.templates.length === 0 ||
                importableCount === 0
              }
            >
              Import {importableCount > 0 ? importableCount : ''} Template
              {importableCount === 1 ? '' : 's'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
