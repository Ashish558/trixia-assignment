import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import type {
  BlockType,
  BlockUpdate,
  EditorBlock,
  EmailTemplate,
  SerializedBlock,
  ViewportMode,
} from '../types/template';
import { createEditorBlock } from '../utils/blockDefaults';
import { normalizeButtonAppearance } from '../utils/buttonAppearance';
import {
  blocksToHtml,
  checkHtmlBalance,
  htmlToBlocks,
  type HtmlSyncStatus,
} from '../utils/htmlCodec';
import {
  resolveImportTemplates,
  type ImportCollisionStrategy,
  type ImportResolutionResult,
} from '../utils/jsonExport';
import {
  getSeedTemplates,
  loadActiveState,
  loadTemplatesWithMeta,
  loadUiPrefs,
  resetTemplatesToSeed,
  saveActiveState,
  saveTemplates,
  saveUiPrefs,
} from '../utils/storage';
import {
  generateFallbackId,
  stripBlockIds,
  toEditorBlocks,
} from '../utils/templateValidator';
import { normalizeTextAppearance, supportsTextAppearance } from '../utils/textAppearance';
import { replaceSampleBlockImage, replaceSampleHtmlImages, replaceSampleImages } from '../utils/sampleImages';

export interface CreateTemplateInput {
  name: string;
  description: string;
  category?: string;
  tags?: string[];
  status: string;
  styles: string;
  startBlank?: boolean;
}

export interface UpdateTemplateMetadataInput {
  name?: string;
  description?: string;
  status?: string;
  metadata?: Record<string, unknown>;
}

export type CodeTab = 'html' | 'css';

export interface TemplateSnapshot {
  blocks: EditorBlock[];
  styles: string;
  name: string;
  description: string;
  status: string;
  metadata: Record<string, unknown>;
}

interface TemplateHistory {
  past: TemplateSnapshot[];
  future: TemplateSnapshot[];
}

const MAX_HISTORY_ENTRIES = 50;
const COALESCE_WINDOW_MS = 800;

export interface UseTemplateEditorReturn {
  templates: EmailTemplate[];
  activeTemplateId: string | null;
  activeTemplate: EmailTemplate | null;
  activeBlocks: EditorBlock[];
  selectedBlockId: string | null;
  selectedBlock: EditorBlock | null;
  activeCodeTab: CodeTab;
  htmlDraft: string;
  cssDraft: string;
  syncStatus: HtmlSyncStatus;
  syncMessage: string | null;
  canUndo: boolean;
  canRedo: boolean;
  failedImageUrls: ReadonlySet<string>;
  viewport: ViewportMode;
  searchQuery: string;
  storageNotice: string | null;
  selectTemplate: (templateId: string) => void;
  setSelectedBlockId: (blockId: string | null) => void;
  setActiveCodeTab: (tab: CodeTab) => void;
  setHtmlDraft: (nextHtml: string) => void;
  setCssDraft: (nextCss: string) => void;
  discardHtmlDraft: () => void;
  undo: () => void;
  redo: () => void;
  createTemplate: (input: CreateTemplateInput) => EmailTemplate;
  resetSampleTemplates: () => void;
  restoreActiveSample: () => void;
  setViewport: (viewport: ViewportMode) => void;
  setSearchQuery: (query: string) => void;
  reportFailedImageUrl: (url: string) => void;
  clearFailedImageUrl: (url: string) => void;
  updateActiveBlocks: (nextBlocks: EditorBlock[]) => void;
  addBlock: (type: BlockType, insertIndex?: number) => EditorBlock | null;
  updateBlock: (blockId: string, patch: BlockUpdate) => void;
  duplicateBlock: (blockId: string) => EditorBlock | null;
  deleteBlock: (blockId: string) => void;
  moveBlock: (fromIndex: number, toIndex: number) => void;
  updateTemplateMetadata: (patch: UpdateTemplateMetadataInput) => void;
  importTemplates: (
    incoming: readonly EmailTemplate[],
    strategy: ImportCollisionStrategy,
  ) => ImportResolutionResult;
  notify: (message: string) => void;
  dismissStorageNotice: () => void;
}

function resolveInitialTemplateId(
  templates: readonly EmailTemplate[],
  savedTemplateId: string | null,
): string | null {
  if (
    savedTemplateId &&
    templates.some((template) => template._id === savedTemplateId)
  ) {
    return savedTemplateId;
  }
  return templates[0]?._id ?? null;
}

function buildStarterBlocks(name: string, description: string): SerializedBlock[] {
  return [
    {
      type: 'header',
      text: name.trim() || 'Untitled Template',
    },
    {
      type: 'paragraph',
      text:
        description.trim() ||
        'Write your email introduction here and customize the blocks below.',
    },
    {
      type: 'button',
      text: 'Learn More|https://example.com',
    },
  ];
}

function cloneMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  try {
    return JSON.parse(JSON.stringify(metadata)) as Record<string, unknown>;
  } catch {
    return { ...metadata };
  }
}

function createSnapshot(
  template: EmailTemplate,
  blocks: readonly EditorBlock[],
): TemplateSnapshot {
  return {
    blocks: blocks.map((block) => ({ ...block })),
    styles: template.styles,
    name: template.name,
    description: template.description,
    status: template.status,
    metadata: cloneMetadata(template.metadata),
  };
}

export function useTemplateEditor(): UseTemplateEditorReturn {
  const [initialLoad] = useState(() => {
    const loadedTemplates = loadTemplatesWithMeta();
    const savedActive = loadActiveState();
    const savedPrefs = loadUiPrefs();
    const initialTemplateId = resolveInitialTemplateId(
      loadedTemplates.templates,
      savedActive.activeTemplateId,
    );
    const initialTemplate =
      loadedTemplates.templates.find((t) => t._id === initialTemplateId) ?? null;
    const initialBlocks = initialTemplate
      ? toEditorBlocks(initialTemplate.blocks)
      : [];

    return {
      templates: loadedTemplates.templates,
      activeTemplateId: initialTemplateId,
      activeBlocks: initialBlocks,
      selectedBlockId:
        savedActive.selectedBlockId &&
        initialBlocks.some((b) => b.id === savedActive.selectedBlockId)
          ? savedActive.selectedBlockId
          : null,
      activeCodeTab: (savedActive.activeCodeTab ?? 'html') as CodeTab,
      htmlDraft: initialTemplate ? blocksToHtml(initialBlocks) : '',
      cssDraft: initialTemplate?.styles ?? '',
      viewport: savedPrefs.viewport,
      searchQuery: savedPrefs.searchQuery ?? '',
      storageNotice: loadedTemplates.recoveredFromCorruption
        ? 'Corrupt local template data was detected and restored from bundled sample templates.'
        : null,
    };
  });

  const [templates, setTemplates] = useState<EmailTemplate[]>(initialLoad.templates);
  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(
    initialLoad.activeTemplateId,
  );
  const [activeBlocks, setActiveBlocks] = useState<EditorBlock[]>(
    initialLoad.activeBlocks,
  );
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    initialLoad.selectedBlockId,
  );
  const [activeCodeTab, setActiveCodeTabState] = useState<CodeTab>(
    initialLoad.activeCodeTab,
  );
  const [htmlDraft, setHtmlDraftState] = useState<string>(initialLoad.htmlDraft);
  const [cssDraft, setCssDraftState] = useState<string>(initialLoad.cssDraft);
  const [syncStatus, setSyncStatus] = useState<HtmlSyncStatus>('synced');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [historyById, setHistoryById] = useState<Record<string, TemplateHistory>>(
    {},
  );
  const [failedImageUrls, setFailedImageUrls] = useState<Set<string>>(
    () => new Set<string>(),
  );
  const [viewport, setViewportState] = useState<ViewportMode>(initialLoad.viewport);
  const [searchQuery, setSearchQueryState] = useState<string>(initialLoad.searchQuery);
  const [storageNotice, setStorageNotice] = useState<string | null>(
    initialLoad.storageNotice,
  );

  const lastCoalesceRef = useRef<{
    templateId: string;
    key: string;
    timestamp: number;
  } | null>(null);

  const activeTemplate = useMemo(
    () => templates.find((t) => t._id === activeTemplateId) ?? null,
    [templates, activeTemplateId],
  );

  const selectedBlock = useMemo(
    () => activeBlocks.find((b) => b.id === selectedBlockId) ?? null,
    [activeBlocks, selectedBlockId],
  );

  const activeHistory = activeTemplateId ? historyById[activeTemplateId] : undefined;
  const canUndo = Boolean(activeHistory && activeHistory.past.length > 0);
  const canRedo = Boolean(activeHistory && activeHistory.future.length > 0);

  // Sync templates list to localStorage
  useEffect(() => {
    saveTemplates(templates);
  }, [templates]);

  // Sync active selection state to localStorage
  useEffect(() => {
    saveActiveState({
      activeTemplateId,
      selectedBlockId,
      activeCodeTab,
    });
  }, [activeTemplateId, selectedBlockId, activeCodeTab]);

  // Sync UI preferences to localStorage
  useEffect(() => {
    saveUiPrefs({
      viewport,
      searchQuery,
    });
  }, [viewport, searchQuery]);

  const recordHistory = useCallback(
    (templateId: string, beforeSnapshot: TemplateSnapshot, coalesceKey?: string) => {
      const now = Date.now();
      if (coalesceKey) {
        const prev = lastCoalesceRef.current;
        if (
          prev &&
          prev.templateId === templateId &&
          prev.key === coalesceKey &&
          now - prev.timestamp < COALESCE_WINDOW_MS
        ) {
          lastCoalesceRef.current = { templateId, key: coalesceKey, timestamp: now };
          return;
        }
        lastCoalesceRef.current = { templateId, key: coalesceKey, timestamp: now };
      } else {
        lastCoalesceRef.current = null;
      }

      setHistoryById((prev) => {
        const current = prev[templateId] ?? { past: [], future: [] };
        const nextPast = [...current.past, beforeSnapshot].slice(
          -MAX_HISTORY_ENTRIES,
        );
        return {
          ...prev,
          [templateId]: {
            past: nextPast,
            future: [],
          },
        };
      });
    },
    [],
  );

  const applyTemplateDraftReset = useCallback(
    (template: EmailTemplate | null, blocks: readonly EditorBlock[]) => {
      setHtmlDraftState(template ? blocksToHtml(blocks) : '');
      setCssDraftState(template ? template.styles : '');
      setSyncStatus('synced');
      setSyncMessage(null);
      lastCoalesceRef.current = null;
    },
    [],
  );

  const selectTemplate = useCallback(
    (templateId: string) => {
      const target = templates.find((t) => t._id === templateId);
      if (!target) {
        return;
      }
      const nextBlocks = toEditorBlocks(target.blocks);
      setActiveTemplateId(target._id);
      setActiveBlocks(nextBlocks);
      setSelectedBlockId(null);
      applyTemplateDraftReset(target, nextBlocks);
    },
    [templates, applyTemplateDraftReset],
  );

  const commitBlocksToTemplate = useCallback(
    (
      templateId: string,
      nextBlocks: EditorBlock[],
      options?: { syncHtmlDraft?: boolean },
    ) => {
      setActiveBlocks(nextBlocks);
      if (options?.syncHtmlDraft !== false) {
        setHtmlDraftState(blocksToHtml(nextBlocks));
        setSyncStatus('synced');
        setSyncMessage(null);
      }

      const serialized = stripBlockIds(nextBlocks);
      const nowIso = new Date().toISOString();
      setTemplates((prev) =>
        prev.map((tpl) =>
          tpl._id === templateId
            ? {
                ...tpl,
                blocks: serialized,
                updatedAt: { $date: nowIso },
              }
            : tpl,
        ),
      );
    },
    [],
  );

  const updateActiveBlocks = useCallback(
    (nextBlocks: EditorBlock[]) => {
      if (!activeTemplate) {
        setActiveBlocks(nextBlocks);
        return;
      }
      recordHistory(
        activeTemplate._id,
        createSnapshot(activeTemplate, activeBlocks),
      );
      commitBlocksToTemplate(activeTemplate._id, nextBlocks, { syncHtmlDraft: true });
    },
    [activeTemplate, activeBlocks, recordHistory, commitBlocksToTemplate],
  );

  const addBlock = useCallback(
    (type: BlockType, insertIndex?: number): EditorBlock | null => {
      if (!activeTemplate) {
        return null;
      }
      const newBlock = createEditorBlock(type);
      const clampedIndex =
        typeof insertIndex === 'number'
          ? Math.max(0, Math.min(insertIndex, activeBlocks.length))
          : activeBlocks.length;
      const nextBlocks = [
        ...activeBlocks.slice(0, clampedIndex),
        newBlock,
        ...activeBlocks.slice(clampedIndex),
      ];
      recordHistory(
        activeTemplate._id,
        createSnapshot(activeTemplate, activeBlocks),
      );
      commitBlocksToTemplate(activeTemplate._id, nextBlocks, { syncHtmlDraft: true });
      setSelectedBlockId(newBlock.id);
      return newBlock;
    },
    [activeTemplate, activeBlocks, recordHistory, commitBlocksToTemplate],
  );

  const updateBlock = useCallback(
    (blockId: string, patch: BlockUpdate) => {
      if (!activeTemplate) {
        return;
      }
      let changed = false;
      const nextBlocks = activeBlocks.map((block) => {
        if (block.id !== blockId) {
          return block;
        }
        changed = true;
        const updated: EditorBlock = {
          ...block,
          text: patch.text !== undefined ? patch.text : block.text,
        };
        if ('alt' in patch) {
          if (patch.alt && patch.alt.length > 0) {
            updated.alt = patch.alt;
          } else {
            delete updated.alt;
          }
        }
        if ('textAppearance' in patch && supportsTextAppearance(block.type)) {
          const appearance = normalizeTextAppearance(patch.textAppearance);
          if (appearance) {
            updated.textAppearance = appearance;
          } else {
            delete updated.textAppearance;
          }
        }
        if ('buttonAppearance' in patch && block.type === 'button') {
          const appearance = normalizeButtonAppearance(patch.buttonAppearance);
          if (appearance) {
            updated.buttonAppearance = appearance;
          } else {
            delete updated.buttonAppearance;
          }
        }
        return replaceSampleBlockImage(updated);
      });
      if (changed) {
        recordHistory(
          activeTemplate._id,
          createSnapshot(activeTemplate, activeBlocks),
          'textAppearance' in patch || 'buttonAppearance' in patch ? undefined : `block:${blockId}`,
        );
        commitBlocksToTemplate(activeTemplate._id, nextBlocks, {
          syncHtmlDraft: true,
        });
      }
    },
    [activeTemplate, activeBlocks, recordHistory, commitBlocksToTemplate],
  );

  const duplicateBlock = useCallback(
    (blockId: string): EditorBlock | null => {
      if (!activeTemplate) {
        return null;
      }
      const index = activeBlocks.findIndex((b) => b.id === blockId);
      if (index === -1) {
        return null;
      }
      const source = activeBlocks[index];
      const cloned: EditorBlock = {
        ...source,
        id: generateFallbackId('blk'),
      };
      const nextBlocks = [
        ...activeBlocks.slice(0, index + 1),
        cloned,
        ...activeBlocks.slice(index + 1),
      ];
      recordHistory(
        activeTemplate._id,
        createSnapshot(activeTemplate, activeBlocks),
      );
      commitBlocksToTemplate(activeTemplate._id, nextBlocks, { syncHtmlDraft: true });
      setSelectedBlockId(cloned.id);
      return cloned;
    },
    [activeTemplate, activeBlocks, recordHistory, commitBlocksToTemplate],
  );

  const deleteBlock = useCallback(
    (blockId: string) => {
      if (!activeTemplate) {
        return;
      }
      const index = activeBlocks.findIndex((b) => b.id === blockId);
      if (index === -1) {
        return;
      }
      const nextBlocks = activeBlocks.filter((b) => b.id !== blockId);
      recordHistory(
        activeTemplate._id,
        createSnapshot(activeTemplate, activeBlocks),
      );
      commitBlocksToTemplate(activeTemplate._id, nextBlocks, { syncHtmlDraft: true });
      if (selectedBlockId === blockId) {
        const neighbor = nextBlocks[index] ?? nextBlocks[index - 1] ?? null;
        setSelectedBlockId(neighbor?.id ?? null);
      }
    },
    [
      activeTemplate,
      activeBlocks,
      selectedBlockId,
      recordHistory,
      commitBlocksToTemplate,
    ],
  );

  const moveBlock = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (
        !activeTemplate ||
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= activeBlocks.length ||
        toIndex >= activeBlocks.length
      ) {
        return;
      }
      recordHistory(
        activeTemplate._id,
        createSnapshot(activeTemplate, activeBlocks),
      );
      commitBlocksToTemplate(
        activeTemplate._id,
        arrayMove(activeBlocks, fromIndex, toIndex),
        { syncHtmlDraft: true },
      );
    },
    [activeTemplate, activeBlocks, recordHistory, commitBlocksToTemplate],
  );

  const updateTemplateMetadata = useCallback(
    (patch: UpdateTemplateMetadataInput) => {
      if (!activeTemplate) {
        return;
      }
      const coalesceKey =
        patch.name !== undefined
          ? 'meta:name'
          : patch.description !== undefined
            ? 'meta:description'
            : patch.status !== undefined
              ? 'meta:status'
              : 'meta:metadata';

      recordHistory(
        activeTemplate._id,
        createSnapshot(activeTemplate, activeBlocks),
        coalesceKey,
      );

      const nowIso = new Date().toISOString();
      setTemplates((prev) =>
        prev.map((tpl) => {
          if (tpl._id !== activeTemplate._id) {
            return tpl;
          }
          return {
            ...tpl,
            name: patch.name !== undefined ? patch.name : tpl.name,
            description:
              patch.description !== undefined ? patch.description : tpl.description,
            status: patch.status !== undefined ? patch.status : tpl.status,
            metadata: patch.metadata !== undefined ? patch.metadata : tpl.metadata,
            updatedAt: { $date: nowIso },
          };
        }),
      );
    },
    [activeTemplate, activeBlocks, recordHistory],
  );

  const setActiveCodeTab = useCallback((tab: CodeTab) => {
    setActiveCodeTabState(tab);
  }, []);

  const setHtmlDraft = useCallback(
    (nextHtml: string) => {
      setHtmlDraftState(nextHtml);
      if (!activeTemplate) {
        return;
      }

      const balance = checkHtmlBalance(nextHtml);
      if (balance.status === 'pending') {
        setSyncStatus('pending');
        setSyncMessage(balance.reason ?? 'Waiting for balanced HTML tags…');
        return;
      }
      if (balance.status === 'error') {
        setSyncStatus('error');
        setSyncMessage(balance.reason ?? 'Invalid or mismatched HTML tag.');
        return;
      }

      try {
        const normalizedHtml = replaceSampleHtmlImages(nextHtml);
        const parsedBlocks = htmlToBlocks(normalizedHtml);
        if (normalizedHtml !== nextHtml) {
          setHtmlDraftState(normalizedHtml);
        }
        const nextEditorBlocks: EditorBlock[] = parsedBlocks.map((blk, idx) => {
          const existing = activeBlocks[idx];
          const id =
            existing && existing.type === blk.type
              ? existing.id
              : generateFallbackId(`blk_${idx}`);
          return { ...blk, id };
        });

        recordHistory(
          activeTemplate._id,
          createSnapshot(activeTemplate, activeBlocks),
          'code:html',
        );
        commitBlocksToTemplate(activeTemplate._id, nextEditorBlocks, {
          syncHtmlDraft: false,
        });

        if (
          selectedBlockId &&
          !nextEditorBlocks.some((block) => block.id === selectedBlockId)
        ) {
          setSelectedBlockId(null);
        }

        setSyncStatus('synced');
        setSyncMessage(null);
      } catch (err) {
        setSyncStatus('error');
        setSyncMessage(
          err instanceof Error ? err.message : 'Failed to parse HTML into blocks.',
        );
      }
    },
    [
      activeTemplate,
      activeBlocks,
      selectedBlockId,
      recordHistory,
      commitBlocksToTemplate,
    ],
  );

  const setCssDraft = useCallback(
    (nextCss: string) => {
      setCssDraftState(nextCss);
      if (!activeTemplate) {
        return;
      }
      recordHistory(
        activeTemplate._id,
        createSnapshot(activeTemplate, activeBlocks),
        'code:css',
      );
      const nowIso = new Date().toISOString();
      setTemplates((prev) =>
        prev.map((tpl) =>
          tpl._id === activeTemplate._id
            ? {
                ...tpl,
                styles: nextCss,
                updatedAt: { $date: nowIso },
              }
            : tpl,
        ),
      );
    },
    [activeTemplate, activeBlocks, recordHistory],
  );

  const discardHtmlDraft = useCallback(() => {
    if (!activeTemplate) {
      setHtmlDraftState('');
      setSyncStatus('synced');
      setSyncMessage(null);
      return;
    }
    setHtmlDraftState(blocksToHtml(activeBlocks));
    setSyncStatus('synced');
    setSyncMessage(null);
  }, [activeTemplate, activeBlocks]);

  const applySnapshot = useCallback(
    (templateId: string, snapshot: TemplateSnapshot) => {
      const restoredBlocks = snapshot.blocks.map((block) => ({ ...block }));
      const restoredMetadata = cloneMetadata(snapshot.metadata);
      const nowIso = new Date().toISOString();

      setActiveBlocks(restoredBlocks);
      setHtmlDraftState(blocksToHtml(restoredBlocks));
      setCssDraftState(snapshot.styles);
      setSyncStatus('synced');
      setSyncMessage(null);

      setTemplates((prev) =>
        prev.map((tpl) =>
          tpl._id === templateId
            ? {
                ...tpl,
                blocks: stripBlockIds(restoredBlocks),
                styles: snapshot.styles,
                name: snapshot.name,
                description: snapshot.description,
                status: snapshot.status,
                metadata: restoredMetadata,
                updatedAt: { $date: nowIso },
              }
            : tpl,
        ),
      );

      if (
        selectedBlockId &&
        !restoredBlocks.some((block) => block.id === selectedBlockId)
      ) {
        setSelectedBlockId(null);
      }
    },
    [selectedBlockId],
  );

  const restoreActiveSample = useCallback(() => {
    if (!activeTemplate) {
      return;
    }
    const seed = getSeedTemplates().find((sample) => sample._id === activeTemplate._id);
    if (!seed) {
      return;
    }
    const before = createSnapshot(activeTemplate, activeBlocks);
    recordHistory(activeTemplate._id, before);
    applySnapshot(activeTemplate._id, {
      ...before,
      blocks: toEditorBlocks(seed.blocks),
      styles: seed.styles,
    });
    setStorageNotice(`Restored the sample blocks and styles for "${activeTemplate.name}". You can undo this.`);
  }, [activeTemplate, activeBlocks, applySnapshot, recordHistory]);

  const undo = useCallback(() => {
    if (!activeTemplate) {
      return;
    }
    const hist = historyById[activeTemplate._id];
    if (!hist || hist.past.length === 0) {
      return;
    }

    const previous = hist.past[hist.past.length - 1];
    const currentSnapshot = createSnapshot(activeTemplate, activeBlocks);
    lastCoalesceRef.current = null;

    setHistoryById((prev) => ({
      ...prev,
      [activeTemplate._id]: {
        past: hist.past.slice(0, -1),
        future: [currentSnapshot, ...hist.future].slice(0, MAX_HISTORY_ENTRIES),
      },
    }));

    applySnapshot(activeTemplate._id, previous);
  }, [activeTemplate, activeBlocks, historyById, applySnapshot]);

  const redo = useCallback(() => {
    if (!activeTemplate) {
      return;
    }
    const hist = historyById[activeTemplate._id];
    if (!hist || hist.future.length === 0) {
      return;
    }

    const next = hist.future[0];
    const currentSnapshot = createSnapshot(activeTemplate, activeBlocks);
    lastCoalesceRef.current = null;

    setHistoryById((prev) => ({
      ...prev,
      [activeTemplate._id]: {
        past: [...hist.past, currentSnapshot].slice(-MAX_HISTORY_ENTRIES),
        future: hist.future.slice(1),
      },
    }));

    applySnapshot(activeTemplate._id, next);
  }, [activeTemplate, activeBlocks, historyById, applySnapshot]);

  const importTemplates = useCallback(
    (
      incoming: readonly EmailTemplate[],
      strategy: ImportCollisionStrategy,
    ): ImportResolutionResult => {
      const resolution = resolveImportTemplates(incoming.map(replaceSampleImages), templates, strategy);
      setTemplates(resolution.nextTemplates);

      if (resolution.firstAffectedId) {
        const target = resolution.nextTemplates.find(
          (t) => t._id === resolution.firstAffectedId,
        );
        if (target) {
          const nextBlocks = toEditorBlocks(target.blocks);
          setActiveTemplateId(target._id);
          setActiveBlocks(nextBlocks);
          setSelectedBlockId(null);
          applyTemplateDraftReset(target, nextBlocks);
        }
      }

      const parts: string[] = [];
      if (resolution.addedCount > 0) {
        parts.push(`added ${resolution.addedCount}`);
      }
      if (resolution.overwrittenCount > 0) {
        parts.push(`overwrote ${resolution.overwrittenCount}`);
      }
      if (resolution.renamedCount > 0) {
        parts.push(`reassigned ${resolution.renamedCount} colliding ID(s)`);
      }
      if (resolution.skippedCount > 0) {
        parts.push(`skipped ${resolution.skippedCount} duplicate(s)`);
      }
      setStorageNotice(
        parts.length > 0
          ? `Import complete: ${parts.join(', ')}.`
          : 'No templates were imported.',
      );

      return resolution;
    },
    [templates, applyTemplateDraftReset],
  );

  const createTemplate = useCallback(
    (input: CreateTemplateInput): EmailTemplate => {
      const nowIso = new Date().toISOString();
      const cleanedName = input.name.trim() || 'Untitled Template';
      const cleanedDescription = input.description.trim();
      const cleanedCategory = input.category?.trim() ?? '';
      const cleanedTags = (input.tags ?? [])
        .map((tag) => tag.trim())
        .filter((tag) => tag.length > 0);

      const metadata: Record<string, unknown> = {};
      if (cleanedCategory.length > 0) {
        metadata.category = cleanedCategory;
      }
      if (cleanedTags.length > 0) {
        metadata.tags = cleanedTags;
      }

      const newTemplate: EmailTemplate = {
        _id: generateFallbackId('tpl'),
        name: cleanedName,
        description: cleanedDescription,
        status: input.status.trim() || 'draft',
        version: { $numberLong: '1' },
        blocks: input.startBlank ? [] : buildStarterBlocks(cleanedName, cleanedDescription),
        styles: input.styles,
        metadata,
        createdAt: { $date: nowIso },
        updatedAt: { $date: nowIso },
      };

      const nextBlocks = toEditorBlocks(newTemplate.blocks);
      setTemplates((prev) => [newTemplate, ...prev]);
      setActiveTemplateId(newTemplate._id);
      setActiveBlocks(nextBlocks);
      setSelectedBlockId(null);
      applyTemplateDraftReset(newTemplate, nextBlocks);
      setStorageNotice(`Created "${newTemplate.name}".`);
      return newTemplate;
    },
    [applyTemplateDraftReset],
  );

  const resetSampleTemplates = useCallback(() => {
    const seeded = resetTemplatesToSeed();
    const first = seeded[0] ?? null;
    const nextBlocks = first ? toEditorBlocks(first.blocks) : [];
    setTemplates(seeded);
    setActiveTemplateId(first?._id ?? null);
    setActiveBlocks(nextBlocks);
    setSelectedBlockId(null);
    setHistoryById({});
    applyTemplateDraftReset(first, nextBlocks);
    setFailedImageUrls(new Set<string>());
    setStorageNotice('Sample templates were reset to defaults.');
  }, [applyTemplateDraftReset]);

  const setViewport = useCallback((nextViewport: ViewportMode) => {
    setViewportState(nextViewport);
  }, []);

  const setSearchQuery = useCallback((query: string) => {
    setSearchQueryState(query);
  }, []);

  const reportFailedImageUrl = useCallback((url: string) => {
    const normalized = url.trim();
    if (!normalized) {
      return;
    }
    setFailedImageUrls((prev) => {
      if (prev.has(normalized)) {
        return prev;
      }
      const next = new Set(prev);
      next.add(normalized);
      return next;
    });
  }, []);

  const clearFailedImageUrl = useCallback((url: string) => {
    const normalized = url.trim();
    if (!normalized) {
      return;
    }
    setFailedImageUrls((prev) => {
      if (!prev.has(normalized)) {
        return prev;
      }
      const next = new Set(prev);
      next.delete(normalized);
      return next;
    });
  }, []);

  const notify = useCallback((message: string) => {
    setStorageNotice(message);
  }, []);

  const dismissStorageNotice = useCallback(() => {
    setStorageNotice(null);
  }, []);

  return {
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
    updateActiveBlocks,
    addBlock,
    updateBlock,
    duplicateBlock,
    deleteBlock,
    moveBlock,
    updateTemplateMetadata,
    importTemplates,
    notify,
    dismissStorageNotice,
  };
}
