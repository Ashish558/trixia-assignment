import { useMemo, useState } from 'react';
import type { CodeTab } from '../hooks/useTemplateEditor';
import type { EditorBlock, EmailTemplate, ViewportMode } from '../types/template';
import { buildPreviewSrcDoc, type HtmlSyncStatus } from '../utils/htmlCodec';

export interface PreviewPaneProps {
  template: EmailTemplate | null;
  blocks: readonly EditorBlock[];
  viewport: ViewportMode;
  failedImageUrls: ReadonlySet<string>;
  activeCodeTab: CodeTab;
  htmlDraft: string;
  cssDraft: string;
  syncStatus: HtmlSyncStatus;
  syncMessage: string | null;
  onViewportChange: (viewport: ViewportMode) => void;
  onCodeTabChange: (tab: CodeTab) => void;
  onHtmlDraftChange: (html: string) => void;
  onCssDraftChange: (css: string) => void;
  onDiscardHtmlDraft: () => void;
}

const SYNC_STATUS_LABEL: Readonly<Record<HtmlSyncStatus, string>> = {
  synced: 'Synced',
  pending: 'Pending',
  error: 'Error',
};

export function PreviewPane({
  template,
  blocks,
  viewport,
  failedImageUrls,
  activeCodeTab,
  htmlDraft,
  cssDraft,
  syncStatus,
  syncMessage,
  onViewportChange,
  onCodeTabChange,
  onHtmlDraftChange,
  onCssDraftChange,
  onDiscardHtmlDraft,
}: PreviewPaneProps) {
  const [isCodeCollapsed, setIsCodeCollapsed] = useState(false);

  const srcDoc = useMemo(() => {
    if (!template) {
      return '';
    }
    return buildPreviewSrcDoc({
      html: htmlDraft,
      styles: cssDraft,
      failedImageUrls,
      title: template.name,
    });
  }, [template, htmlDraft, cssDraft, failedImageUrls]);

  const activeFailedCount = useMemo(() => {
    let count = 0;
    for (const block of blocks) {
      if (block.type === 'image' && failedImageUrls.has(block.text.trim())) {
        count += 1;
      }
    }
    return count;
  }, [blocks, failedImageUrls]);

  return (
    <section className="pane pane--right" aria-label="Email Preview and Code Editor">
      <div className="pane__header">
        <div className="pane__title-group">
          <h2 className="pane__title">Live Preview</h2>
          {activeFailedCount > 0 && (
            <span
              className="badge badge--warn"
              title="Broken image URLs detected and replaced with SVG placeholders in preview"
            >
              {activeFailedCount} broken img placeholder
              {activeFailedCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="preview-header-controls">
          <div className="viewport-toggle" role="group" aria-label="Preview viewport">
            <button
              type="button"
              className={`viewport-toggle__btn ${
                viewport === 'desktop' ? 'is-active' : ''
              }`}
              aria-pressed={viewport === 'desktop'}
              onClick={() => onViewportChange('desktop')}
            >
              Desktop
            </button>
            <button
              type="button"
              className={`viewport-toggle__btn ${
                viewport === 'mobile' ? 'is-active' : ''
              }`}
              aria-pressed={viewport === 'mobile'}
              onClick={() => onViewportChange('mobile')}
            >
              Mobile
            </button>
          </div>

          <button
            type="button"
            className="btn btn--secondary btn--xs"
            onClick={() => setIsCodeCollapsed((prev) => !prev)}
            aria-expanded={!isCodeCollapsed}
            title={isCodeCollapsed ? 'Show HTML/CSS code tabs' : 'Collapse code tabs'}
          >
            {isCodeCollapsed ? 'Show Code' : 'Hide Code'}
          </button>
        </div>
      </div>

      <div className="preview-stage">
        {template ? (
          <div
            className={`preview-frame-wrap ${
              viewport === 'mobile' ? 'is-mobile' : 'is-desktop'
            }`}
          >
            <iframe
              className="preview-iframe"
              sandbox=""
              srcDoc={srcDoc}
              title={`Preview: ${template.name}`}
            />
          </div>
        ) : (
          <div className="empty-state">
            Select or create a template to render its sandboxed preview.
          </div>
        )}
      </div>

      {!isCodeCollapsed && (
        <section className="code-editor-panel" aria-label="HTML and CSS Code Editor">
          <div className="code-editor__header">
            <div className="code-tabs" role="tablist" aria-label="Code editor language">
              <button
                type="button"
                role="tab"
                aria-selected={activeCodeTab === 'html'}
                className={`code-tabs__btn ${
                  activeCodeTab === 'html' ? 'is-active' : ''
                }`}
                onClick={() => onCodeTabChange('html')}
              >
                HTML
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeCodeTab === 'css'}
                className={`code-tabs__btn ${
                  activeCodeTab === 'css' ? 'is-active' : ''
                }`}
                onClick={() => onCodeTabChange('css')}
              >
                CSS
              </button>
            </div>

            <div className="code-editor__status-group">
              <span
                className={`badge badge--sync is-${syncStatus}`}
                role="status"
                title={syncMessage ?? 'HTML and visual canvas blocks are synchronized'}
              >
                {SYNC_STATUS_LABEL[syncStatus]}
              </span>
              {syncStatus !== 'synced' && template && (
                <button
                  type="button"
                  className="btn btn--ghost btn--xs"
                  onClick={onDiscardHtmlDraft}
                  title="Discard unsynced HTML draft and restore from canvas blocks"
                >
                  Revert HTML
                </button>
              )}
            </div>
          </div>

          {template ? (
            <div className="code-editor__body">
              {activeCodeTab === 'html' ? (
                <>
                  <textarea
                    className="code-editor__textarea"
                    aria-label="HTML code editor"
                    value={htmlDraft}
                    onChange={(event) => onHtmlDraftChange(event.target.value)}
                    spellCheck={false}
                    placeholder="<h1>Heading</h1>&#10;<p>Paragraph...</p>"
                  />
                  {syncMessage && (
                    <div
                      className={`code-editor__notice is-${syncStatus}`}
                      role="status"
                    >
                      {syncMessage} — Canvas blocks remain unchanged until tags are
                      balanced.
                    </div>
                  )}
                </>
              ) : (
                <>
                  <textarea
                    className="code-editor__textarea"
                    aria-label="CSS code editor"
                    value={cssDraft}
                    onChange={(event) => onCssDraftChange(event.target.value)}
                    spellCheck={false}
                    placeholder="body { padding: 24px; }&#10;h1 { color: #0f172a; }"
                  />
                  <div className="code-editor__hint">
                    CSS is sanitized and scoped to the preview iframe.
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="code-editor__empty">
              Select or create a template to edit HTML and CSS.
            </div>
          )}
        </section>
      )}
    </section>
  );
}
