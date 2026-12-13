import type {
  ProjectVersionSnapshot,
  SymbolDefinition,
  UDSProject,
  UserPrefs,
  CustomBrushPreset,
  ViewPrefs,
} from '../types/studio';
import { generateId } from './geometry';
import { createDefaultSettings, PROJECT_TEMPLATES } from './templates';

const ACTIVE_PROJECT_KEY = 'uds_active_project_v1';
const RECENT_PROJECTS_KEY = 'uds_recent_projects_v1';
const CUSTOM_SYMBOLS_KEY = 'uds_custom_symbols_v1';
const CUSTOM_BRUSHES_KEY = 'uds_custom_brushes_v1';
const PREFS_KEY = 'uds_user_prefs_v1';
const SESSION_CLEAN_KEY = 'uds_session_clean_v1';

export type { UserPrefs };

export const DEFAULT_VIEW_PREFS: ViewPrefs = {
  gridEnabled: false,
  rulersEnabled: false,
  guidesEnabled: false,
  showSmartGuides: true,
  showSelectionBoundaries: true,
  showObjectOutlines: false,
  showLayerBoundaries: false,
  showCanvasBackground: true,
};

export interface StoredProjectSummary {
  id: string;
  name: string;
  updatedAt: string;
  objectCount: number;
}

export function normalizeProject(project: UDSProject, prefs?: UserPrefs): UDSProject {
  const defaults = createDefaultSettings();
  const savedView = prefs?.viewPrefs;
  const rawSettings = project.canvasSettings ?? defaults;
  const settings = {
    ...defaults,
    ...rawSettings,
    unit: rawSettings.unit || prefs?.unit || 'in',
    dpi: rawSettings.dpi || 96,
    gridEnabled: savedView?.gridEnabled ?? Boolean(rawSettings.gridEnabled),
    rulersEnabled: savedView?.rulersEnabled ?? Boolean(rawSettings.rulersEnabled),
    guidesEnabled: savedView?.guidesEnabled ?? (rawSettings.guidesEnabled ?? false),
    showSmartGuides: savedView?.showSmartGuides ?? (rawSettings.showSmartGuides ?? true),
    showSelectionBoundaries:
      savedView?.showSelectionBoundaries ?? (rawSettings.showSelectionBoundaries ?? true),
    showObjectOutlines:
      savedView?.showObjectOutlines ?? Boolean(rawSettings.showObjectOutlines),
    showLayerBoundaries:
      savedView?.showLayerBoundaries ?? Boolean(rawSettings.showLayerBoundaries),
    showCanvasBackground:
      savedView?.showCanvasBackground ?? (rawSettings.showCanvasBackground ?? true),
    guides: Array.isArray(rawSettings.guides) ? rawSettings.guides : [],
    cadDimStyle: {
      ...(defaults.cadDimStyle!),
      ...(rawSettings.cadDimStyle ?? {}),
    },
    cadSnapModes: {
      ...(defaults.cadSnapModes!),
      ...(rawSettings.cadSnapModes ?? {}),
    },
  };
  const artboards =
    Array.isArray(project.artboards) && project.artboards.length > 0
      ? project.artboards
      : [
          {
            id: 'artboard_main',
            name: 'Artboard 1',
            x: 0,
            y: 0,
            width: settings.width || 1600,
            height: settings.height || 1000,
            backgroundColor: settings.backgroundColor,
          },
        ];

  const pages =
    Array.isArray(project.pages) && project.pages.length > 0
      ? project.pages
      : [
          {
            id: 'page_1',
            name: 'Page 1 (A4)',
            preset: 'A4' as const,
            orientation: 'landscape' as const,
            widthPx: 1123,
            heightPx: 794,
            marginTopPx: 36,
            marginRightPx: 36,
            marginBottomPx: 36,
            marginLeftPx: 36,
            bleedPx: 12,
            columns: 1,
            columnGapPx: 16,
            headerText: '',
            footerText: '',
            showPageNumber: false,
          },
        ];

  const { animation: _removed, ...restProject } = project as UDSProject & { animation?: unknown };

  return {
    ...restProject,
    version: project.version || '6.0.0',
    folder: project.folder || 'General',
    favorite: Boolean(project.favorite),
    archived: Boolean(project.archived),
    colorProfile: project.colorProfile || settings.colorProfile || 'sRGB',
    artboards,
    activeArtboardId: project.activeArtboardId || artboards[0].id,
    pages,
    activePageId: project.activePageId || pages[0].id,
    cadBlocks: Array.isArray(project.cadBlocks) ? project.cadBlocks : [],
    cadXrefs: Array.isArray(project.cadXrefs) ? project.cadXrefs : [],
    cadConstraints: Array.isArray(project.cadConstraints) ? project.cadConstraints : [],
    versionHistory: Array.isArray(project.versionHistory) ? project.versionHistory : [],
    canvasSettings: settings,
  };
}

export function createProjectSnapshot(
  project: UDSProject,
  label = 'Manual Snapshot'
): ProjectVersionSnapshot {
  return {
    id: generateId('snap'),
    createdAt: new Date().toISOString(),
    label,
    objectCount: project.objects.length,
    layers: JSON.parse(JSON.stringify(project.layers)),
    objects: JSON.parse(JSON.stringify(project.objects)),
    canvasSettings: JSON.parse(JSON.stringify(project.canvasSettings)),
  };
}

export function loadUserPrefs(): UserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserPrefs>;
      return {
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        accent: parsed.accent ?? 'cobalt',
        density: parsed.density === 'compact' ? 'compact' : 'comfortable',
        unit: parsed.unit ?? 'in',
        viewPrefs: {
          ...DEFAULT_VIEW_PREFS,
          ...(parsed.viewPrefs ?? {}),
        },
        savedSwatches: Array.isArray(parsed.savedSwatches)
          ? parsed.savedSwatches
          : ['#0f172a', '#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#ffffff'],
        colorHistory: Array.isArray(parsed.colorHistory) ? parsed.colorHistory : [],
        customPalettes: Array.isArray(parsed.customPalettes) ? parsed.customPalettes : [],
        customShortcuts: parsed.customShortcuts ?? {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    theme: 'light',
    accent: 'cobalt',
    density: 'comfortable',
    unit: 'in',
    viewPrefs: { ...DEFAULT_VIEW_PREFS },
    savedSwatches: ['#0f172a', '#2563eb', '#059669', '#d97706', '#dc2626', '#7c3aed', '#ffffff'],
    colorHistory: [],
    customPalettes: [],
    customShortcuts: {},
  };
}

export function saveUserPrefs(prefs: UserPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore quota errors
  }
}

export function loadActiveProject(): { project: UDSProject; recovered: boolean } {
  const prefs = loadUserPrefs();
  try {
    const raw = localStorage.getItem(ACTIVE_PROJECT_KEY);
    const wasClean = localStorage.getItem(SESSION_CLEAN_KEY) === '1';
    if (raw) {
      const parsed = JSON.parse(raw) as UDSProject;
      if (parsed && Array.isArray(parsed.layers) && Array.isArray(parsed.objects)) {
        return {
          project: normalizeProject(parsed, prefs),
          recovered: !wasClean && parsed.objects.length > 0,
        };
      }
    }
  } catch {
    // fallback to template
  }
  return { project: normalizeProject(PROJECT_TEMPLATES[0].create(), prefs), recovered: false };
}

export function markSessionActive(): void {
  try {
    localStorage.setItem(SESSION_CLEAN_KEY, '0');
  } catch {
    // ignore
  }
}

export function markSessionClean(): void {
  try {
    localStorage.setItem(SESSION_CLEAN_KEY, '1');
  } catch {
    // ignore
  }
}

export function saveActiveProject(project: UDSProject): void {
  try {
    const updated: UDSProject = {
      ...project,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(ACTIVE_PROJECT_KEY, JSON.stringify(updated));
    upsertProjectInLibrary(updated);
  } catch {
    // ignore quota errors
  }
}

export function loadAllSavedProjects(): UDSProject[] {
  try {
    const raw = localStorage.getItem(RECENT_PROJECTS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as UDSProject[];
    return Array.isArray(list) ? list.map((p) => normalizeProject(p)) : [];
  } catch {
    return [];
  }
}

export function upsertProjectInLibrary(project: UDSProject): void {
  try {
    const existing = loadAllSavedProjects();
    const filtered = existing.filter((p) => p.id !== project.id);
    const next = [normalizeProject(project), ...filtered].slice(0, 30);
    localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function duplicateSavedProject(project: UDSProject): UDSProject {
  const clone: UDSProject = normalizeProject({
    ...JSON.parse(JSON.stringify(project)),
    id: generateId('proj'),
    name: `${project.name} (Copy)`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
  upsertProjectInLibrary(clone);
  return clone;
}

export function deleteSavedProject(projectId: string): void {
  try {
    const existing = loadAllSavedProjects();
    const filtered = existing.filter((p) => p.id !== projectId);
    localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(filtered));
  } catch {
    // ignore
  }
}

export function loadCustomSymbols(): SymbolDefinition[] {
  try {
    const raw = localStorage.getItem(CUSTOM_SYMBOLS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as SymbolDefinition[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveCustomSymbols(symbols: SymbolDefinition[]): void {
  try {
    localStorage.setItem(CUSTOM_SYMBOLS_KEY, JSON.stringify(symbols));
  } catch {
    // ignore
  }
}

export function loadCustomBrushes(): CustomBrushPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BRUSHES_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as CustomBrushPreset[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveCustomBrushes(brushes: CustomBrushPreset[]): void {
  try {
    localStorage.setItem(CUSTOM_BRUSHES_KEY, JSON.stringify(brushes));
  } catch {
    // ignore
  }
}
