import seedTemplatesJson from '../data/user_templates.json';
import type {
  ActiveEditorState,
  EmailTemplate,
  UiPrefs,
  ViewportMode,
} from '../types/template';
import { isPlainObject, validateTemplates } from './templateValidator';
import { applySampleLayout } from './sampleLayouts';
import { replaceSampleImages } from './sampleImages';

export const STORAGE_KEYS = {
  TEMPLATES: 'email_editor_v1:templates',
  ACTIVE_STATE: 'email_editor_v1:activeState',
  UI_PREFS: 'email_editor_v1:uiPrefs',
} as const;

export interface LoadTemplatesResult {
  templates: EmailTemplate[];
  seeded: boolean;
  recoveredFromCorruption: boolean;
}

const DEFAULT_ACTIVE_STATE: ActiveEditorState = {
  activeTemplateId: null,
  selectedBlockId: null,
  activeCodeTab: 'html',
};

const DEFAULT_UI_PREFS: UiPrefs = {
  viewport: 'desktop',
  searchQuery: '',
};

function getSafeLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

function safeReadItem(key: string): { ok: boolean; value: string | null } {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return { ok: false, value: null };
  }
  try {
    return { ok: true, value: storage.getItem(key) };
  } catch {
    return { ok: false, value: null };
  }
}

function safeWriteItem(key: string, value: string): boolean {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return false;
  }
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveItem(key: string): void {
  const storage = getSafeLocalStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage removal failures in restricted environments.
  }
}

function cloneTemplates(templates: readonly EmailTemplate[]): EmailTemplate[] {
  if (typeof structuredClone === 'function') {
    return structuredClone([...templates]);
  }
  return JSON.parse(JSON.stringify(templates)) as EmailTemplate[];
}

export function getSeedTemplates(): EmailTemplate[] {
  const { templates } = validateTemplates(seedTemplatesJson as unknown);
  return cloneTemplates(templates.map(applySampleLayout).map(replaceSampleImages));
}

export function saveTemplates(templates: readonly EmailTemplate[]): boolean {
  try {
    const serialized = JSON.stringify(templates);
    return safeWriteItem(STORAGE_KEYS.TEMPLATES, serialized);
  } catch {
    return false;
  }
}

export function loadTemplatesWithMeta(): LoadTemplatesResult {
  const read = safeReadItem(STORAGE_KEYS.TEMPLATES);

  // Storage unavailable: return fresh seed templates in memory
  if (!read.ok) {
    return {
      templates: getSeedTemplates(),
      seeded: true,
      recoveredFromCorruption: false,
    };
  }

  // First launch: no templates key present yet
  if (read.value === null) {
    const seed = getSeedTemplates();
    saveTemplates(seed);
    return {
      templates: seed,
      seeded: true,
      recoveredFromCorruption: false,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(read.value);
  } catch {
    const seed = getSeedTemplates();
    saveTemplates(seed);
    return {
      templates: seed,
      seeded: true,
      recoveredFromCorruption: true,
    };
  }

  if (!Array.isArray(parsed)) {
    const seed = getSeedTemplates();
    saveTemplates(seed);
    return {
      templates: seed,
      seeded: true,
      recoveredFromCorruption: true,
    };
  }

  if (parsed.length === 0) {
    return {
      templates: [],
      seeded: false,
      recoveredFromCorruption: false,
    };
  }

  const validated = validateTemplates(parsed);
  if (validated.templates.length === 0) {
    const seed = getSeedTemplates();
    saveTemplates(seed);
    return {
      templates: seed,
      seeded: true,
      recoveredFromCorruption: true,
    };
  }

  const templates = validated.templates.map(applySampleLayout).map(replaceSampleImages);
  const hadCorruption = validated.errors.length > 0;
  if (hadCorruption) {
    saveTemplates(templates);
  }

  return {
    templates,
    seeded: false,
    recoveredFromCorruption: hadCorruption,
  };
}

export function loadTemplates(): EmailTemplate[] {
  return loadTemplatesWithMeta().templates;
}

export function resetTemplatesToSeed(): EmailTemplate[] {
  const seed = getSeedTemplates();
  saveTemplates(seed);
  return seed;
}

export function loadActiveState(): ActiveEditorState {
  const read = safeReadItem(STORAGE_KEYS.ACTIVE_STATE);
  if (!read.ok || read.value === null) {
    return { ...DEFAULT_ACTIVE_STATE };
  }

  try {
    const parsed: unknown = JSON.parse(read.value);
    if (!isPlainObject(parsed)) {
      return { ...DEFAULT_ACTIVE_STATE };
    }

    const activeTemplateId =
      typeof parsed.activeTemplateId === 'string' ? parsed.activeTemplateId : null;
    const selectedBlockId =
      typeof parsed.selectedBlockId === 'string' ? parsed.selectedBlockId : null;
    const activeCodeTab =
      parsed.activeCodeTab === 'html' || parsed.activeCodeTab === 'css'
        ? parsed.activeCodeTab
        : 'html';

    return {
      activeTemplateId,
      selectedBlockId,
      activeCodeTab,
    };
  } catch {
    return { ...DEFAULT_ACTIVE_STATE };
  }
}

export function saveActiveState(state: ActiveEditorState): boolean {
  try {
    const normalized: ActiveEditorState = {
      activeTemplateId:
        typeof state.activeTemplateId === 'string' ? state.activeTemplateId : null,
      selectedBlockId:
        typeof state.selectedBlockId === 'string' ? state.selectedBlockId : null,
      activeCodeTab: state.activeCodeTab === 'css' ? 'css' : 'html',
    };
    return safeWriteItem(STORAGE_KEYS.ACTIVE_STATE, JSON.stringify(normalized));
  } catch {
    return false;
  }
}

export function loadUiPrefs(): UiPrefs {
  const read = safeReadItem(STORAGE_KEYS.UI_PREFS);
  if (!read.ok || read.value === null) {
    return { ...DEFAULT_UI_PREFS };
  }

  try {
    const parsed: unknown = JSON.parse(read.value);
    if (!isPlainObject(parsed)) {
      return { ...DEFAULT_UI_PREFS };
    }

    const viewport: ViewportMode =
      parsed.viewport === 'mobile' || parsed.viewport === 'desktop'
        ? parsed.viewport
        : 'desktop';
    const searchQuery =
      typeof parsed.searchQuery === 'string' ? parsed.searchQuery : '';

    return {
      viewport,
      searchQuery,
    };
  } catch {
    return { ...DEFAULT_UI_PREFS };
  }
}

export function saveUiPrefs(prefs: UiPrefs): boolean {
  try {
    const normalized: UiPrefs = {
      viewport: prefs.viewport === 'mobile' ? 'mobile' : 'desktop',
      searchQuery: typeof prefs.searchQuery === 'string' ? prefs.searchQuery : '',
    };
    return safeWriteItem(STORAGE_KEYS.UI_PREFS, JSON.stringify(normalized));
  } catch {
    return false;
  }
}

export function clearEditorStorage(): void {
  safeRemoveItem(STORAGE_KEYS.TEMPLATES);
  safeRemoveItem(STORAGE_KEYS.ACTIVE_STATE);
  safeRemoveItem(STORAGE_KEYS.UI_PREFS);
}
