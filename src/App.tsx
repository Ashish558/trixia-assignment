import { useCallback, useEffect, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { BlockCanvas } from './components/BlockCanvas';
import { BlockSettings } from './components/BlockSettings';
import { ComponentPalette } from './components/ComponentPalette';
import { CreateTemplateModal } from './components/CreateTemplateModal';
import { ImportJsonModal } from './components/ImportJsonModal';
import { JsonExportDialog } from './components/JsonExportDialog';
import { PreviewPane } from './components/PreviewPane';
import { TemplateSettingsModal } from './components/TemplateSettingsModal';
import { TopBar } from './components/TopBar';
import { useTemplateEditor } from './hooks/useTemplateEditor';
import type { BlockType, EditorBlock } from './types/template';
import { getPaletteBlockDefinition } from './utils/blockDefaults';
import {
  buildAllExportFilename,
  buildSingleExportFilename,
  downloadJsonFile,
  exportAllTemplatesJson,
  exportSingleTemplateJson,
} from './utils/jsonExport';

type ActiveDragItem =
  | { kind: 'palette'; blockType: BlockType }
  | { kind: 'canvas-block'; block: EditorBlock };

const canvasCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  if (pointerCollisions.length > 0) {
    const blockCollisions = pointerCollisions.filter(
      (collision) => collision.id !== 'canvas-dropzone',
    );
    if (blockCollisions.length > 0) {
      return blockCollisions;
    }
    return pointerCollisions;
  }
  return args.pointerCoordinates ? [] : closestCenter(args);
};

export function App() {
  const {
    templates,
    activeTemplateId,
    activeTemplate,
    activeBlocks,
    selectedBlockId,
    selectedBlock,
    activeCodeTab,
    htmlDraft,
    cssDraft,
    syncStatus,
    syncMessage,
    canUndo,
    canRedo,
    failedImageUrls,
    viewport,
    searchQuery,
    storageNotice,
    selectTemplate,
    setSelectedBlockId,
    setActiveCodeTab,
    setHtmlDraft,
    setCssDraft,
    discardHtmlDraft,
    undo,
    redo,
    createTemplate,
    resetSampleTemplates,
    restoreActiveSample,
    setViewport,
    setSearchQuery,
    reportFailedImageUrl,
    clearFailedImageUrl,
    addBlock,
    updateBlock,
    duplicateBlock,
    deleteBlock,
    moveBlock,
    updateTemplateMetadata,
    importTemplates,
    notify,
    dismissStorageNotice,
  } = useTemplateEditor();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [jsonExport, setJsonExport] = useState<{ filename: string; json: string } | null>(null);
  const [isTemplateSettingsOpen, setIsTemplateSettingsOpen] = useState(false);
  const [isPaletteOpen, setIsPaletteOpen] = useState(false);
  const [workspaceView, setWorkspaceView] = useState<'edit' | 'preview'>('edit');
  const [activeDrag, setActiveDrag] = useState<ActiveDragItem | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const selectedBlockIndex = selectedBlock
    ? activeBlocks.findIndex((b) => b.id === selectedBlock.id)
    : -1;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) {
        return;
      }
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName.toLowerCase();
      if (
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        target?.isContentEditable
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        if (canUndo) {
          event.preventDefault();
          undo();
        }
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        if (canRedo) {
          event.preventDefault();
          redo();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [canUndo, canRedo, undo, redo]);

  const handleDragStart = useCallback((event: DragStartEvent) => {
    const data = event.active.data.current;
    if (data?.kind === 'palette' && data.blockType) {
      setActiveDrag({
        kind: 'palette',
        blockType: data.blockType as BlockType,
      });
    } else if (data?.kind === 'canvas-block' && data.block) {
      setActiveDrag({
        kind: 'canvas-block',
        block: data.block as EditorBlock,
      });
    }
  }, []);

  const handleDragOver = useCallback((event: DragOverEvent) => {
    setOverId(event.over ? String(event.over.id) : null);
  }, []);

  const handleDragCancel = useCallback(() => {
    setActiveDrag(null);
    setOverId(null);
  }, []);

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const dragged = activeDrag;
      setActiveDrag(null);
      setOverId(null);

      if (!event.over || !dragged) {
        return;
      }

      const targetId = String(event.over.id);

      if (dragged.kind === 'palette') {
        if (targetId === 'canvas-dropzone') {
          addBlock(dragged.blockType);
          return;
        }
        const targetIndex = activeBlocks.findIndex((b) => b.id === targetId);
        addBlock(
          dragged.blockType,
          targetIndex === -1 ? activeBlocks.length : targetIndex,
        );
        return;
      }

      const activeId = String(event.active.id);
      const fromIndex = activeBlocks.findIndex((b) => b.id === activeId);
      if (fromIndex === -1) {
        return;
      }
      const toIndex =
        targetId === 'canvas-dropzone'
          ? activeBlocks.length - 1
          : activeBlocks.findIndex((b) => b.id === targetId);
      if (toIndex !== -1 && fromIndex !== toIndex) {
        moveBlock(fromIndex, toIndex);
      }
    },
    [activeDrag, activeBlocks, addBlock, moveBlock],
  );

  const handleExportActive = useCallback(() => {
    if (!activeTemplate) {
      return;
    }
    const json = exportSingleTemplateJson(activeTemplate, activeBlocks);
    const filename = buildSingleExportFilename(activeTemplate);
    downloadJsonFile(json, filename);
    notify(`Exported "${activeTemplate.name}" to ${filename}.`);
  }, [activeTemplate, activeBlocks, notify]);

  const handleExportAll = useCallback(() => {
    if (templates.length === 0) {
      return;
    }
    const json = exportAllTemplatesJson(templates, activeTemplateId, activeBlocks);
    const filename = buildAllExportFilename();
    downloadJsonFile(json, filename);
    notify(`Exported all ${templates.length} templates to ${filename}.`);
  }, [templates, activeTemplateId, activeBlocks, notify]);

  return (
    <div className="app-shell">
      <TopBar
        templates={templates}
        activeTemplate={activeTemplate}
        searchQuery={searchQuery}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={undo}
        onRedo={redo}
        onSearchQueryChange={setSearchQuery}
        onSelectTemplate={selectTemplate}
        onOpenCreateModal={() => setIsCreateModalOpen(true)}
        onOpenImportModal={() => setIsImportModalOpen(true)}
        onViewJson={() => {
          if (activeTemplate) {
            setJsonExport({
              filename: buildSingleExportFilename(activeTemplate),
              json: exportSingleTemplateJson(activeTemplate, activeBlocks),
            });
          }
        }}
        onExportActive={handleExportActive}
        onExportAll={handleExportAll}
        onResetSamples={resetSampleTemplates}
        onRestoreActiveSample={restoreActiveSample}
      />

      {storageNotice && (
        <div className="notice-banner" role="status">
          <span>{storageNotice}</span>
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={dismissStorageNotice}
            aria-label="Dismiss notification"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="workspace-switch" role="group" aria-label="Workspace view">
        <button
          type="button"
          className="btn btn--ghost"
          aria-pressed={workspaceView === 'edit'}
          onClick={() => setWorkspaceView('edit')}
        >
          Edit
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          aria-pressed={workspaceView === 'preview'}
          onClick={() => setWorkspaceView('preview')}
        >
          Preview
        </button>
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={canvasCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragCancel={handleDragCancel}
        onDragEnd={handleDragEnd}
      >
        <div className="workspace-grid" data-view={workspaceView}>
          <BlockCanvas
            activeTemplate={activeTemplate}
            blocks={activeBlocks}
            selectedBlockId={selectedBlockId}
            failedImageUrls={failedImageUrls}
            isDraggingFromPalette={activeDrag?.kind === 'palette'}
            overId={overId}
            isPaletteOpen={isPaletteOpen && Boolean(activeTemplate)}
            onTogglePalette={() => setIsPaletteOpen((open) => !open)}
            onOpenTemplateSettings={() => setIsTemplateSettingsOpen(true)}
            palette={
              <ComponentPalette
                disabled={!activeTemplate}
                onAddBlock={(type) => addBlock(type)}
              />
            }
            blockSettings={selectedBlock && (
              <BlockSettings
                selectedBlock={selectedBlock}
                selectedBlockIndex={selectedBlockIndex}
                totalBlocks={activeBlocks.length}
                failedImageUrls={failedImageUrls}
                onUpdateBlock={updateBlock}
                onDuplicateBlock={duplicateBlock}
                onDeleteBlock={deleteBlock}
                onMoveBlock={moveBlock}
                onRetryImage={clearFailedImageUrl}
              />
            )}
            onSelectBlock={(id) => setSelectedBlockId(id === selectedBlockId ? null : id)}
            onImageError={reportFailedImageUrl}
            onRetryImage={clearFailedImageUrl}
          />

          <PreviewPane
            template={activeTemplate}
            blocks={activeBlocks}
            viewport={viewport}
            failedImageUrls={failedImageUrls}
            activeCodeTab={activeCodeTab}
            htmlDraft={htmlDraft}
            cssDraft={cssDraft}
            syncStatus={syncStatus}
            syncMessage={syncMessage}
            onViewportChange={setViewport}
            onCodeTabChange={setActiveCodeTab}
            onHtmlDraftChange={setHtmlDraft}
            onCssDraftChange={setCssDraft}
            onDiscardHtmlDraft={discardHtmlDraft}
          />
        </div>

        <DragOverlay dropAnimation={null}>
          {activeDrag?.kind === 'palette' ? (
            <div className="drag-overlay-chip">
              <span className="badge badge--type">{activeDrag.blockType}</span>
              <span>
                Add {getPaletteBlockDefinition(activeDrag.blockType).label}
              </span>
            </div>
          ) : activeDrag?.kind === 'canvas-block' ? (
            <div className="drag-overlay-chip">
              <span className="badge badge--type">{activeDrag.block.type}</span>
              <span className="drag-overlay-chip__preview">
                {activeDrag.block.text || '(Block)'}
              </span>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {isTemplateSettingsOpen && activeTemplate && (
        <TemplateSettingsModal
          key={activeTemplate._id}
          activeTemplate={activeTemplate}
          onClose={() => setIsTemplateSettingsOpen(false)}
          onUpdateTemplateMetadata={updateTemplateMetadata}
        />
      )}

      <CreateTemplateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={createTemplate}
      />

      <ImportJsonModal
        isOpen={isImportModalOpen}
        existingTemplates={templates}
        onClose={() => setIsImportModalOpen(false)}
        onImport={importTemplates}
      />
      {jsonExport && (
        <JsonExportDialog {...jsonExport} onClose={() => setJsonExport(null)} />
      )}
    </div>
  );
}

export default App;
