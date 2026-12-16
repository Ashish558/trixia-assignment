import type { EditorBlock, EmailTemplate, SerializedBlock } from '../types/template';
import {
  generateFallbackId,
  serializeTemplateForExport,
} from './templateValidator';

export type ImportCollisionStrategy = 'new-id' | 'overwrite' | 'skip';

export interface ImportCollisionAnalysis {
  collidingIds: string[];
  intraBatchDuplicateIds: string[];
  totalCollisions: number;
}

export interface ImportResolutionResult {
  nextTemplates: EmailTemplate[];
  addedCount: number;
  overwrittenCount: number;
  renamedCount: number;
  skippedCount: number;
  firstAffectedId: string | null;
}

export function slugifyFilenamePart(value: string): string {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'template';
}

export function buildSingleExportFilename(template: EmailTemplate): string {
  const shortId = template._id.slice(-6) || 'export';
  return `${slugifyFilenamePart(template.name)}-${shortId}.json`;
}

export function buildAllExportFilename(): string {
  const datePart = new Date().toISOString().slice(0, 10);
  return `email-templates-all-${datePart}.json`;
}

export function exportSingleTemplateJson(
  template: EmailTemplate,
  blocks?: readonly (SerializedBlock | EditorBlock)[],
): string {
  const exported = serializeTemplateForExport(template, blocks);
  return JSON.stringify(exported, null, 2);
}

export function exportAllTemplatesJson(
  templates: readonly EmailTemplate[],
  activeTemplateId?: string | null,
  activeBlocks?: readonly EditorBlock[],
): string {
  const nowIso = new Date().toISOString();
  const exported = templates.map((tpl) => {
    const isActive = activeTemplateId && tpl._id === activeTemplateId;
    const blocks = isActive && activeBlocks ? activeBlocks : tpl.blocks;
    const updatedIso = isActive ? nowIso : (tpl.updatedAt?.$date ?? nowIso);
    return serializeTemplateForExport(tpl, blocks, updatedIso);
  });
  return JSON.stringify(exported, null, 2);
}

export function downloadJsonFile(jsonContent: string, filename: string): void {
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function analyzeImportCollisions(
  incoming: readonly EmailTemplate[],
  existing: readonly EmailTemplate[],
): ImportCollisionAnalysis {
  const existingIds = new Set(existing.map((tpl) => tpl._id));
  const seenIncoming = new Set<string>();
  const collidingSet = new Set<string>();
  const intraBatchSet = new Set<string>();

  for (const tpl of incoming) {
    if (existingIds.has(tpl._id)) {
      collidingSet.add(tpl._id);
    }
    if (seenIncoming.has(tpl._id)) {
      intraBatchSet.add(tpl._id);
    }
    seenIncoming.add(tpl._id);
  }

  const combined = new Set([...collidingSet, ...intraBatchSet]);
  return {
    collidingIds: [...collidingSet],
    intraBatchDuplicateIds: [...intraBatchSet],
    totalCollisions: combined.size,
  };
}

export function resolveImportTemplates(
  incoming: readonly EmailTemplate[],
  existing: readonly EmailTemplate[],
  strategy: ImportCollisionStrategy,
): ImportResolutionResult {
  if (strategy === 'new-id') {
    const usedIds = new Set(existing.map((tpl) => tpl._id));
    const added: EmailTemplate[] = [];
    let renamedCount = 0;

    for (const tpl of incoming) {
      let resolvedId = tpl._id;
      if (usedIds.has(resolvedId)) {
        do {
          resolvedId = generateFallbackId('tpl');
        } while (usedIds.has(resolvedId));
        renamedCount += 1;
      }
      usedIds.add(resolvedId);
      added.push({
        ...tpl,
        _id: resolvedId,
        metadata: { ...tpl.metadata },
      });
    }

    return {
      nextTemplates: [...added, ...existing],
      addedCount: added.length,
      overwrittenCount: 0,
      renamedCount,
      skippedCount: 0,
      firstAffectedId: added[0]?._id ?? null,
    };
  }

  if (strategy === 'skip') {
    const usedIds = new Set(existing.map((tpl) => tpl._id));
    const added: EmailTemplate[] = [];
    let skippedCount = 0;

    for (const tpl of incoming) {
      if (usedIds.has(tpl._id)) {
        skippedCount += 1;
        continue;
      }
      usedIds.add(tpl._id);
      added.push({
        ...tpl,
        metadata: { ...tpl.metadata },
      });
    }

    return {
      nextTemplates: [...added, ...existing],
      addedCount: added.length,
      overwrittenCount: 0,
      renamedCount: 0,
      skippedCount,
      firstAffectedId: added[0]?._id ?? null,
    };
  }

  // Strategy: 'overwrite'
  const updatedExisting = existing.map((tpl) => ({ ...tpl }));
  const existingIndexById = new Map<string, number>();
  updatedExisting.forEach((tpl, index) => {
    existingIndexById.set(tpl._id, index);
  });

  const overwrittenExistingIds = new Set<string>();
  const added: EmailTemplate[] = [];
  const addedIndexById = new Map<string, number>();
  let firstAffectedId: string | null = null;

  for (const tpl of incoming) {
    const cloned: EmailTemplate = {
      ...tpl,
      metadata: { ...tpl.metadata },
    };
    firstAffectedId ??= cloned._id;

    const existingIdx = existingIndexById.get(cloned._id);
    if (existingIdx !== undefined) {
      updatedExisting[existingIdx] = cloned;
      overwrittenExistingIds.add(cloned._id);
      continue;
    }

    const addedIdx = addedIndexById.get(cloned._id);
    if (addedIdx !== undefined) {
      added[addedIdx] = cloned;
      continue;
    }

    addedIndexById.set(cloned._id, added.length);
    added.push(cloned);
  }

  return {
    nextTemplates: [...added, ...updatedExisting],
    addedCount: added.length,
    overwrittenCount: overwrittenExistingIds.size,
    renamedCount: 0,
    skippedCount: 0,
    firstAffectedId,
  };
}
