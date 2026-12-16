import { useEffect, useMemo, useRef, useState } from 'react';
import type { EmailTemplate } from '../types/template';

export interface TemplateSelectorProps {
  templates: readonly EmailTemplate[];
  activeTemplate: EmailTemplate | null;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onSelectTemplate: (templateId: string) => void;
}

export function formatShortId(id: string): string {
  if (id.length <= 8) {
    return id;
  }
  return id.slice(-6);
}

function getSearchableMetadataText(template: EmailTemplate): string {
  const category =
    typeof template.metadata?.category === 'string' ? template.metadata.category : '';
  const tags = Array.isArray(template.metadata?.tags)
    ? template.metadata.tags.filter((t): t is string => typeof t === 'string').join(' ')
    : '';
  return `${category} ${tags}`.toLowerCase();
}

export function TemplateSelector({
  templates,
  activeTemplate,
  searchQuery,
  onSearchQueryChange,
  onSelectTemplate,
}: TemplateSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const duplicateNameCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tpl of templates) {
      counts.set(tpl.name, (counts.get(tpl.name) ?? 0) + 1);
    }
    return counts;
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return templates;
    }
    return templates.filter((tpl) => {
      const versionStr = tpl.version?.$numberLong ?? '';
      return (
        tpl.name.toLowerCase().includes(q) ||
        tpl.description.toLowerCase().includes(q) ||
        tpl.status.toLowerCase().includes(q) ||
        tpl._id.toLowerCase().includes(q) ||
        versionStr.toLowerCase().includes(q) ||
        getSearchableMetadataText(tpl).includes(q)
      );
    });
  }, [templates, searchQuery]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    searchInputRef.current?.focus();

    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleSelect = (templateId: string) => {
    onSelectTemplate(templateId);
    setIsOpen(false);
  };

  return (
    <div className="template-selector" ref={containerRef}>
      <button
        type="button"
        className="template-selector__trigger"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        {activeTemplate ? (
          <span className="template-selector__trigger-content">
            <span className="template-selector__name">{activeTemplate.name}</span>
            <span className="template-selector__meta-pills">
              <span className="badge badge--status">{activeTemplate.status}</span>
              {activeTemplate.version?.$numberLong && (
                <span className="badge badge--version">
                  v{activeTemplate.version.$numberLong}
                </span>
              )}
              <span className="badge badge--id">
                #{formatShortId(activeTemplate._id)}
              </span>
            </span>
          </span>
        ) : (
          <span className="template-selector__placeholder">Select a template…</span>
        )}
        <span className="template-selector__chevron" aria-hidden="true">
          ▾
        </span>
      </button>

      {isOpen && (
        <div className="template-selector__dropdown">
          <div className="template-selector__search-wrap">
            <input
              ref={searchInputRef}
              type="search"
              className="template-selector__search"
              placeholder="Search by name, status, tag, or _id…"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              aria-label="Search templates"
            />
            <span className="template-selector__count">
              {filteredTemplates.length}/{templates.length}
            </span>
          </div>

          <ul
            className="template-selector__list"
            role="listbox"
            aria-label="Email templates"
          >
            {filteredTemplates.length === 0 ? (
              <li className="template-selector__empty">
                No templates match &ldquo;{searchQuery}&rdquo;.
              </li>
            ) : (
              filteredTemplates.map((tpl) => {
                const isSelected = tpl._id === activeTemplate?._id;
                const isDuplicateName = (duplicateNameCounts.get(tpl.name) ?? 0) > 1;
                return (
                  <li key={tpl._id} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      className={`template-selector__option ${
                        isSelected ? 'is-selected' : ''
                      }`}
                      onClick={() => handleSelect(tpl._id)}
                    >
                      <div className="template-selector__option-top">
                        <span className="template-selector__option-name">
                          {tpl.name}
                        </span>
                        <span className="template-selector__meta-pills">
                          <span className="badge badge--status">{tpl.status}</span>
                          {tpl.version?.$numberLong && (
                            <span className="badge badge--version">
                              v{tpl.version.$numberLong}
                            </span>
                          )}
                          <span
                            className={`badge badge--id ${
                              isDuplicateName ? 'is-disambiguated' : ''
                            }`}
                            title={`Template ID: ${tpl._id}`}
                          >
                            #{formatShortId(tpl._id)}
                          </span>
                        </span>
                      </div>
                      {tpl.description && (
                        <div className="template-selector__option-desc">
                          {tpl.description}
                        </div>
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
