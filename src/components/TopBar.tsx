import { useState } from 'react';
import type { EmailTemplate } from '../types/template';
import { hasBundledSample } from '../utils/sampleLayouts';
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
  onViewJson: () => void;
  onExportActive: () => void;
  onExportAll: () => void;
  onResetSamples: () => void;
  onRestoreActiveSample: () => void;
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
  onViewJson,
  onExportActive,
  onExportAll,
  onResetSamples,
  onRestoreActiveSample,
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
          <h1 className="topbar__title">Email Editor</h1>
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
            className="btn btn--ghost btn--sm history-btn"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo (Ctrl+Z outside text inputs)"
            aria-label="Undo"
          >
            ↶
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm history-btn"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo (Ctrl+Y or Ctrl+Shift+Z outside text inputs)"
            aria-label="Redo"
          >
            ↷
          </button>
        </div>

        <button
          type="button"
          className="btn btn--primary btn--sm"
          aria-label="New template"
          onClick={onOpenCreateModal}
        >
          <span>+ New<span className="topbar__new-label"> Template</span></span>
        </button>

        <button
          type="button"
          className="btn btn--secondary btn--sm"
          onClick={onExportActive}
          disabled={!activeTemplate}
        >
          Export JSON
        </button>

        <button
          type="button"
          className="btn btn--ghost btn--sm"
          popoverTarget="template-actions"
          aria-label="More template actions"
        >
          More <span aria-hidden="true">⌄</span>
        </button>
        <div
          id="template-actions"
          className="topbar__menu"
          popover="auto"
          onToggle={(event) => {
            if (!event.currentTarget.matches(':popover-open')) {
              setConfirmingReset(false);
            }
          }}
        >
          <button
            type="button"
            className="btn btn--ghost"
            popoverTarget="template-actions"
            popoverTargetAction="hide"
            onClick={onOpenImportModal}
          >
            Import JSON
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            popoverTarget="template-actions"
            popoverTargetAction="hide"
            onClick={onViewJson}
            disabled={!activeTemplate}
          >
            View JSON
          </button>
          <button
            type="button"
            className="btn btn--ghost"
            popoverTarget="template-actions"
            popoverTargetAction="hide"
            onClick={onExportAll}
            disabled={templates.length === 0}
          >
            Export all templates
          </button>
          {activeTemplate && hasBundledSample(activeTemplate._id) && (
            <button
              type="button"
              className="btn btn--ghost"
              popoverTarget="template-actions"
              popoverTargetAction="hide"
              onClick={onRestoreActiveSample}
            >
              Restore this sample
            </button>
          )}
          {confirmingReset ? (
            <div className="reset-confirm">
              <p>Replace local templates and edits with the original samples?</p>
              <button
                type="button"
                className="btn btn--danger btn--sm"
                popoverTarget="template-actions"
                popoverTargetAction="hide"
                onClick={handleConfirmReset}
              >
                Reset samples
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
              className="btn btn--ghost btn--danger-text"
              onClick={() => setConfirmingReset(true)}
            >
              Reset samples
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
