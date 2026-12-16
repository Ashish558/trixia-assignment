import { useState } from 'react';
import type { EmailTemplate } from '../types/template';
import { TemplateSelector } from './TemplateSelector';

export interface TopBarProps {
  templates: readonly EmailTemplate[];
  activeTemplate: EmailTemplate | null;
  searchQuery: string;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSearchQueryChange: (query: string) => void;
  onSelectTemplate: (templateId: string) => void;
  onOpenCreateModal: () => void;
  onOpenImportModal: () => void;
  onExportActive: () => void;
  onExportAll: () => void;
  onResetSamples: () => void;
}

export function TopBar({
  templates,
  activeTemplate,
  searchQuery,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onSearchQueryChange,
  onSelectTemplate,
  onOpenCreateModal,
  onOpenImportModal,
  onExportActive,
  onExportAll,
  onResetSamples,
}: TopBarProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  const handleConfirmReset = () => {
    onResetSamples();
    setConfirmingReset(false);
  };

  return (
    <header className="topbar">
      <div className="topbar__brand">
        <span className="topbar__logo" aria-hidden="true">
          ✉
        </span>
        <div>
          <h1 className="topbar__title">Email Template Editor</h1>
        </div>
      </div>

      <div className="topbar__center">
        <TemplateSelector
          templates={templates}
          activeTemplate={activeTemplate}
          searchQuery={searchQuery}
          onSearchQueryChange={onSearchQueryChange}
          onSelectTemplate={onSelectTemplate}
        />
      </div>

      <div className="topbar__actions">
        <div className="history-btn-group" role="group" aria-label="History">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z outside text inputs)"
            aria-label="Undo"
          >
            ↶ Undo
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y or Ctrl+Shift+Z outside text inputs)"
            aria-label="Redo"
          >
            ↷ Redo
          </button>
        </div>

        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={onOpenCreateModal}
        >
          + New Template
        </button>

        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={onOpenImportModal}
          title="Import template JSON file or pasted JSON"
        >
          Import JSON
        </button>

        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={!activeTemplate}
          onClick={onExportActive}
          title="Export active template as JSON"
        >
          Export JSON
        </button>

        <button
          type="button"
          className="btn btn--secondary btn--sm"
          disabled={templates.length === 0}
          onClick={onExportAll}
          title="Export all templates as a JSON array"
        >
          Export All
        </button>

        {confirmingReset ? (
          <div className="reset-confirm">
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={handleConfirmReset}
            >
              Confirm Reset
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setConfirmingReset(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => setConfirmingReset(true)}
            title="Restore bundled sample templates"
          >
            Reset Samples
          </button>
        )}
      </div>
    </header>
  );
}
