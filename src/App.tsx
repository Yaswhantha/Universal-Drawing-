import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AccentTheme,
  Artboard,
  BrushSettings,
  CadBlockDefinition,
  CadConstraint,
  CadConstraintType,
  CadDimensionType,
  CadExternalReference,
  CanvasObject,
  CanvasSettings,
  ConstraintSolveResult,
  CustomBrushPreset,
  CustomColorPalette,
  DocumentPage,
  DriveBackupMetadata,
  Layer,
  Point2D,
  ProjectVersionSnapshot,
  ShapeVariant,
  ShortcutActionId,
  ShortcutMap,
  StudioModuleId,
  SymbolDefinition,
  ThemeMode,
  ToolType,
  UDSProject,
} from './types/studio';
import {
  alignObjects,
  alignObjectsToTarget,
  autoLayoutDiagramTree,
  cropObjectsToRect,
  distributeObjects,
  generateId,
  getSelectionBounds,
  hasObjectPatchChanges,
  matchObjectSizes,
  reorderObjectZ,
  type AlignMode,
  type AlignTarget,
  type ZOrderAction,
} from './engine/geometry';
import {
  convertTextObjectToPath,
  executeBooleanOperation,
  type BooleanOpType,
} from './engine/booleanOps';
import {
  breakAnchorHandles,
  closeOrOpenPath,
  convertShapeToPath,
  createCompoundPathObject,
  duplicateAlongPath,
  expandStrokeToPath,
  joinPaths,
  refinePathPoints,
} from './engine/vectorEngine';
import {
  duplicateLayerWithObjects,
  flattenAllLayers,
  groupLayersIntoFolder,
  mergeSelectedLayers,
  mergeVisibleLayers,
} from './engine/layerEngine';
import {
  createAssociativeDimensionForObject,
  createCadBlockFromSelection,
  detachCadDimensionToStatic,
  explodeCadBlockInstance,
  exportObjectsToDxf,
  importDxfToObjects,
  instantiateCadBlock,
  reattachCadDimensionToObject,
  recomputeAssociativeDimensions,
} from './engine/cadEngine';
import { executeCadCommand } from './engine/cadCommandEngine';
import { solveCadConstraints } from './engine/constraintEngine';
import {
  bakeImageAdjustmentsToPng,
  createDefaultImageAdjustments,
  perspectiveWarpImagePng,
  removeImageBackgroundPng,
  resizeImageDataUrl,
  rotateImagePixelsPng,
} from './engine/imageProcessing';
import {
  executeAIDesignPlan,
  type AICanvasContextSummary,
  type AIDesignPlan,
} from './engine/aiAssistant';
import {
  createHistoryState,
  duplicateObjects,
  pushHistory,
  redoHistory,
  undoHistory,
  type HistoryState,
} from './engine/history';
import { instantiateSymbol } from './engine/libraryCatalog';
import {
  createDefaultLayer,
  createProjectFromImageObjects,
  getCanvaShapeDefaults,
  PROJECT_TEMPLATES,
  type ProjectTemplate,
} from './engine/templates';
import {
  createProjectSnapshot,
  deleteSavedProject,
  duplicateSavedProject,
  loadActiveProject,
  loadAllSavedProjects,
  loadCustomBrushes,
  loadCustomSymbols,
  loadUserPrefs,
  markSessionActive,
  markSessionClean,
  normalizeProject,
  saveActiveProject,
  saveCustomBrushes,
  saveCustomSymbols,
  saveUserPrefs,
  upsertProjectInLibrary,
} from './engine/storage';
import { executeExport, importFileToStudio } from './engine/exportImport';
import { TopMenuBar } from './components/TopMenuBar';
import { DesktopMenuBar } from './components/DesktopMenuBar';
import { ModuleSwitcherBar } from './components/ModuleSwitcherBar';
import { LeftToolbar, type LeftDrawerTab } from './components/LeftToolbar';
import { CanvasWorkspace, type ViewportState } from './components/CanvasWorkspace';
import { ContextualFormatBar } from './components/ContextualFormatBar';
import { CropToolbar } from './components/CropToolbar';
import { RightInspector, type InspectorTab } from './components/RightInspector';
import { BottomStatusBar } from './components/BottomStatusBar';
import { MobileStudioBar } from './components/MobileStudioBar';
import { AIAssistantPanel } from './components/AIAssistantPanel';
import { CadCommandBar } from './components/CadCommandBar';
import { CommandPaletteModal, type CommandPaletteAction } from './components/CommandPaletteModal';
import { DocumentLayoutModal } from './components/DocumentLayoutModal';
import { ExportStudioModal } from './components/ExportStudioModal';
import { HelpModal, ProjectsModal, TemplateModal } from './components/Modals';
import { ScreenshotModal } from './components/ScreenshotModal';
import { CustomShapeModal } from './components/CustomShapeModal';
import { DriveBackupModal } from './components/DriveBackupModal';
import { LocalBackupModal } from './components/LocalBackupModal';
import {
  DEFAULT_SHORTCUTS,
  DocumentPropertiesModal,
  FindObjectModal,
  PreferencesAndShortcutsModal,
  TutorialsAndAboutModal,
} from './components/WorkspaceModals';
import {
  computeProjectSignature,
  listLocalSnapshots,
  loadLocalBackupPrefs,
  saveLocalBackupPrefs,
  saveLocalSnapshot,
  shouldCreateAutoSnapshot,
  writeProjectToLinkedBackupFile,
  type LocalAutoSnapshotMeta,
  type LocalBackupPrefs,
} from './engine/localFileBackup';
import {
  cropCanvasObject,
  isObjectCroppable,
  type CropSession,
} from './engine/crop';

function buildFallbackPage(cs: CanvasSettings): DocumentPage {
  const w = Math.max(120, cs.width || 816);
  const h = Math.max(120, cs.height || 1056);
  return {
    id: 'page_1',
    name: 'Page 1',
    preset: 'Letter',
    orientation: w >= h ? 'landscape' : 'portrait',
    widthPx: w,
    heightPx: h,
    marginTopPx: 48,
    marginRightPx: 48,
    marginBottomPx: 48,
    marginLeftPx: 48,
    bleedPx: 12,
    columns: 1,
    columnGapPx: 18,
    showPageNumber: true,
  };
}

export default function App() {
  const initialData = useMemo(() => loadActiveProject(), []);
  const initialPrefs = useMemo(() => loadUserPrefs(), []);

  const [projectMeta, setProjectMeta] = useState<{
    id: string;
    name: string;
    createdAt: string;
    updatedAt: string;
    driveBackup?: DriveBackupMetadata;
    folder?: string;
    favorite?: boolean;
    archived?: boolean;
    versionHistory?: ProjectVersionSnapshot[];
  }>({
    id: initialData.project.id,
    name: initialData.project.name,
    createdAt: initialData.project.createdAt,
    updatedAt: initialData.project.updatedAt,
    driveBackup: initialData.project.driveBackup,
    folder: initialData.project.folder || 'General',
    favorite: Boolean(initialData.project.favorite),
    archived: Boolean(initialData.project.archived),
    versionHistory: initialData.project.versionHistory ?? [],
  });

  const [history, setHistory] = useState<HistoryState>(() =>
    createHistoryState({
      layers: initialData.project.layers,
      objects: initialData.project.objects,
      canvasSettings: initialData.project.canvasSettings,
    })
  );

  // Live transient objects for smooth 60fps dragging/resizing without flooding undo stack
  const [transientObjects, setTransientObjects] = useState<CanvasObject[] | null>(null);
  const activeObjects = transientObjects ?? history.present.objects;
  const activeLayers = history.present.layers;
  const canvasSettings = history.present.canvasSettings;

  const [activeLayerId, setActiveLayerId] = useState<string>(
    initialData.project.layers[0]?.id ?? 'layer_1'
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [activeTool, setActiveTool] = useState<ToolType>('select');
  const [pendingSymbol, setPendingSymbol] = useState<SymbolDefinition | null>(null);
  const [libraryOpen, setLibraryOpen] = useState<boolean>(true);
  const [drawerTab, setDrawerTab] = useState<LeftDrawerTab>('elements');
  const [customSymbols, setCustomSymbols] = useState<SymbolDefinition[]>(() => loadCustomSymbols());
  const [customBrushes, setCustomBrushes] = useState<CustomBrushPreset[]>(() => loadCustomBrushes());
  const [clipboard, setClipboard] = useState<CanvasObject[]>([]);

  const [studioModule, setStudioModule] = useState<StudioModuleId>('drawing');
  const [fullscreenWorkspace, setFullscreenWorkspace] = useState<boolean>(false);
  const [aiPanelOpen, setAiPanelOpen] = useState<boolean>(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('properties');

  const [artboards, setArtboards] = useState<Artboard[]>(() =>
    initialData.project.artboards?.length
      ? initialData.project.artboards
      : [
          {
            id: 'artboard_main',
            name: 'Artboard 1',
            x: 0,
            y: 0,
            width: initialData.project.canvasSettings.width || 1600,
            height: initialData.project.canvasSettings.height || 1000,
            backgroundColor: initialData.project.canvasSettings.backgroundColor,
          },
        ]
  );
  const [activeArtboardId, setActiveArtboardId] = useState<string>(
    initialData.project.activeArtboardId || 'artboard_main'
  );

  const [theme, setTheme] = useState<ThemeMode>(initialPrefs.theme);
  const [accent, setAccent] = useState<AccentTheme>(initialPrefs.accent);
  const [density, setDensity] = useState<'compact' | 'comfortable'>(
    initialPrefs.density ?? 'comfortable'
  );
  const [savedSwatches, setSavedSwatches] = useState<string[]>(
    initialPrefs.savedSwatches ?? [
      '#0f172a',
      '#2563eb',
      '#059669',
      '#d97706',
      '#dc2626',
      '#7c3aed',
      '#ffffff',
    ]
  );
  const [colorHistory, setColorHistory] = useState<string[]>(initialPrefs.colorHistory ?? []);
  const [customPalettes, setCustomPalettes] = useState<CustomColorPalette[]>(
    initialPrefs.customPalettes ?? []
  );
  const [customShortcuts, setCustomShortcuts] = useState<ShortcutMap>(() => ({
    ...DEFAULT_SHORTCUTS,
    ...(initialPrefs.customShortcuts ?? {}),
  }));
  const [viewport, setViewport] = useState<ViewportState>({ panX: 40, panY: 40, zoom: 0.95 });
  const [cursor, setCursor] = useState<Point2D>({ x: 0, y: 0 });
  const [brushSettings, setBrushSettings] = useState<BrushSettings>({
    size: 3,
    opacity: 1,
    color: '#0f172a',
    smoothing: true,
    hardness: 0.85,
  });

  const [pages, setPages] = useState<DocumentPage[]>(() =>
    initialData.project.pages?.length
      ? initialData.project.pages
      : [buildFallbackPage(initialData.project.canvasSettings)]
  );
  const [activePageId, setActivePageId] = useState<string>(
    initialData.project.activePageId || initialData.project.pages?.[0]?.id || 'page_1'
  );
  const [cadBlocks, setCadBlocks] = useState<CadBlockDefinition[]>(
    () => initialData.project.cadBlocks ?? []
  );
  const [cadXrefs, setCadXrefs] = useState<CadExternalReference[]>(
    () => initialData.project.cadXrefs ?? []
  );
  const [cadConstraints, setCadConstraints] = useState<CadConstraint[]>(
    () => initialData.project.cadConstraints ?? []
  );
  const [lastConstraintSolve, setLastConstraintSolve] = useState<ConstraintSolveResult | undefined>(
    () => initialData.project.lastConstraintSolve
  );
  const [lastCadPoint, setLastCadPoint] = useState<Point2D | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [documentLayoutOpen, setDocumentLayoutOpen] = useState(false);
  const [cadConsoleVisible, setCadConsoleVisible] = useState(false);
  const [cadCommandOutput, setCadCommandOutput] = useState('');

  const [exportOpen, setExportOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpModalTab, setHelpModalTab] = useState<'tutorials' | 'shortcuts' | 'about' | null>(null);
  const [docPropsOpen, setDocPropsOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [customShapeOpen, setCustomShapeOpen] = useState(false);
  const [driveOpen, setDriveOpen] = useState(false);
  const [localBackupOpen, setLocalBackupOpen] = useState(false);
  const [localBackupPrefs, setLocalBackupPrefs] = useState<LocalBackupPrefs>(() =>
    loadLocalBackupPrefs()
  );
  const [capturedInitialUrl, setCapturedInitialUrl] = useState<string | null>(null);
  const [leftDrawerWidth, setLeftDrawerWidth] = useState<number>(268);
  const [rightPanelWidth, setRightPanelWidth] = useState<number>(300);
  const [savedProjects, setSavedProjects] = useState<UDSProject[]>(() => loadAllSavedProjects());
  const [lastSavedText, setLastSavedText] = useState<string>('Autosaved locally');
  const [toast, setToast] = useState<string | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<boolean>(initialData.recovered);
  const [cropSession, setCropSession] = useState<CropSession | null>(null);
  const [cropApplying, setCropApplying] = useState<boolean>(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const xrefInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3000);
  }, []);

  // Apply theme, accent, density & persistent view preferences
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    root.setAttribute('data-accent', accent);
    root.setAttribute('data-density', density);
    saveUserPrefs({
      theme,
      accent,
      density,
      unit: canvasSettings.unit,
      viewPrefs: {
        gridEnabled: canvasSettings.gridEnabled,
        rulersEnabled: canvasSettings.rulersEnabled,
        guidesEnabled: canvasSettings.guidesEnabled ?? false,
        showSmartGuides: canvasSettings.showSmartGuides ?? true,
        showSelectionBoundaries: canvasSettings.showSelectionBoundaries ?? true,
        showObjectOutlines: canvasSettings.showObjectOutlines ?? false,
        showLayerBoundaries: canvasSettings.showLayerBoundaries ?? false,
        showCanvasBackground: canvasSettings.showCanvasBackground ?? true,
      },
      savedSwatches,
      colorHistory,
      customPalettes,
      customShortcuts,
    });
  }, [
    theme,
    accent,
    density,
    canvasSettings.unit,
    canvasSettings.gridEnabled,
    canvasSettings.rulersEnabled,
    canvasSettings.guidesEnabled,
    canvasSettings.showSmartGuides,
    canvasSettings.showSelectionBoundaries,
    canvasSettings.showObjectOutlines,
    canvasSettings.showLayerBoundaries,
    canvasSettings.showCanvasBackground,
    savedSwatches,
    colorHistory,
    customPalettes,
    customShortcuts,
  ]);

  // Mark session active & clean exit handler
  useEffect(() => {
    markSessionActive();
    const onBeforeUnload = () => markSessionClean();
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  // Build full UDSProject object
  const buildCurrentProject = useCallback(
    (overrideObjects?: CanvasObject[]): UDSProject => ({
      version: '6.0.0',
      id: projectMeta.id,
      name: projectMeta.name,
      createdAt: projectMeta.createdAt,
      updatedAt: new Date().toISOString(),
      driveBackup: projectMeta.driveBackup,
      folder: projectMeta.folder || 'General',
      favorite: Boolean(projectMeta.favorite),
      archived: Boolean(projectMeta.archived),
      artboards,
      activeArtboardId,
      pages,
      activePageId,
      cadBlocks,
      cadXrefs,
      cadConstraints,
      lastConstraintSolve,
      versionHistory: projectMeta.versionHistory ?? [],
      layers: activeLayers,
      objects: overrideObjects ?? history.present.objects,
      canvasSettings,
    }),
    [
      activeArtboardId,
      activeLayers,
      activePageId,
      artboards,
      cadBlocks,
      cadConstraints,
      cadXrefs,
      canvasSettings,
      history.present.objects,
      lastConstraintSolve,
      pages,
      projectMeta,
    ]
  );

  // Debounced autosave whenever committed history or project metadata changes
  const latestProjectRef = useRef<UDSProject | null>(null);
  latestProjectRef.current = buildCurrentProject();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const proj = latestProjectRef.current;
      if (!proj) return;
      saveActiveProject(proj);
      setLastSavedText(
        `Saved ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [buildCurrentProject]);

  useEffect(() => {
    const onSaveUnload = () => {
      if (latestProjectRef.current) {
        saveActiveProject(latestProjectRef.current);
      }
    };
    window.addEventListener('beforeunload', onSaveUnload);
    return () => window.removeEventListener('beforeunload', onSaveUnload);
  }, []);

  // Local file autosave snapshots & linked disk file sync
  const localBackupPrefsRef = useRef<LocalBackupPrefs>(localBackupPrefs);
  localBackupPrefsRef.current = localBackupPrefs;
  const latestSnapshotMetaRef = useRef<LocalAutoSnapshotMeta | null>(null);
  const lastDiskSignatureRef = useRef<string>('');

  const handleUpdateLocalBackupPrefs = useCallback((next: LocalBackupPrefs) => {
    setLocalBackupPrefs(next);
    saveLocalBackupPrefs(next);
  }, []);

  useEffect(() => {
    listLocalSnapshots()
      .then((list) => {
        if (list[0]) {
          latestSnapshotMetaRef.current = list[0];
        }
      })
      .catch(() => {
        // ignore IDB read failure on init
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    const runAutosaveCycle = async () => {
      const proj = latestProjectRef.current;
      const prefs = localBackupPrefsRef.current;
      if (!proj || cancelled) return;

      let nextPrefs = prefs;
      let prefsChanged = false;

      if (
        prefs.autoSnapshotsEnabled &&
        shouldCreateAutoSnapshot(
          latestSnapshotMetaRef.current,
          proj,
          prefs.intervalSeconds * 1000
        )
      ) {
        try {
          const snap = await saveLocalSnapshot(proj, 'auto');
          if (cancelled) return;
          latestSnapshotMetaRef.current = snap;
          nextPrefs = { ...nextPrefs, lastSnapshotAt: snap.savedAt };
          prefsChanged = true;
        } catch {
          // ignore silent background snapshot error
        }
      }

      if (
        prefs.autoDiskSyncEnabled &&
        (prefs.linkedFileName || prefs.linkedNativePath)
      ) {
        const sig = computeProjectSignature(proj);
        if (sig !== lastDiskSignatureRef.current) {
          const res = await writeProjectToLinkedBackupFile(proj, prefs, false);
          if (!cancelled && res.ok && res.syncedAt) {
            lastDiskSignatureRef.current = sig;
            nextPrefs = { ...nextPrefs, lastDiskSyncAt: res.syncedAt };
            prefsChanged = true;
          }
        }
      }

      if (prefsChanged && !cancelled) {
        setLocalBackupPrefs(nextPrefs);
        saveLocalBackupPrefs(nextPrefs);
      }
    };

    const timer = window.setInterval(runAutosaveCycle, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  // Debounced disk sync whenever project changes and a local file is linked
  useEffect(() => {
    if (
      !localBackupPrefs.autoDiskSyncEnabled ||
      (!localBackupPrefs.linkedFileName && !localBackupPrefs.linkedNativePath)
    ) {
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const proj = latestProjectRef.current;
      const prefs = localBackupPrefsRef.current;
      if (!proj || cancelled) return;
      const sig = computeProjectSignature(proj);
      if (sig === lastDiskSignatureRef.current) return;
      const res = await writeProjectToLinkedBackupFile(proj, prefs, false);
      if (!cancelled && res.ok && res.syncedAt) {
        lastDiskSignatureRef.current = sig;
        const updated = { ...prefs, lastDiskSyncAt: res.syncedAt };
        setLocalBackupPrefs(updated);
        saveLocalBackupPrefs(updated);
      }
    }, 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    buildCurrentProject,
    localBackupPrefs.autoDiskSyncEnabled,
    localBackupPrefs.linkedFileName,
    localBackupPrefs.linkedNativePath,
  ]);

  const commitState = useCallback(
    (next: { layers?: Layer[]; objects?: CanvasObject[]; canvasSettings?: CanvasSettings }) => {
      setTransientObjects(null);
      setHistory((prev) => {
        const nextLayers = next.layers ?? prev.present.layers;
        const nextSettings = next.canvasSettings ?? prev.present.canvasSettings;
        const rawObjects = next.objects ?? prev.present.objects;
        const syncedObjects = recomputeAssociativeDimensions(rawObjects, nextSettings);
        return pushHistory(prev, {
          layers: nextLayers,
          objects: syncedObjects,
          canvasSettings: nextSettings,
        });
      });
    },
    []
  );

  const handlePreviewObjects = useCallback(
    (ids: string[], patch: Partial<CanvasObject>) => {
      const idSet = new Set(ids);
      setTransientObjects((prev) => {
        const base = prev ?? history.present.objects;
        if (!hasObjectPatchChanges(base, ids, patch)) return prev;
        return base.map((o) => (idSet.has(o.id) ? { ...o, ...patch } : o));
      });
    },
    [history.present.objects]
  );

  const recordColorHistory = useCallback((c?: string) => {
    if (!c || c === 'none' || c === 'transparent') return;
    setColorHistory((prev) => {
      if (prev[0] === c) return prev;
      return [c, ...prev.filter((item) => item !== c)].slice(0, 18);
    });
  }, []);

  const handleUpdateObjects = useCallback(
    (ids: string[], patch: Partial<CanvasObject>) => {
      const base = history.present.objects;
      if (!hasObjectPatchChanges(base, ids, patch)) {
        setTransientObjects(null);
        return;
      }
      if (patch.fill) recordColorHistory(patch.fill);
      if (patch.stroke) recordColorHistory(patch.stroke);
      if (patch.text?.color) recordColorHistory(patch.text.color);
      const idSet = new Set(ids);
      commitState({
        objects: base.map((o) => (idSet.has(o.id) ? { ...o, ...patch } : o)),
      });
    },
    [commitState, history.present.objects, recordColorHistory]
  );

  const handleUndo = useCallback(() => {
    setCropSession(null);
    setTransientObjects(null);
    setHistory((prev) => undoHistory(prev));
  }, []);

  const handleRedo = useCallback(() => {
    setCropSession(null);
    setTransientObjects(null);
    setHistory((prev) => redoHistory(prev));
  }, []);

  const updateCanvasSettings = useCallback(
    (patch: Partial<CanvasSettings>) => {
      commitState({ canvasSettings: { ...canvasSettings, ...patch } });
    },
    [canvasSettings, commitState]
  );

  const displayedObjects = useMemo(
    () => transientObjects ?? activeObjects,
    [activeObjects, transientObjects]
  );

  const selectedObjects = useMemo(
    () => displayedObjects.filter((o) => selectedIds.includes(o.id)),
    [displayedObjects, selectedIds]
  );

  const cropTarget = useMemo(
    () => (cropSession ? activeObjects.find((o) => o.id === cropSession.objectId) ?? null : null),
    [activeObjects, cropSession]
  );

  const enterCropMode = useCallback(
    (preferredObj?: CanvasObject) => {
      const selectedCroppable =
        preferredObj && isObjectCroppable(preferredObj)
          ? preferredObj
          : selectedObjects.find((o) => isObjectCroppable(o));
      const fallbackImage = [...activeObjects]
        .reverse()
        .find((o) => o.visible && !o.locked && o.kind === 'image');
      const fallbackAny = [...activeObjects]
        .reverse()
        .find((o) => o.visible && isObjectCroppable(o));
      const target = selectedCroppable ?? fallbackImage ?? fallbackAny ?? null;

      if (!target) {
        setPendingSymbol(null);
        setCropSession(null);
        setActiveTool('crop');
        showToast('Select an image or object to crop, or drag on canvas to crop region');
        return;
      }

      setPendingSymbol(null);
      setSelectedIds([target.id]);
      setActiveTool('crop');
      setCropSession({
        objectId: target.id,
        localRect: {
          x: 0,
          y: 0,
          width: Math.max(12, target.width),
          height: Math.max(12, target.height),
        },
        aspect: 'free',
      });
    },
    [activeObjects, selectedObjects, showToast]
  );

  const handleApplyCrop = useCallback(async () => {
    if (!cropSession || cropApplying) return;
    const target = activeObjects.find((o) => o.id === cropSession.objectId);
    if (!target) {
      setCropSession(null);
      setActiveTool('select');
      return;
    }
    setCropApplying(true);
    try {
      const croppedObj = await cropCanvasObject(target, cropSession.localRect);
      const nextObjects = activeObjects.map((o) =>
        o.id === target.id ? croppedObj : o
      );
      commitState({ objects: nextObjects });
      setSelectedIds([croppedObj.id]);
      setCropSession(null);
      setActiveTool('select');
      showToast(
        `Cropped "${target.name}" (${Math.round(croppedObj.width)}×${Math.round(croppedObj.height)} px)`
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to crop object');
    } finally {
      setCropApplying(false);
    }
  }, [activeObjects, commitState, cropApplying, cropSession, showToast]);

  const handleCancelCrop = useCallback(() => {
    setCropSession(null);
    setActiveTool('select');
  }, []);

  const handleDeleteSelection = useCallback(() => {
    if (selectedIds.length === 0) return;
    const remaining = activeObjects.filter((o) => !selectedIds.includes(o.id) || o.locked);
    commitState({ objects: remaining });
    setSelectedIds([]);
  }, [activeObjects, commitState, selectedIds]);

  const handleCopy = useCallback(() => {
    if (selectedObjects.length === 0) return;
    setClipboard(JSON.parse(JSON.stringify(selectedObjects)));
    showToast(`Copied ${selectedObjects.length} object(s)`);
  }, [selectedObjects, showToast]);

  const handlePaste = useCallback(() => {
    if (clipboard.length === 0) return;
    const pasted = duplicateObjects(clipboard, activeLayerId, 28);
    commitState({ objects: [...activeObjects, ...pasted] });
    setSelectedIds(pasted.map((o) => o.id));
  }, [activeLayerId, activeObjects, clipboard, commitState]);

  const handleDuplicate = useCallback(() => {
    if (selectedObjects.length === 0) return;
    const duped = duplicateObjects(selectedObjects, activeLayerId, 24);
    commitState({ objects: [...activeObjects, ...duped] });
    setSelectedIds(duped.map((o) => o.id));
  }, [activeLayerId, activeObjects, commitState, selectedObjects]);

  const handleGroup = useCallback(() => {
    if (selectedObjects.length < 2) return;
    const bounds = getSelectionBounds(selectedObjects);
    if (!bounds) return;
    const selSet = new Set(selectedIds);
    const children: CanvasObject[] = selectedObjects.map((o) => ({
      ...JSON.parse(JSON.stringify(o)),
      x: o.x - bounds.x,
      y: o.y - bounds.y,
    }));
    const groupObj: CanvasObject = {
      id: generateId('grp'),
      name: 'Group',
      kind: 'group',
      layerId: activeLayerId,
      x: bounds.x,
      y: bounds.y,
      width: bounds.width,
      height: bounds.height,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fill: 'none',
      stroke: 'none',
      strokeWidth: 0,
      strokeStyle: 'solid',
      children,
    };
    const next = [...activeObjects.filter((o) => !selSet.has(o.id)), groupObj];
    commitState({ objects: next });
    setSelectedIds([groupObj.id]);
  }, [activeLayerId, activeObjects, commitState, selectedIds, selectedObjects]);

  const handleUngroup = useCallback(() => {
    if (selectedObjects.length !== 1 || selectedObjects[0].kind !== 'group') return;
    const grp = selectedObjects[0];
    const ungrouped = (grp.children ?? []).map((child) => ({
      ...child,
      id: generateId('obj'),
      layerId: grp.layerId,
      x: child.x + grp.x,
      y: child.y + grp.y,
    }));
    const next = [...activeObjects.filter((o) => o.id !== grp.id), ...ungrouped];
    commitState({ objects: next });
    setSelectedIds(ungrouped.map((u) => u.id));
  }, [activeObjects, commitState, selectedObjects]);

  const handleSaveCustomShape = useCallback(() => {
    if (selectedObjects.length === 0) return;
    let copy: Omit<CanvasObject, 'id' | 'layerId' | 'x' | 'y'>;
    let label: string;
    let w: number;
    let h: number;

    if (selectedObjects.length === 1) {
      const target = selectedObjects[0];
      label = target.name || 'Custom Shape';
      w = target.width;
      h = target.height;
      copy = JSON.parse(JSON.stringify(target));
    } else {
      const bounds = getSelectionBounds(selectedObjects);
      if (!bounds) return;
      label = 'Custom Group';
      w = bounds.width;
      h = bounds.height;
      copy = {
        name: label,
        kind: 'group',
        width: bounds.width,
        height: bounds.height,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        children: selectedObjects.map((o) => ({
          ...JSON.parse(JSON.stringify(o)),
          x: o.x - bounds.x,
          y: o.y - bounds.y,
        })),
      };
    }

    const def: SymbolDefinition = {
      id: generateId('csym'),
      name: label,
      category: 'custom',
      defaultWidth: w,
      defaultHeight: h,
      defaultFill: copy.fill,
      defaultStroke: copy.stroke,
      ports: [
        { id: 'n', rx: 0.5, ry: 0 },
        { id: 'e', rx: 1, ry: 0.5 },
        { id: 's', rx: 0.5, ry: 1 },
        { id: 'w', rx: 0, ry: 0.5 },
      ],
      keywords: ['custom', label.toLowerCase()],
      customTemplate: copy,
    };
    const next = [...customSymbols, def];
    setCustomSymbols(next);
    saveCustomSymbols(next);
    showToast(`Saved "${label}" to Custom Library`);
  }, [customSymbols, selectedObjects, showToast]);

  const handleDeleteCustomSymbol = useCallback(
    (id: string) => {
      const next = customSymbols.filter((s) => s.id !== id);
      setCustomSymbols(next);
      saveCustomSymbols(next);
    },
    [customSymbols]
  );

  const insertShapeAt = useCallback(
    (variant: ShapeVariant, wx?: number, wy?: number) => {
      const defaults = getCanvaShapeDefaults(variant);
      const centerX =
        wx !== undefined
          ? wx
          : Math.round((320 - viewport.panX) / viewport.zoom);
      const centerY =
        wy !== undefined
          ? wy
          : Math.round((240 - viewport.panY) / viewport.zoom);

      const newObj: CanvasObject = {
        id: generateId('shp'),
        name: variant.charAt(0).toUpperCase() + variant.slice(1),
        kind: 'shape',
        shapeVariant: variant,
        layerId: activeLayerId,
        x: Math.round(centerX - defaults.width / 2),
        y: Math.round(centerY - defaults.height / 2),
        width: defaults.width,
        height: defaults.height,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: defaults.fill,
        stroke: defaults.stroke,
        strokeWidth: 2,
        strokeStyle: 'solid',
        cornerRadius: defaults.cornerRadius,
        polygonSides: defaults.polygonSides,
        starPoints: defaults.starPoints,
      };
      commitState({ objects: [...activeObjects, newObj] });
      setSelectedIds([newObj.id]);
      setPendingSymbol(null);
      setActiveTool('select');
    },
    [activeLayerId, activeObjects, commitState, viewport.panX, viewport.panY, viewport.zoom]
  );

  const loadProjectIntoStudio = useCallback((projRaw: UDSProject) => {
    const proj = normalizeProject(projRaw);
    setCropSession(null);
    setProjectMeta({
      id: proj.id,
      name: proj.name,
      createdAt: proj.createdAt,
      updatedAt: proj.updatedAt,
      driveBackup: proj.driveBackup,
      folder: proj.folder || 'General',
      favorite: Boolean(proj.favorite),
      archived: Boolean(proj.archived),
      versionHistory: proj.versionHistory ?? [],
    });
    setHistory(
      createHistoryState({
        layers: proj.layers.length ? proj.layers : [createDefaultLayer()],
        objects: proj.objects,
        canvasSettings: proj.canvasSettings,
      })
    );
    setArtboards(
      proj.artboards && proj.artboards.length > 0
        ? proj.artboards
        : [
            {
              id: 'artboard_main',
              name: 'Artboard 1',
              x: 0,
              y: 0,
              width: proj.canvasSettings.width || 1600,
              height: proj.canvasSettings.height || 1000,
              backgroundColor: proj.canvasSettings.backgroundColor,
            },
          ]
    );
    setActiveArtboardId(proj.activeArtboardId || proj.artboards?.[0]?.id || 'artboard_main');
    const nextPages =
      proj.pages && proj.pages.length > 0 ? proj.pages : [buildFallbackPage(proj.canvasSettings)];
    setPages(nextPages);
    setActivePageId(proj.activePageId || nextPages[0].id);
    setCadBlocks(proj.cadBlocks ?? []);
    setCadXrefs(proj.cadXrefs ?? []);
    setCadConstraints(proj.cadConstraints ?? []);
    setLastConstraintSolve(proj.lastConstraintSolve);
    setLastCadPoint(null);
    setCadCommandOutput('');
    setTransientObjects(null);
    setActiveLayerId(proj.layers[0]?.id ?? 'layer_1');
    setSelectedIds([]);
    setViewport({ panX: 40, panY: 40, zoom: 0.95 });
  }, []);

  const fitViewportForPage = useCallback((width: number, height: number) => {
    const vw = Math.max(280, window.innerWidth - (window.innerWidth >= 1024 ? 620 : 40));
    const vh = Math.max(240, window.innerHeight - 130);
    const zoom = Math.min(1.5, Math.max(0.2, Math.min(vw / (width + 96), vh / (height + 96))));
    const panX = Math.max(32, Math.round((vw - width * zoom) / 2));
    const panY = Math.max(32, Math.round((vh - height * zoom) / 2));
    setViewport({ panX, panY, zoom });
  }, []);

  const handleRestoreFromLocalBackup = useCallback(
    (restored: UDSProject) => {
      saveActiveProject(buildCurrentProject());
      setSavedProjects(loadAllSavedProjects());
      loadProjectIntoStudio(restored);
      if (!restored.canvasSettings.infiniteMode) {
        fitViewportForPage(restored.canvasSettings.width, restored.canvasSettings.height);
      }
      showToast(`Restored "${restored.name}" from local backup`);
    },
    [buildCurrentProject, fitViewportForPage, loadProjectIntoStudio, showToast]
  );

  const handleFitToScreen = useCallback(() => {
    const bounds = getSelectionBounds(activeObjects);
    if (!bounds) {
      if (!canvasSettings.infiniteMode) {
        fitViewportForPage(canvasSettings.width, canvasSettings.height);
      } else {
        setViewport({ panX: 40, panY: 40, zoom: 1 });
      }
      return;
    }
    const vw = window.innerWidth - (window.innerWidth >= 1024 ? 620 : 40);
    const vh = window.innerHeight - 120;
    const zoom = Math.min(2, Math.max(0.25, Math.min(vw / (bounds.width + 120), vh / (bounds.height + 120))));
    const panX = 40 - bounds.x * zoom + (vw - bounds.width * zoom) / 2;
    const panY = 30 - bounds.y * zoom + (vh - bounds.height * zoom) / 2;
    setViewport({ panX, panY, zoom });
  }, [activeObjects, canvasSettings.height, canvasSettings.infiniteMode, canvasSettings.width, fitViewportForPage]);

  const handleZoomIn = useCallback(
    () => setViewport((v) => ({ ...v, zoom: Math.min(5, Number((v.zoom * 1.2).toFixed(2))) })),
    []
  );
  const handleZoomOut = useCallback(
    () => setViewport((v) => ({ ...v, zoom: Math.max(0.1, Number((v.zoom / 1.2).toFixed(2))) })),
    []
  );
  const handleZoom100 = useCallback(() => setViewport((v) => ({ ...v, zoom: 1 })), []);
  const handleZoom200 = useCallback(() => setViewport((v) => ({ ...v, zoom: 2 })), []);
  const handleResetView = useCallback(() => setViewport({ panX: 40, panY: 40, zoom: 1 }), []);

  const handleFitSelection = useCallback(() => {
    const bounds = getSelectionBounds(selectedObjects);
    if (!bounds) {
      handleFitToScreen();
      return;
    }
    const vw = window.innerWidth - (window.innerWidth >= 1024 ? 620 : 40);
    const vh = window.innerHeight - 130;
    const zoom = Math.min(3, Math.max(0.2, Math.min(vw / (bounds.width + 120), vh / (bounds.height + 120))));
    const panX = 40 - bounds.x * zoom + (vw - bounds.width * zoom) / 2;
    const panY = 30 - bounds.y * zoom + (vh - bounds.height * zoom) / 2;
    setViewport({ panX, panY, zoom });
  }, [handleFitToScreen, selectedObjects]);

  const handleFitWidth = useCallback(() => {
    const vw = Math.max(280, window.innerWidth - (window.innerWidth >= 1024 ? 620 : 40));
    const zoom = Math.min(3, Math.max(0.15, vw / Math.max(200, canvasSettings.width + 80)));
    setViewport({ panX: 32, panY: 32, zoom });
  }, [canvasSettings.width]);

  const handleFitHeight = useCallback(() => {
    const vh = Math.max(240, window.innerHeight - 130);
    const zoom = Math.min(3, Math.max(0.15, vh / Math.max(200, canvasSettings.height + 80)));
    setViewport({ panX: 32, panY: 32, zoom });
  }, [canvasSettings.height]);

  const handleSelectAll = useCallback(() => {
    setSelectedIds(activeObjects.filter((o) => o.visible && !o.locked).map((o) => o.id));
  }, [activeObjects]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      const mod = e.ctrlKey || e.metaKey;
      const keyLower = e.key.toLowerCase();

      if (mod && keyLower === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
        return;
      }
      if ((mod && keyLower === 'y') || (mod && e.shiftKey && keyLower === 'z')) {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (mod && keyLower === 'n') {
        e.preventDefault();
        const blank = PROJECT_TEMPLATES.find((t) => t.id === 'tpl_blank')!.create();
        loadProjectIntoStudio(blank);
        showToast('Created new blank canvas');
        return;
      }
      if (mod && keyLower === 'a') {
        e.preventDefault();
        handleSelectAll();
        return;
      }
      if (mod && keyLower === 'f') {
        e.preventDefault();
        setFindOpen(true);
        return;
      }
      if (mod && keyLower === 'e') {
        e.preventDefault();
        setExportOpen(true);
        return;
      }
      if (mod && keyLower === '0') {
        e.preventDefault();
        handleFitToScreen();
        return;
      }
      if (mod && keyLower === '1') {
        e.preventDefault();
        handleZoom100();
        return;
      }
      if (mod && keyLower === 'c') {
        e.preventDefault();
        handleCopy();
        return;
      }
      if (mod && keyLower === 'x') {
        e.preventDefault();
        handleCopy();
        handleDeleteSelection();
        return;
      }
      if (mod && keyLower === 'v') {
        e.preventDefault();
        handlePaste();
        return;
      }
      if (mod && keyLower === 'd') {
        e.preventDefault();
        handleDuplicate();
        return;
      }
      if (mod && keyLower === 'g' && !e.shiftKey) {
        e.preventDefault();
        handleGroup();
        return;
      }
      if (mod && e.shiftKey && keyLower === 'g') {
        e.preventDefault();
        handleUngroup();
        return;
      }
      if (mod && e.altKey && keyLower === 's') {
        e.preventDefault();
        setCapturedInitialUrl(null);
        setCaptureOpen(true);
        return;
      }
      if (mod && !e.altKey && keyLower === 's') {
        e.preventDefault();
        saveActiveProject(buildCurrentProject());
        setSavedProjects(loadAllSavedProjects());
        showToast('Project saved locally');
        return;
      }
      if ((mod && e.shiftKey && keyLower === 'p') || (mod && !e.shiftKey && keyLower === 'k')) {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        return;
      }
      if (e.key === 'F8') {
        e.preventDefault();
        const nextVal = !(canvasSettings.orthoMode ?? false);
        updateCanvasSettings({ orthoMode: nextVal });
        showToast(`CAD Ortho Mode ${nextVal ? 'ON' : 'OFF'}`);
        return;
      }
      if (e.key === 'F10') {
        e.preventDefault();
        const nextVal = !(canvasSettings.polarTracking ?? true);
        updateCanvasSettings({ polarTracking: nextVal });
        showToast(`CAD Polar Tracking ${nextVal ? 'ON' : 'OFF'}`);
        return;
      }
      if (e.key === 'F11') {
        e.preventDefault();
        setFullscreenWorkspace((v) => !v);
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedIds.length > 0) {
          e.preventDefault();
          handleDeleteSelection();
        }
        return;
      }

      if (
        selectedIds.length > 0 &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const idSet = new Set(selectedIds);
        commitState({
          objects: activeObjects.map((o) => {
            if (!idSet.has(o.id) || o.locked) return o;
            if (o.kind === 'connector') {
              return {
                ...o,
                startX: (o.startX ?? o.x) + dx,
                startY: (o.startY ?? o.y) + dy,
                endX: (o.endX ?? o.x + o.width) + dx,
                endY: (o.endY ?? o.y + o.height) + dy,
                x: o.x + dx,
                y: o.y + dy,
              };
            }
            return { ...o, x: o.x + dx, y: o.y + dy };
          }),
        });
        return;
      }

      if (!mod) {
        const sc = { ...DEFAULT_SHORTCUTS, ...customShortcuts };
        const matchedAction = (Object.keys(sc) as ShortcutActionId[]).find(
          (id) => (sc[id] || '').toLowerCase() === keyLower
        );
        if (matchedAction === 'tool_select') {
          setCropSession(null);
          setActiveTool('select');
          return;
        }
        if (matchedAction === 'tool_editPath') {
          setCropSession(null);
          setActiveTool('editPath');
          return;
        }
        if (matchedAction === 'tool_lasso') {
          setCropSession(null);
          setActiveTool('lasso');
          return;
        }
        if (matchedAction === 'tool_brush') {
          setCropSession(null);
          setActiveTool('brush');
          return;
        }
        if (matchedAction === 'tool_pen') {
          setCropSession(null);
          setActiveTool('pen');
          return;
        }
        if (matchedAction === 'tool_text') {
          setCropSession(null);
          setActiveTool('text');
          return;
        }
        if (matchedAction === 'tool_rect') {
          setCropSession(null);
          setActiveTool('rect');
          return;
        }
        if (matchedAction === 'tool_circle') {
          setCropSession(null);
          setActiveTool('circle');
          return;
        }
        if (matchedAction === 'tool_crop') {
          enterCropMode();
          return;
        }
        if (matchedAction === 'toggle_grid') {
          updateCanvasSettings({ gridEnabled: !canvasSettings.gridEnabled });
          return;
        }
        if (matchedAction === 'toggle_rulers') {
          updateCanvasSettings({ rulersEnabled: !canvasSettings.rulersEnabled });
          return;
        }
        if (matchedAction === 'toggle_snap') {
          updateCanvasSettings({ snapToGrid: !canvasSettings.snapToGrid });
          return;
        }
        if (matchedAction === 'zoom_fit') {
          handleFitToScreen();
          return;
        }
        if (matchedAction === 'zoom_100') {
          handleZoom100();
          return;
        }
        if (keyLower === 'h') {
          setCropSession(null);
          setActiveTool('hand');
        } else if (keyLower === 'w') {
          setCropSession(null);
          setActiveTool('wire');
        } else if (keyLower === 'g') {
          updateCanvasSettings({ gridEnabled: !canvasSettings.gridEnabled });
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeObjects,
    buildCurrentProject,
    canvasSettings.gridEnabled,
    canvasSettings.orthoMode,
    canvasSettings.polarTracking,
    canvasSettings.rulersEnabled,
    canvasSettings.snapToGrid,
    commitState,
    customShortcuts,
    enterCropMode,
    handleCopy,
    handleDeleteSelection,
    handleDuplicate,
    handleFitToScreen,
    handleGroup,
    handlePaste,
    handleRedo,
    handleSelectAll,
    handleUndo,
    handleUngroup,
    handleZoom100,
    loadProjectIntoStudio,
    selectedIds,
    showToast,
    updateCanvasSettings,
  ]);

  const handleImportFiles = useCallback(
    async (files: FileList, cx?: number, cy?: number) => {
      const isDrop = cx !== undefined && cy !== undefined;
      const shouldOpenNewPage = !isDrop || activeObjects.length === 0;
      const importedPageObjects: CanvasObject[] = [];
      let nextOffsetY = 0;
      let firstFileName = '';

      for (const file of Array.from(files)) {
        try {
          const result = await importFileToStudio(
            file,
            activeLayerId,
            cx ?? 340,
            cy ?? 260,
            { maxDim: shouldOpenNewPage ? 1600 : 800 }
          );
          if (result.type === 'project') {
            saveActiveProject(buildCurrentProject());
            setSavedProjects(loadAllSavedProjects());
            loadProjectIntoStudio(result.project);
            showToast(`Opened project "${result.project.name}"`);
            return;
          }

          if (shouldOpenNewPage) {
            if (!firstFileName) firstFileName = file.name;
            for (const obj of result.objects) {
              const placed: CanvasObject = {
                ...obj,
                x: 0,
                y: nextOffsetY,
              };
              importedPageObjects.push(placed);
              nextOffsetY += placed.height + 24;
            }
          } else {
            commitState({ objects: [...activeObjects, ...result.objects] });
            setSelectedIds(result.objects.map((o) => o.id));
            setActiveTool('select');
            showToast(`Imported ${file.name}`);
          }
        } catch (err) {
          showToast(err instanceof Error ? err.message : `Failed to import ${file.name}`);
        }
      }

      if (shouldOpenNewPage && importedPageObjects.length > 0) {
        saveActiveProject(buildCurrentProject());
        setSavedProjects(loadAllSavedProjects());
        const pageW = Math.max(...importedPageObjects.map((o) => o.x + o.width));
        const pageH = Math.max(...importedPageObjects.map((o) => o.y + o.height));
        const cleanTitle = firstFileName.replace(/\.[^.]+$/, '') || 'Imported Image';
        const newProj = createProjectFromImageObjects(
          cleanTitle,
          importedPageObjects,
          pageW,
          pageH
        );
        loadProjectIntoStudio(newProj);
        fitViewportForPage(newProj.canvasSettings.width, newProj.canvasSettings.height);
        setSelectedIds([importedPageObjects[0].id]);
        setPendingSymbol(null);
        setActiveTool('select');
        showToast(
          importedPageObjects.length > 1
            ? `Opened ${importedPageObjects.length} pages/images in a new page`
            : `Opened "${firstFileName}" in a new page`
        );
      }
    },
    [
      activeLayerId,
      activeObjects,
      buildCurrentProject,
      commitState,
      fitViewportForPage,
      loadProjectIntoStudio,
      showToast,
    ]
  );

  const handleImportCapturedScreenshot = useCallback(
    (dataUrl: string, rawWidth: number, rawHeight: number) => {
      const existingLayer = activeLayers.find((l) => l.name === 'Screenshot Capture');
      const captureLayer = existingLayer ?? createDefaultLayer('Screenshot Capture');
      const nextLayers = existingLayer ? activeLayers : [...activeLayers, captureLayer];

      const maxDim = 920;
      const scale = Math.min(1, maxDim / Math.max(rawWidth, rawHeight, 1));
      const w = Math.max(40, Math.round(rawWidth * scale));
      const h = Math.max(40, Math.round(rawHeight * scale));

      const imgObj: CanvasObject = {
        id: generateId('shot'),
        name: `Screenshot ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        kind: 'image',
        layerId: captureLayer.id,
        x: 120,
        y: 100,
        width: w,
        height: h,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        imageDataUrl: dataUrl,
      };

      commitState({ layers: nextLayers, objects: [...activeObjects, imgObj] });
      setActiveLayerId(captureLayer.id);
      setSelectedIds([imgObj.id]);
      setActiveTool('select');
      showToast('Screenshot opened on "Screenshot Capture" layer');
    },
    [activeLayers, activeObjects, commitState, showToast]
  );

  // Listen for native Electron global shortcut captures
  useEffect(() => {
    const bridge = (window as unknown as {
      udsDesktop?: {
        onScreenshotCaptured?: (cb: (dataUrl: string) => void) => () => void;
      };
    }).udsDesktop;
    if (!bridge?.onScreenshotCaptured) return;
    const unsub = bridge.onScreenshotCaptured((dataUrl) => {
      setCapturedInitialUrl(dataUrl);
      setCaptureOpen(true);
    });
    return unsub;
  }, []);

  const startResizeLeft = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = leftDrawerWidth;
    const onMove = (ev: PointerEvent) => {
      setLeftDrawerWidth(Math.max(210, Math.min(420, startW + (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResizeRight = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = rightPanelWidth;
    const onMove = (ev: PointerEvent) => {
      setRightPanelWidth(Math.max(250, Math.min(440, startW - (ev.clientX - startX))));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleSelectModule = useCallback(
    (mod: StudioModuleId) => {
      if (mod === 'templates') {
        setTemplatesOpen(true);
        return;
      }
      if (mod === 'projects') {
        setSavedProjects(loadAllSavedProjects());
        setProjectsOpen(true);
        return;
      }
      if (mod === 'export') {
        setExportOpen(true);
        return;
      }
      if (mod === 'custom_shape') {
        setCustomShapeOpen(true);
        return;
      }
      if (mod === 'document_layout') {
        setDocumentLayoutOpen(true);
        return;
      }

      setStudioModule(mod);
      setCropSession(null);
      setPendingSymbol(null);

      if (mod === 'drawing') {
        setActiveTool('select');
      } else if (mod === 'design') {
        setLibraryOpen(true);
        setDrawerTab('elements');
        setInspectorTab('properties');
      } else if (mod === 'image_edit') {
        setInspectorTab('effects');
      } else if (mod === 'vector') {
        setActiveTool(
          selectedObjects.some((o) => o.kind === 'path' || o.kind === 'shape' || o.kind === 'freehand')
            ? 'editPath'
            : 'bezier'
        );
        setInspectorTab('properties');
      } else if (mod === 'diagrams') {
        setLibraryOpen(true);
        setDrawerTab('diagrams');
      } else if (mod === 'cad') {
        setActiveTool('cadDimension');
        setInspectorTab('canvas');
        setCadConsoleVisible(true);
      } else if (mod === 'ai_assistant') {
        setAiPanelOpen(true);
        if (typeof window !== 'undefined' && window.innerWidth < 1480) {
          setLibraryOpen(false);
        }
      }
    },
    [selectedObjects]
  );

  const handleEditPathNodes = useCallback(() => {
    setCropSession(null);
    setPendingSymbol(null);
    setActiveTool('editPath');
    setStudioModule('vector');
  }, []);

  const handleConvertToPath = useCallback(() => {
    if (selectedObjects.length === 0) return;
    const nextMap = new Map<string, CanvasObject>();
    for (const o of selectedObjects) {
      nextMap.set(
        o.id,
        o.kind === 'text' ? convertTextObjectToPath(o) : convertShapeToPath(o)
      );
    }
    const nextObjects = activeObjects.map((o) => nextMap.get(o.id) ?? o);
    commitState({ objects: nextObjects });
    setActiveTool('editPath');
    showToast('Converted selection to editable vector path');
  }, [activeObjects, commitState, selectedObjects, showToast]);

  const handleToggleOpenClosedPath = useCallback(() => {
    if (selectedObjects.length === 0) return;
    const idSet = new Set(selectedIds);
    const nextObjects = activeObjects.map((o) =>
      idSet.has(o.id) ? closeOrOpenPath(o) : o
    );
    commitState({ objects: nextObjects });
    showToast('Toggled open/closed path');
  }, [activeObjects, commitState, selectedIds, selectedObjects.length, showToast]);

  const handleOutlineStroke = useCallback(() => {
    if (selectedObjects.length === 0) return;
    const idSet = new Set(selectedIds);
    const nextObjects = activeObjects.map((o) =>
      idSet.has(o.id) ? expandStrokeToPath(o) : o
    );
    commitState({ objects: nextObjects });
    showToast('Outlined stroke to vector path');
  }, [activeObjects, commitState, selectedIds, selectedObjects.length, showToast]);

  const handleJoinPaths = useCallback(() => {
    if (selectedObjects.length < 2) {
      showToast('Select 2 paths to join');
      return;
    }
    const joined = joinPaths(selectedObjects[0], selectedObjects[1], activeLayerId);
    const removeSet = new Set([selectedObjects[0].id, selectedObjects[1].id]);
    const next = [...activeObjects.filter((o) => !removeSet.has(o.id)), joined];
    commitState({ objects: next });
    setSelectedIds([joined.id]);
    setActiveTool('editPath');
    showToast('Joined selected paths');
  }, [activeLayerId, activeObjects, commitState, selectedObjects, showToast]);

  const handleCreateCompoundPath = useCallback(() => {
    if (selectedObjects.length < 2) {
      showToast('Select 2 or more shapes/paths to create a compound path');
      return;
    }
    const comp = createCompoundPathObject(selectedObjects, activeLayerId);
    if (!comp) {
      showToast('Could not create compound path from selection');
      return;
    }
    const selSet = new Set(selectedIds);
    const next = [...activeObjects.filter((o) => !selSet.has(o.id)), comp];
    commitState({ objects: next });
    setSelectedIds([comp.id]);
    showToast('Created compound vector path');
  }, [activeLayerId, activeObjects, commitState, selectedIds, selectedObjects, showToast]);

  const handleAlignToTarget = useCallback(
    (mode: AlignMode, target: AlignTarget) => {
      commitState({
        objects: alignObjectsToTarget(
          activeObjects,
          selectedIds,
          mode,
          target,
          canvasSettings.width,
          canvasSettings.height,
          selectedIds[0]
        ),
      });
    },
    [activeObjects, canvasSettings.height, canvasSettings.width, commitState, selectedIds]
  );

  const handleMatchSizes = useCallback(
    (dim: 'width' | 'height' | 'both') => {
      commitState({ objects: matchObjectSizes(activeObjects, selectedIds, dim) });
      showToast(`Matched object ${dim}`);
    },
    [activeObjects, commitState, selectedIds, showToast]
  );

  const handleAutoLayoutDiagram = useCallback(
    (layout: 'grid' | 'row' | 'col') => {
      const mapped = layout === 'col' ? 'column' : layout;
      commitState({ objects: autoLayoutDiagramTree(activeObjects, selectedIds, mapped) });
      showToast(`Applied diagram auto-layout (${layout})`);
    },
    [activeObjects, commitState, selectedIds, showToast]
  );

  const handleDuplicateLayer = useCallback(
    (layerId: string) => {
      const res = duplicateLayerWithObjects(activeLayers, activeObjects, layerId);
      commitState({ layers: res.layers, objects: res.objects });
      setActiveLayerId(res.newLayerId);
      showToast('Duplicated layer');
    },
    [activeLayers, activeObjects, commitState, showToast]
  );

  const handleGroupLayers = useCallback(
    (ids: string[]) => {
      if (ids.length < 2) return;
      const nextLayers = groupLayersIntoFolder(activeLayers, ids, 'Layer Group');
      commitState({ layers: nextLayers });
      showToast(`Grouped ${ids.length} layers`);
    },
    [activeLayers, commitState, showToast]
  );

  const handleMergeSelectedLayers = useCallback(
    (ids: string[]) => {
      if (ids.length < 2) return;
      const res = mergeSelectedLayers(activeLayers, activeObjects, ids);
      commitState({ layers: res.layers, objects: res.objects });
      setActiveLayerId(res.activeLayerId);
      showToast('Merged selected layers');
    },
    [activeLayers, activeObjects, commitState, showToast]
  );

  const handleMergeVisibleLayers = useCallback(() => {
    const res = mergeVisibleLayers(activeLayers, activeObjects);
    commitState({ layers: res.layers, objects: res.objects });
    setActiveLayerId(res.activeLayerId);
    showToast('Merged visible layers');
  }, [activeLayers, activeObjects, commitState, showToast]);

  const handleFlattenLayers = useCallback(() => {
    const res = flattenAllLayers(activeLayers, activeObjects);
    commitState({ layers: res.layers, objects: res.objects });
    setActiveLayerId(res.activeLayerId);
    showToast('Flattened visible layers');
  }, [activeLayers, activeObjects, commitState, showToast]);

  const handleAutoBrightenImage = useCallback(() => {
    const imgs = selectedObjects.filter((o) => o.kind === 'image');
    if (imgs.length === 0) return;
    const idSet = new Set(imgs.map((o) => o.id));
    commitState({
      objects: activeObjects.map((o) => {
        if (!idSet.has(o.id)) return o;
        const adj = o.imageAdjustments ?? createDefaultImageAdjustments();
        return {
          ...o,
          imageAdjustments: {
            ...adj,
            brightness: Math.min(100, adj.brightness + 20),
            contrast: Math.min(100, adj.contrast + 8),
          },
        };
      }),
    });
    showToast('Applied Auto-Brighten (+20)');
  }, [activeObjects, commitState, selectedObjects, showToast]);

  const handleBooleanOp = useCallback(
    (op: BooleanOpType) => {
      if (selectedObjects.length < 2) {
        showToast('Select 2 or more shapes to run a Boolean operation');
        return;
      }
      const resObj = executeBooleanOperation(selectedObjects, op, activeLayerId);
      if (!resObj) {
        showToast('Could not combine the selected objects with this Boolean operation');
        return;
      }
      const selSet = new Set(selectedIds);
      const next = [...activeObjects.filter((o) => !selSet.has(o.id)), resObj];
      commitState({ objects: next });
      setSelectedIds([resObj.id]);
      showToast(`Applied Boolean ${op}`);
    },
    [activeLayerId, activeObjects, commitState, selectedIds, selectedObjects, showToast]
  );

  const handleConvertTextToPath = useCallback(() => {
    const textObjs = selectedObjects.filter((o) => o.kind === 'text');
    if (textObjs.length === 0) return;
    const textIds = new Set(textObjs.map((o) => o.id));
    const convertedMap = new Map(textObjs.map((o) => [o.id, convertTextObjectToPath(o)]));
    const nextObjects = activeObjects.map((o) => convertedMap.get(o.id) ?? o);
    const nextIds = Array.from(convertedMap.values()).map((c) => c.id);
    commitState({ objects: nextObjects });
    setSelectedIds(nextIds.length ? nextIds : selectedIds.filter((id) => !textIds.has(id)));
    showToast('Converted text to editable vector path');
  }, [activeObjects, commitState, selectedIds, selectedObjects, showToast]);

  const handleRemoveImageBackground = useCallback(async () => {
    const target = selectedObjects.find((o) => o.kind === 'image' && o.imageDataUrl);
    if (!target || !target.imageDataUrl) return;
    try {
      const nextUrl = await removeImageBackgroundPng(target.imageDataUrl, 36);
      commitState({
        objects: activeObjects.map((o) =>
          o.id === target.id ? { ...o, imageDataUrl: nextUrl } : o
        ),
      });
      showToast(`Removed background from "${target.name}"`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Background removal failed');
    }
  }, [activeObjects, commitState, selectedObjects, showToast]);

  const handleBakeImageAdjustments = useCallback(async () => {
    const target = selectedObjects.find((o) => o.kind === 'image' && o.imageDataUrl);
    if (!target || !target.imageDataUrl) return;
    try {
      const res = await bakeImageAdjustmentsToPng(
        target.imageDataUrl,
        target.imageAdjustments ?? createDefaultImageAdjustments()
      );
      commitState({
        objects: activeObjects.map((o) =>
          o.id === target.id
            ? {
                ...o,
                imageDataUrl: res.dataUrl,
                imageAdjustments: createDefaultImageAdjustments(),
              }
            : o
        ),
      });
      showToast(`Baked filters & mask into "${target.name}" PNG`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to bake image effects');
    }
  }, [activeObjects, commitState, selectedObjects, showToast]);

  const handleResizeImagePixels = useCallback(
    async (w: number, h: number) => {
      const target = selectedObjects.find((o) => o.kind === 'image' && o.imageDataUrl);
      if (!target || !target.imageDataUrl) return;
      try {
        const nextUrl = await resizeImageDataUrl(target.imageDataUrl, w, h);
        commitState({
          objects: activeObjects.map((o) =>
            o.id === target.id ? { ...o, imageDataUrl: nextUrl, width: w, height: h } : o
          ),
        });
        showToast(`Resampled image to ${w}×${h} px`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Image resize failed');
      }
    },
    [activeObjects, commitState, selectedObjects, showToast]
  );

  const handleRotateImagePixels = useCallback(
    async (angle: number) => {
      const target = selectedObjects.find((o) => o.kind === 'image' && o.imageDataUrl);
      if (!target || !target.imageDataUrl) return;
      try {
        const res = await rotateImagePixelsPng(target.imageDataUrl, angle);
        const ratio = res.width / Math.max(1, res.height);
        const nextW = Math.round(target.height);
        const nextH = Math.max(16, Math.round(nextW / ratio));
        commitState({
          objects: activeObjects.map((o) =>
            o.id === target.id
              ? { ...o, imageDataUrl: res.dataUrl, width: nextW, height: nextH }
              : o
          ),
        });
        showToast(`Rotated "${target.name}" pixels by ${angle}°`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Image pixel rotation failed');
      }
    },
    [activeObjects, commitState, selectedObjects, showToast]
  );

  const handlePerspectiveWarpImage = useCallback(
    async (skewRatio: number) => {
      const target = selectedObjects.find((o) => o.kind === 'image' && o.imageDataUrl);
      if (!target || !target.imageDataUrl) return;
      try {
        const inset = Math.max(0.02, Math.min(0.32, Math.abs(skewRatio)));
        const quad: [
          { x: number; y: number },
          { x: number; y: number },
          { x: number; y: number },
          { x: number; y: number }
        ] =
          skewRatio >= 0
            ? [
                { x: inset, y: 0 },
                { x: 1 - inset, y: 0 },
                { x: 1, y: 1 },
                { x: 0, y: 1 },
              ]
            : [
                { x: 0, y: 0 },
                { x: 1, y: 0 },
                { x: 1 - inset, y: 1 },
                { x: inset, y: 1 },
              ];
        const nextUrl = await perspectiveWarpImagePng(
          target.imageDataUrl,
          quad,
          Math.min(1200, Math.round(target.width)),
          Math.min(1200, Math.round(target.height))
        );
        commitState({
          objects: activeObjects.map((o) =>
            o.id === target.id ? { ...o, imageDataUrl: nextUrl } : o
          ),
        });
        showToast('Applied perspective tilt warp');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Perspective warp failed');
      }
    },
    [activeObjects, commitState, selectedObjects, showToast]
  );

  const handleExportDxf = useCallback(() => {
    const dxf = exportObjectsToDxf(activeObjects);
    const blob = new Blob([dxf], { type: 'application/dxf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectMeta.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'cad-drawing'}.dxf`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Exported AutoCAD DXF file');
  }, [activeObjects, projectMeta.name, showToast]);

  const handleSaveSnapshot = useCallback(
    (label?: string) => {
      const currentProj = buildCurrentProject();
      const snap = createProjectSnapshot(
        currentProj,
        label || `Snapshot ${(projectMeta.versionHistory?.length ?? 0) + 1}`
      );
      const nextHistory = [snap, ...(projectMeta.versionHistory ?? [])].slice(0, 25);
      setProjectMeta((p) => ({ ...p, versionHistory: nextHistory }));
      const updatedProj: UDSProject = { ...currentProj, versionHistory: nextHistory };
      saveActiveProject(updatedProj);
      setSavedProjects(loadAllSavedProjects());
      showToast(`Saved version snapshot "${snap.label}"`);
    },
    [buildCurrentProject, projectMeta.versionHistory, showToast]
  );

  const handleRestoreSnapshot = useCallback(
    (snapId: string) => {
      const snap = (projectMeta.versionHistory ?? []).find((s) => s.id === snapId);
      if (!snap) return;
      commitState({
        layers: snap.layers,
        objects: snap.objects,
        canvasSettings: snap.canvasSettings,
      });
      setSelectedIds([]);
      showToast(`Restored snapshot "${snap.label}"`);
    },
    [commitState, projectMeta.versionHistory, showToast]
  );

  const handleToggleProjectFavorite = useCallback((id: string) => {
    setSavedProjects((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, favorite: !p.favorite } : p));
      const changed = next.find((p) => p.id === id);
      if (changed) upsertProjectInLibrary(changed);
      return next;
    });
    setProjectMeta((prev) => (prev.id === id ? { ...prev, favorite: !prev.favorite } : prev));
  }, []);

  const handleSetProjectFolder = useCallback((id: string, folder: string) => {
    const clean = folder.trim() || 'General';
    setSavedProjects((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, folder: clean } : p));
      const changed = next.find((p) => p.id === id);
      if (changed) upsertProjectInLibrary(changed);
      return next;
    });
    setProjectMeta((prev) => (prev.id === id ? { ...prev, folder: clean } : prev));
  }, []);

  const handleDuplicateProject = useCallback(
    (proj: UDSProject) => {
      duplicateSavedProject(proj);
      setSavedProjects(loadAllSavedProjects());
      showToast(`Duplicated "${proj.name}"`);
    },
    [showToast]
  );

  const handleAddArtboard = useCallback(() => {
    const rightMost = artboards.reduce((m, ab) => Math.max(m, ab.x + ab.width), 0);
    const created: Artboard = {
      id: generateId('ab'),
      name: `Artboard ${artboards.length + 1}`,
      x: rightMost + 80,
      y: 0,
      width: canvasSettings.width || 1200,
      height: canvasSettings.height || 800,
      backgroundColor: canvasSettings.backgroundColor,
    };
    setArtboards((prev) => [...prev, created]);
    setActiveArtboardId(created.id);
    showToast(`Added ${created.name}`);
  }, [artboards, canvasSettings.backgroundColor, canvasSettings.height, canvasSettings.width, showToast]);

  const handleDeleteArtboard = useCallback(
    (id: string) => {
      if (artboards.length <= 1) return;
      const remaining = artboards.filter((a) => a.id !== id);
      setArtboards(remaining);
      if (activeArtboardId === id) {
        setActiveArtboardId(remaining[0].id);
      }
    },
    [activeArtboardId, artboards]
  );

  const handleSaveCustomBrush = useCallback(
    (preset: CustomBrushPreset) => {
      const next = [...customBrushes, preset];
      setCustomBrushes(next);
      saveCustomBrushes(next);
      showToast(`Saved custom brush "${preset.name}"`);
    },
    [customBrushes, showToast]
  );

  const handleDeleteCustomBrush = useCallback(
    (id: string) => {
      const next = customBrushes.filter((b) => b.id !== id);
      setCustomBrushes(next);
      saveCustomBrushes(next);
    },
    [customBrushes]
  );

  const aiContextSummary: AICanvasContextSummary = useMemo(
    () => ({
      projectName: projectMeta.name,
      activeModule: studioModule,
      objectCount: activeObjects.length,
      selectedCount: selectedIds.length,
      selectedNames: selectedObjects.map((o) => o.name),
      canvasWidth: canvasSettings.width,
      canvasHeight: canvasSettings.height,
      unit: canvasSettings.unit,
    }),
    [
      activeObjects.length,
      canvasSettings.height,
      canvasSettings.unit,
      canvasSettings.width,
      projectMeta.name,
      selectedIds.length,
      selectedObjects,
      studioModule,
    ]
  );

  const handleApplyAIPlan = useCallback(
    (plan: AIDesignPlan) => {
      const currentProj = buildCurrentProject();
      const { nextProject, addedIds, switchModule } = executeAIDesignPlan(
        currentProj,
        plan,
        activeLayerId,
        selectedIds
      );
      commitState({
        layers: nextProject.layers,
        objects: nextProject.objects,
        canvasSettings: nextProject.canvasSettings,
      });
      if (addedIds.length > 0) {
        setSelectedIds(addedIds);
      }
      if (switchModule) {
        setStudioModule(switchModule);
        if (switchModule === 'vector') {
          setInspectorTab('properties');
        }
      }
      showToast(`Applied AI design plan: ${plan.objective}`);
    },
    [activeLayerId, buildCurrentProject, commitState, selectedIds, showToast]
  );

  const handleToggleProjectArchive = useCallback((id: string) => {
    setSavedProjects((prev) => {
      const next = prev.map((p) => (p.id === id ? { ...p, archived: !p.archived } : p));
      const changed = next.find((p) => p.id === id);
      if (changed) upsertProjectInLibrary(changed);
      return next;
    });
    setProjectMeta((prev) => (prev.id === id ? { ...prev, archived: !prev.archived } : prev));
  }, []);

  const handleRefinePath = useCallback(() => {
    if (selectedObjects.length === 0) return;
    const idSet = new Set(selectedIds);
    const nextObjects = activeObjects.map((o) => {
      if (!idSet.has(o.id)) return o;
      const base = o.points && o.points.length >= 2 ? o : convertShapeToPath(o);
      if (!base.points || base.points.length < 2) return o;
      return {
        ...base,
        kind: 'path' as const,
        points: refinePathPoints(base.points, Boolean(base.closed), 1),
        smoothBezier: true,
      };
    });
    commitState({ objects: nextObjects });
    showToast('Smoothed & refined vector anchor curve');
  }, [activeObjects, commitState, selectedIds, selectedObjects.length, showToast]);

  const handleBreakAnchorHandles = useCallback(() => {
    if (selectedObjects.length === 0) return;
    const idSet = new Set(selectedIds);
    const nextObjects = activeObjects.map((o) => {
      if (!idSet.has(o.id)) return o;
      const pts = o.points ?? [];
      if (pts.length === 0) return o;
      let cur = o;
      for (let i = 0; i < pts.length; i++) {
        cur = breakAnchorHandles(cur, i);
      }
      return cur;
    });
    commitState({ objects: nextObjects });
    showToast('Converted anchor handles to crisp corners');
  }, [activeObjects, commitState, selectedIds, selectedObjects.length, showToast]);

  const handleDuplicateAlongPath = useCallback(() => {
    if (selectedObjects.length < 2) {
      showToast('Select a source object and a target path (2 objects)');
      return;
    }
    const source = selectedObjects[0];
    const pathTarget = selectedObjects[1];
    const clones = duplicateAlongPath(source, pathTarget, 6, activeLayerId);
    if (clones.length === 0) {
      showToast('Could not distribute duplicates along selected target path');
      return;
    }
    commitState({ objects: [...activeObjects, ...clones] });
    setSelectedIds(clones.map((c) => c.id));
    showToast(`Duplicated ${clones.length} copies along "${pathTarget.name}"`);
  }, [activeLayerId, activeObjects, commitState, selectedObjects, showToast]);

  const handleExecuteCadCommand = useCallback(
    (rawInput: string) => {
      const res = executeCadCommand({
        rawInput,
        objects: activeObjects,
        selectedIds,
        activeLayerId,
        settings: canvasSettings,
        lastPoint: lastCadPoint ?? undefined,
      });
      setCadCommandOutput(res.message);
      if (res.lastPoint) setLastCadPoint(res.lastPoint);
      if (res.activateTool) {
        setActiveTool(res.activateTool);
      } else if (res.selectIds && res.selectIds.length > 0) {
        setActiveTool('select');
      }
      if (res.nextObjects) commitState({ objects: res.nextObjects });
      if (res.selectIds) setSelectedIds(res.selectIds);
      if (!res.ok) {
        showToast(res.message);
      }
    },
    [activeLayerId, activeObjects, canvasSettings, commitState, lastCadPoint, selectedIds, showToast]
  );

  const handleSolveCadConstraints = useCallback(
    (overrideList?: CadConstraint[]) => {
      const list = overrideList ?? cadConstraints;
      const solved = solveCadConstraints(activeObjects, list, canvasSettings);
      commitState({ objects: solved.objects });
      setLastConstraintSolve(solved.result);
      showToast(solved.result.message);
    },
    [activeObjects, cadConstraints, canvasSettings, commitState, showToast]
  );

  const handleAddCadConstraint = useCallback(
    (type: CadConstraintType, targetValue?: number) => {
      const binaryTypes: CadConstraintType[] = [
        'coincident',
        'parallel',
        'perpendicular',
        'tangent',
        'concentric',
        'equalLength',
        'equalRadius',
        'symmetric',
      ];
      if (binaryTypes.includes(type) && selectedIds.length < 2) {
        showToast(`Select at least 2 objects for a "${type}" constraint`);
        return;
      }
      if (selectedIds.length === 0) {
        showToast('Select at least 1 object to apply a constraint');
        return;
      }
      const nextConstraint: CadConstraint = {
        id: generateId('cst'),
        type,
        objectIds: binaryTypes.includes(type) ? selectedIds.slice(0, 2) : [selectedIds[0]],
        targetValue,
        unit: canvasSettings.unit,
        enabled: true,
        label:
          targetValue !== undefined
            ? `${type} (${targetValue}${type === 'angle' ? '°' : ` ${canvasSettings.unit}`})`
            : type,
      };
      const nextList = [...cadConstraints, nextConstraint];
      setCadConstraints(nextList);
      handleSolveCadConstraints(nextList);
    },
    [cadConstraints, canvasSettings.unit, handleSolveCadConstraints, selectedIds, showToast]
  );

  const handleToggleCadConstraint = useCallback(
    (id: string) => {
      const nextList = cadConstraints.map((c) =>
        c.id === id ? { ...c, enabled: !c.enabled } : c
      );
      setCadConstraints(nextList);
      handleSolveCadConstraints(nextList);
    },
    [cadConstraints, handleSolveCadConstraints]
  );

  const handleRemoveCadConstraint = useCallback(
    (id: string) => {
      const nextList = cadConstraints.filter((c) => c.id !== id);
      setCadConstraints(nextList);
      if (nextList.length === 0) {
        setLastConstraintSolve(undefined);
      } else {
        handleSolveCadConstraints(nextList);
      }
    },
    [cadConstraints, handleSolveCadConstraints]
  );

  const handleCreateCadBlock = useCallback(() => {
    if (selectedObjects.length === 0) {
      showToast('Select 1 or more objects to create a CAD block');
      return;
    }
    const block = createCadBlockFromSelection(`Block ${cadBlocks.length + 1}`, selectedObjects);
    if (!block) return;
    setCadBlocks((prev) => [...prev, block]);
    const inst = instantiateCadBlock(block, block.baseX, block.baseY, activeLayerId, 1);
    const selSet = new Set(selectedIds);
    commitState({
      objects: [...activeObjects.filter((o) => !selSet.has(o.id)), inst],
    });
    setSelectedIds([inst.id]);
    showToast(`Created CAD Block "${block.name}"`);
  }, [activeLayerId, activeObjects, cadBlocks.length, commitState, selectedIds, selectedObjects, showToast]);

  const handleInsertCadBlock = useCallback(
    (blockId: string) => {
      const block = cadBlocks.find((b) => b.id === blockId);
      if (!block) return;
      const cx = Math.round((360 - viewport.panX) / viewport.zoom);
      const cy = Math.round((240 - viewport.panY) / viewport.zoom);
      const inst = instantiateCadBlock(block, cx, cy, activeLayerId, 1);
      commitState({ objects: [...activeObjects, inst] });
      setSelectedIds([inst.id]);
      setActiveTool('select');
      showToast(`Inserted instance of "${block.name}"`);
    },
    [activeLayerId, activeObjects, cadBlocks, commitState, showToast, viewport.panX, viewport.panY, viewport.zoom]
  );

  const handleExplodeCadBlock = useCallback(() => {
    const inst = selectedObjects.find((o) => o.kind === 'group' && (o.blockId || o.children?.length));
    if (!inst) {
      showToast('Select a CAD Block instance or group to explode');
      return;
    }
    const exploded = explodeCadBlockInstance(inst);
    commitState({
      objects: [...activeObjects.filter((o) => o.id !== inst.id), ...exploded],
    });
    setSelectedIds(exploded.map((e) => e.id));
    showToast(`Exploded "${inst.name}" into ${exploded.length} objects`);
  }, [activeObjects, commitState, selectedObjects, showToast]);

  const handleRenameCadBlock = useCallback((blockId: string, name: string) => {
    setCadBlocks((prev) =>
      prev.map((b) =>
        b.id === blockId ? { ...b, name, updatedAt: new Date().toISOString() } : b
      )
    );
  }, []);

  const handleDeleteCadBlock = useCallback(
    (blockId: string) => {
      setCadBlocks((prev) => prev.filter((b) => b.id !== blockId));
      showToast('Removed CAD block definition');
    },
    [showToast]
  );

  const handleAttachCadXrefFile = useCallback(
    async (file: File) => {
      try {
        const lower = file.name.toLowerCase();
        const isDxf = lower.endsWith('.dxf');
        const dataUrl = isDxf
          ? undefined
          : await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(String(reader.result));
              reader.onerror = () => reject(new Error('Failed to read XRef file'));
              reader.readAsDataURL(file);
            });
        const xref: CadExternalReference = {
          id: generateId('xref'),
          name: file.name,
          sourceType: lower.endsWith('.svg') ? 'svg' : isDxf ? 'dxf' : 'image',
          dataUrl,
          x: 80,
          y: 80,
          scale: 1,
          opacity: 0.72,
          visible: true,
          status: 'loaded',
        };
        setCadXrefs((prev) => [...prev, xref]);
        if (isDxf) {
          const dxfText = await file.text();
          const dxfObjs = importDxfToObjects(dxfText, activeLayerId);
          if (dxfObjs.length > 0) {
            const bounds = getSelectionBounds(dxfObjs);
            const xrefGroup: CanvasObject = {
              id: generateId('xref_dxf'),
              name: `XRef DXF: ${file.name}`,
              kind: 'group',
              layerId: activeLayerId,
              x: bounds?.x ?? 80,
              y: bounds?.y ?? 80,
              width: Math.max(40, bounds?.width ?? 320),
              height: Math.max(40, bounds?.height ?? 240),
              rotation: 0,
              opacity: xref.opacity,
              visible: true,
              locked: true,
              fill: 'none',
              stroke: '#0284c7',
              strokeWidth: 1,
              strokeStyle: 'dashed',
              xrefId: xref.id,
              children: dxfObjs,
            };
            commitState({ objects: [...activeObjects, xrefGroup] });
          }
        } else if (dataUrl) {
          const refObj: CanvasObject = {
            id: generateId('xref_obj'),
            name: `XRef: ${file.name}`,
            kind: 'image',
            layerId: activeLayerId,
            x: xref.x,
            y: xref.y,
            width: 480,
            height: 360,
            rotation: 0,
            opacity: xref.opacity,
            visible: true,
            locked: true,
            fill: 'none',
            stroke: '#0284c7',
            strokeWidth: 1,
            strokeStyle: 'dashed',
            imageDataUrl: dataUrl,
            xrefId: xref.id,
          };
          commitState({ objects: [...activeObjects, refObj] });
        }
        showToast(`Attached External Reference "${file.name}"`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not attach XRef');
      }
    },
    [activeLayerId, activeObjects, commitState, showToast]
  );

  const handleToggleCadXref = useCallback(
    (id: string) => {
      let nextVis = true;
      setCadXrefs((prev) =>
        prev.map((x) => {
          if (x.id !== id) return x;
          nextVis = !x.visible;
          return { ...x, visible: nextVis };
        })
      );
      commitState({
        objects: activeObjects.map((o) =>
          o.xrefId === id ? { ...o, visible: nextVis } : o
        ),
      });
    },
    [activeObjects, commitState]
  );

  const handleUpdateCadXref = useCallback(
    (id: string, patch: Partial<CadExternalReference>) => {
      setCadXrefs((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
      commitState({
        objects: activeObjects.map((o) =>
          o.xrefId === id
            ? {
                ...o,
                ...(patch.opacity !== undefined ? { opacity: patch.opacity } : {}),
                ...(patch.visible !== undefined ? { visible: patch.visible } : {}),
              }
            : o
        ),
      });
    },
    [activeObjects, commitState]
  );

  const handleRemoveCadXref = useCallback(
    (id: string) => {
      setCadXrefs((prev) => prev.filter((x) => x.id !== id));
      commitState({
        objects: activeObjects.filter((o) => o.xrefId !== id),
      });
      showToast('Removed External Reference');
    },
    [activeObjects, commitState, showToast]
  );

  const handleAddAssociativeDim = useCallback(
    (targetId: string, dimensionType: CadDimensionType) => {
      const target = activeObjects.find((o) => o.id === targetId);
      if (!target) return;
      const dimObj = createAssociativeDimensionForObject(
        target,
        dimensionType,
        activeLayerId,
        canvasSettings
      );
      commitState({ objects: [...activeObjects, dimObj] });
      setSelectedIds([dimObj.id]);
      setActiveTool('select');
      showToast(`Added associative ${dimensionType} dimension`);
    },
    [activeLayerId, activeObjects, canvasSettings, commitState, showToast]
  );

  const handleReattachCadDimension = useCallback(
    (dimId: string, targetId: string) => {
      const dim = activeObjects.find((o) => o.id === dimId);
      const target = activeObjects.find((o) => o.id === targetId);
      if (!dim || !target) return;
      const updatedDim = reattachCadDimensionToObject(dim, target, canvasSettings);
      commitState({
        objects: activeObjects.map((o) => (o.id === dimId ? updatedDim : o)),
      });
      showToast(`Re-attached dimension to "${target.name}"`);
    },
    [activeObjects, canvasSettings, commitState, showToast]
  );

  const handleDetachCadDimensionToStatic = useCallback(
    (dimId: string) => {
      const dim = activeObjects.find((o) => o.id === dimId);
      if (!dim) return;
      const staticDim = detachCadDimensionToStatic(dim);
      commitState({
        objects: activeObjects.map((o) => (o.id === dimId ? staticDim : o)),
      });
      showToast('Converted dimension to static');
    },
    [activeObjects, commitState, showToast]
  );

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) || pages[0],
    [activePageId, pages]
  );

  const handleSelectPage = useCallback(
    (pageId: string) => {
      setActivePageId(pageId);
      const target = pages.find((p) => p.id === pageId);
      if (target) {
        updateCanvasSettings({
          infiniteMode: false,
          width: target.widthPx,
          height: target.heightPx,
        });
      }
    },
    [pages, updateCanvasSettings]
  );

  const handleAddPage = useCallback(() => {
    const base = activePage ?? buildFallbackPage(canvasSettings);
    const created: DocumentPage = {
      ...base,
      id: generateId('page'),
      name: `Page ${pages.length + 1}`,
    };
    setPages((prev) => [...prev, created]);
    setActivePageId(created.id);
    showToast(`Added ${created.name}`);
  }, [activePage, canvasSettings, pages.length, showToast]);

  const handleDuplicatePage = useCallback(
    (pageId: string) => {
      const target = pages.find((p) => p.id === pageId);
      if (!target) return;
      const copy: DocumentPage = {
        ...target,
        id: generateId('page'),
        name: `${target.name} Copy`,
      };
      setPages((prev) => [...prev, copy]);
      setActivePageId(copy.id);
      showToast(`Duplicated "${target.name}"`);
    },
    [pages, showToast]
  );

  const handleDeletePage = useCallback(
    (pageId: string) => {
      if (pages.length <= 1) return;
      const remaining = pages.filter((p) => p.id !== pageId);
      setPages(remaining);
      if (activePageId === pageId) {
        setActivePageId(remaining[0].id);
      }
    },
    [activePageId, pages]
  );

  const handleUpdatePage = useCallback(
    (pageId: string, patch: Partial<DocumentPage>) => {
      setPages((prev) =>
        prev.map((pg) => (pg.id === pageId ? { ...pg, ...patch } : pg))
      );
      if (pageId === activePageId && (patch.widthPx || patch.heightPx)) {
        const cur = pages.find((p) => p.id === pageId);
        updateCanvasSettings({
          infiniteMode: false,
          width: patch.widthPx ?? cur?.widthPx ?? canvasSettings.width,
          height: patch.heightPx ?? cur?.heightPx ?? canvasSettings.height,
        });
      }
    },
    [activePageId, canvasSettings.height, canvasSettings.width, pages, updateCanvasSettings]
  );

  const handleExportMultiPagePdf = useCallback(async () => {
    try {
      await executeExport(svgRef.current, buildCurrentProject(), selectedIds, {
        format: 'pdf',
        selectedOnly: false,
        transparentBg: false,
        scale: 2,
        dpi: 150,
        pageRange: 'all',
        backgroundColor: canvasSettings.backgroundColor || '#ffffff',
        fileName: `${projectMeta.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'document'}-pages`,
      });
      showToast(`Exported ${pages.length}-page PDF`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'PDF export failed');
    }
  }, [buildCurrentProject, canvasSettings.backgroundColor, pages.length, projectMeta.name, selectedIds, showToast]);

  const commandPaletteActions: CommandPaletteAction[] = useMemo(
    () => [
      { id: 'mod_drawing', category: 'Module', title: 'Switch to Drawing Studio', keywords: 'module paint sketch', run: () => handleSelectModule('drawing') },
      { id: 'mod_vector', category: 'Module', title: 'Switch to Vector Studio', keywords: 'bezier anchor path svg', run: () => handleSelectModule('vector') },
      { id: 'mod_design', category: 'Module', title: 'Switch to Graphic Design Studio', keywords: 'poster banner layout', run: () => handleSelectModule('design') },
      { id: 'mod_image', category: 'Module', title: 'Switch to Image Editing Studio', keywords: 'photo retouch crop filter', run: () => handleSelectModule('image_edit') },
      { id: 'mod_custom_shape', category: 'Module', title: 'Open Custom Shape Studio', keywords: 'vector template symmetry polygon', run: () => setCustomShapeOpen(true) },
      { id: 'mod_cad', category: 'Module', title: 'Switch to CAD & Technical Drawing', keywords: 'drafting dimension osnap ortho', run: () => handleSelectModule('cad') },
      { id: 'mod_diagrams', category: 'Module', title: 'Switch to Diagram Studio', keywords: 'flowchart architecture network', run: () => handleSelectModule('diagrams') },
      { id: 'mod_ai', category: 'Module', title: 'Open AI Design Assistant', keywords: 'assistant generate', run: () => handleSelectModule('ai_assistant') },
      { id: 'mod_doc_layout', category: 'Module', title: 'Open Document & Print Layout Studio', keywords: 'pages bleed margins pdf a4 letter', run: () => setDocumentLayoutOpen(true) },
      { id: 'mod_templates', category: 'Module', title: 'Browse Templates & Asset Library', keywords: 'presets starter', run: () => setTemplatesOpen(true) },
      { id: 'mod_projects', category: 'Module', title: 'Open Project Manager', keywords: 'open save archive versions', run: () => { setSavedProjects(loadAllSavedProjects()); setProjectsOpen(true); } },
      { id: 'mod_export', category: 'Module', title: 'Open Export & Publishing Center', shortcut: 'Ctrl+E', keywords: 'png svg pdf dxf webp jpg', run: () => setExportOpen(true) },
      { id: 'view_grid', category: 'View', title: canvasSettings.gridEnabled ? 'Hide Canvas Grid' : 'Show Canvas Grid', shortcut: "Ctrl+'", run: () => updateCanvasSettings({ gridEnabled: !canvasSettings.gridEnabled }) },
      { id: 'view_rulers', category: 'View', title: canvasSettings.rulersEnabled ? 'Hide Rulers' : 'Show Rulers', shortcut: 'Ctrl+R', run: () => updateCanvasSettings({ rulersEnabled: !canvasSettings.rulersEnabled }) },
      { id: 'view_guides', category: 'View', title: canvasSettings.guidesEnabled ?? false ? 'Hide Guides' : 'Show Guides', run: () => updateCanvasSettings({ guidesEnabled: !(canvasSettings.guidesEnabled ?? false) }) },
      { id: 'view_print_bleed', category: 'View', title: canvasSettings.showPrintPreview ?? false ? 'Hide Print Bleed & Margins' : 'Show Print Bleed & Margins', run: () => updateCanvasSettings({ showPrintPreview: !(canvasSettings.showPrintPreview ?? false) }) },
      { id: 'cad_console', category: 'CAD', title: cadConsoleVisible ? 'Hide CAD Command Console' : 'Show CAD Command Console', keywords: 'cli command line pline circle', run: () => setCadConsoleVisible((v) => !v) },
      { id: 'cad_ortho', category: 'CAD', title: 'Toggle CAD Ortho Mode', shortcut: 'F8', run: () => updateCanvasSettings({ orthoMode: !(canvasSettings.orthoMode ?? false) }) },
      { id: 'cad_polar', category: 'CAD', title: 'Toggle CAD Polar Tracking', shortcut: 'F10', run: () => updateCanvasSettings({ polarTracking: !(canvasSettings.polarTracking ?? true) }) },
      { id: 'cad_solve', category: 'CAD', title: 'Solve Parametric CAD Constraints', keywords: 'solver dof verify', run: () => handleSolveCadConstraints() },
      { id: 'cad_block', category: 'CAD', title: 'Create CAD Block from Selection', run: () => handleCreateCadBlock() },
      { id: 'vec_shape_builder', category: 'Vector', title: 'Activate Shape Builder Tool', shortcut: 'Shift+M', run: () => setActiveTool('shapeBuilder') },
      { id: 'vec_knife', category: 'Vector', title: 'Activate Knife Split Tool', run: () => setActiveTool('knife') },
      { id: 'vec_dup_path', category: 'Vector', title: 'Duplicate Object Along Path', run: () => handleDuplicateAlongPath() },
      { id: 'edit_undo', category: 'Edit', title: 'Undo Last Action', shortcut: 'Ctrl+Z', run: () => handleUndo() },
      { id: 'edit_redo', category: 'Edit', title: 'Redo Action', shortcut: 'Ctrl+Y', run: () => handleRedo() },
      { id: 'edit_crop', category: 'Image', title: 'Crop Selected Object / Image', shortcut: 'C', run: () => enterCropMode() },
      { id: 'view_fit', category: 'View', title: 'Fit Canvas to Screen', shortcut: 'Ctrl+0', run: () => handleFitToScreen() },
    ],
    [
      cadConsoleVisible,
      canvasSettings.gridEnabled,
      canvasSettings.guidesEnabled,
      canvasSettings.orthoMode,
      canvasSettings.polarTracking,
      canvasSettings.rulersEnabled,
      canvasSettings.showPrintPreview,
      enterCropMode,
      handleCreateCadBlock,
      handleDuplicateAlongPath,
      handleFitToScreen,
      handleRedo,
      handleSelectModule,
      handleSolveCadConstraints,
      handleUndo,
      updateCanvasSettings,
    ]
  );

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hidden File Input for Import */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".png,.jpg,.jpeg,.webp,.svg,.pdf,.json,.dxf"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleImportFiles(e.target.files);
            e.target.value = '';
          }
        }}
      />
      <input
        ref={xrefInputRef}
        type="file"
        accept=".png,.jpg,.jpeg,.webp,.svg,.dxf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            handleAttachCadXrefFile(f);
            e.target.value = '';
          }
        }}
      />

      {/* Desktop Top Menu Bar */}
      <TopMenuBar
        projectName={projectMeta.name}
        onProjectNameChange={(name) => setProjectMeta((p) => ({ ...p, name }))}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        hasSelection={selectedIds.length > 0}
        canGroup={selectedIds.length >= 2}
        canUngroup={selectedObjects.length === 1 && selectedObjects[0].kind === 'group'}
        theme={theme}
        accent={accent}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onChangeAccent={setAccent}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onNewBlank={() => {
          const blank = PROJECT_TEMPLATES.find((t) => t.id === 'tpl_blank')!.create();
          loadProjectIntoStudio(blank);
          showToast('Created new blank canvas');
        }}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onOpenProjects={() => {
          setSavedProjects(loadAllSavedProjects());
          setProjectsOpen(true);
        }}
        onSaveProject={() => {
          saveActiveProject(buildCurrentProject());
          setSavedProjects(loadAllSavedProjects());
          showToast('Project saved to local storage');
        }}
        onOpenLocalBackup={() => setLocalBackupOpen(true)}
        hasLocalAutosave={
          localBackupPrefs.autoSnapshotsEnabled || Boolean(localBackupPrefs.linkedFileName)
        }
        onOpenDrive={() => setDriveOpen(true)}
        hasDriveBackup={Boolean(projectMeta.driveBackup?.fileId)}
        onOpenCapture={() => {
          setCapturedInitialUrl(null);
          setCaptureOpen(true);
        }}
        onTriggerImport={() => fileInputRef.current?.click()}
        onOpenExport={() => setExportOpen(true)}
        onPrint={() => window.print()}
        onCopy={handleCopy}
        onPaste={handlePaste}
        onDuplicate={handleDuplicate}
        onDelete={handleDeleteSelection}
        onGroup={handleGroup}
        onUngroup={handleUngroup}
        onOpenHelp={() => setHelpModalTab('tutorials')}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        lastSavedText={lastSavedText}
      />

      {/* Dedicated Desktop Menu Bar (File, Edit, View, Object, Image, Layer, Tools, CAD, Window, Help) */}
      <DesktopMenuBar
        canvasSettings={canvasSettings}
        selectedObjects={selectedObjects}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        hasClipboard={clipboard.length > 0}
        focusMode={fullscreenWorkspace}
        cadConsoleVisible={cadConsoleVisible}
        onNewBlank={() => {
          const blank = PROJECT_TEMPLATES.find((t) => t.id === 'tpl_blank')!.create();
          loadProjectIntoStudio(blank);
          showToast('Created new blank canvas');
        }}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onOpenProjects={() => {
          setSavedProjects(loadAllSavedProjects());
          setProjectsOpen(true);
        }}
        onSaveProject={() => {
          saveActiveProject(buildCurrentProject());
          setSavedProjects(loadAllSavedProjects());
          showToast('Project saved to local storage');
        }}
        onOpenDocProps={() => setDocPropsOpen(true)}
        onOpenDocumentLayout={() => setDocumentLayoutOpen(true)}
        onOpenCustomShapeStudio={() => setCustomShapeOpen(true)}
        onOpenCommandPalette={() => setCommandPaletteOpen(true)}
        onToggleCadConsole={() => setCadConsoleVisible((v) => !v)}
        onCreateCadBlock={handleCreateCadBlock}
        onOpenLocalBackups={() => setLocalBackupOpen(true)}
        onOpenDriveBackup={() => setDriveOpen(true)}
        onImportFile={() => fileInputRef.current?.click()}
        onOpenExport={() => setExportOpen(true)}
        onExportDxf={handleExportDxf}
        onPrint={() => window.print()}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onCopy={handleCopy}
        onCut={() => {
          handleCopy();
          handleDeleteSelection();
        }}
        onPaste={handlePaste}
        onDuplicate={handleDuplicate}
        onSelectAll={handleSelectAll}
        onDeselect={() => setSelectedIds([])}
        onOpenFind={() => setFindOpen(true)}
        onDeleteSelected={handleDeleteSelection}
        onUpdateCanvasSettings={updateCanvasSettings}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onZoom100={handleZoom100}
        onZoom200={handleZoom200}
        onFitCanvas={handleFitToScreen}
        onFitSelection={handleFitSelection}
        onFitWidth={handleFitWidth}
        onFitHeight={handleFitHeight}
        onResetView={handleResetView}
        onToggleFocusMode={() => setFullscreenWorkspace((v) => !v)}
        onGroup={handleGroup}
        onUngroup={handleUngroup}
        onZOrder={(action: ZOrderAction) => {
          commitState({ objects: reorderObjectZ(activeObjects, selectedIds, action) });
        }}
        onConvertToPath={handleConvertToPath}
        onToggleOpenClosedPath={handleToggleOpenClosedPath}
        onOutlineStroke={handleOutlineStroke}
        onJoinPaths={handleJoinPaths}
        onCreateCompoundPath={handleCreateCompoundPath}
        onBooleanOp={handleBooleanOp}
        onMatchSizes={handleMatchSizes}
        onAutoLayoutDiagram={(layout) => handleAutoLayoutDiagram(layout)}
        onEnterCropMode={() => enterCropMode()}
        onRemoveImageBg={handleRemoveImageBackground}
        onBakeImageFilters={handleBakeImageAdjustments}
        onResetImageFilters={() => {
          const imgs = selectedObjects.filter((o) => o.kind === 'image');
          if (imgs.length === 0) return;
          handleUpdateObjects(
            imgs.map((o) => o.id),
            { imageAdjustments: createDefaultImageAdjustments() }
          );
          showToast('Reset image filters');
        }}
        onRotateImage90={() => handleRotateImagePixels(90)}
        onAutoBrightenImage={handleAutoBrightenImage}
        onAddLayer={() => {
          const nl = createDefaultLayer(`Layer ${activeLayers.length + 1}`);
          commitState({ layers: [...activeLayers, nl] });
          setActiveLayerId(nl.id);
        }}
        onDuplicateLayer={() => handleDuplicateLayer(activeLayerId)}
        onMergeVisibleLayers={handleMergeVisibleLayers}
        onFlattenLayers={handleFlattenLayers}
        onSelectTool={(t) => {
          setCropSession(null);
          setPendingSymbol(null);
          setActiveTool(t);
        }}
        onOpenPreferences={() => setPrefsOpen(true)}
        onOpenHelpTab={(tab) => setHelpModalTab(tab)}
      />

      {/* V5 Desktop Module Switcher */}
      <ModuleSwitcherBar
        activeModule={studioModule}
        fullscreenWorkspace={fullscreenWorkspace}
        onSelectModule={handleSelectModule}
        onToggleFullscreen={() => setFullscreenWorkspace((v) => !v)}
      />

      {/* Mobile Dedicated Top & Bottom Dock */}
      <MobileStudioBar
        projectName={projectMeta.name}
        activeTool={activeTool}
        brushSettings={brushSettings}
        selectedObjects={selectedObjects}
        layers={activeLayers}
        activeLayerId={activeLayerId}
        canvasSettings={canvasSettings}
        customSymbols={customSymbols}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        theme={theme}
        zoom={viewport.zoom}
        onSelectTool={(t) => {
          setCropSession(null);
          setPendingSymbol(null);
          setActiveTool(t);
        }}
        onBrushSettingsChange={setBrushSettings}
        onChooseSymbol={(def) => {
          setCropSession(null);
          const inst = instantiateSymbol(def, 220, 260, activeLayerId);
          commitState({ objects: [...activeObjects, inst] });
          setSelectedIds([inst.id]);
          setActiveTool('select');
        }}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenTemplates={() => setTemplatesOpen(true)}
        onOpenProjects={() => {
          setSavedProjects(loadAllSavedProjects());
          setProjectsOpen(true);
        }}
        onOpenLocalBackup={() => setLocalBackupOpen(true)}
        onOpenDrive={() => setDriveOpen(true)}
        onOpenCustomShape={() => setCustomShapeOpen(true)}
        onInsertShape={(v) => {
          setCropSession(null);
          insertShapeAt(v);
        }}
        onOpenCapture={() => {
          setCapturedInitialUrl(null);
          setCaptureOpen(true);
        }}
        onTriggerImport={() => fileInputRef.current?.click()}
        onOpenExport={() => setExportOpen(true)}
        onUpdateObjects={handleUpdateObjects}
        onDeleteSelection={handleDeleteSelection}
        onDuplicateSelection={handleDuplicate}
        onAddLayer={() => {
          const nl = createDefaultLayer(`Layer ${activeLayers.length + 1}`);
          commitState({ layers: [...activeLayers, nl] });
          setActiveLayerId(nl.id);
        }}
        onSelectLayer={setActiveLayerId}
        onUpdateLayer={(id, patch) => {
          commitState({
            layers: activeLayers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
          });
        }}
        onUpdateCanvasSettings={(patch) =>
          commitState({ canvasSettings: { ...canvasSettings, ...patch } })
        }
        onFitToScreen={handleFitToScreen}
        onEnterCropMode={() => enterCropMode()}
        activeModule={studioModule}
        onSelectModule={handleSelectModule}
      />

      {/* Crash Recovery Banner (non-blocking) */}
      {recoveryNotice && (
        <div className="bg-blue-600 text-white text-xs px-4 py-1.5 flex items-center justify-between z-40">
          <span>Restored your unsaved local session automatically.</span>
          <button
            type="button"
            onClick={() => setRecoveryNotice(false)}
            className="underline font-medium"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Studio Workspace */}
      <div className="flex-1 flex min-h-0 pt-12 pb-16 md:pt-0 md:pb-0 relative">
        {!fullscreenWorkspace && (
          <LeftToolbar
            activeTool={activeTool}
            brushSettings={brushSettings}
            customSymbols={customSymbols}
            customBrushes={customBrushes}
            libraryOpen={libraryOpen}
            drawerTab={drawerTab}
            drawerWidth={leftDrawerWidth}
            onChangeDrawerTab={setDrawerTab}
            onToggleLibrary={() => setLibraryOpen((v) => !v)}
            onOpenCustomShapeModal={() => setCustomShapeOpen(true)}
            onOpenDriveModal={() => setDriveOpen(true)}
            onSelectTool={(t) => {
              setCropSession(null);
              setPendingSymbol(null);
              setActiveTool(t);
            }}
            onEnterCropMode={() => enterCropMode()}
            onInsertShape={(variant) => {
              setCropSession(null);
              insertShapeAt(variant);
            }}
            onBrushSettingsChange={setBrushSettings}
            onChooseSymbol={(def) => {
              setCropSession(null);
              setPendingSymbol(def);
              setActiveTool('symbol');
            }}
            onDeleteCustomSymbol={handleDeleteCustomSymbol}
            onSaveCustomBrush={handleSaveCustomBrush}
            onDeleteCustomBrush={handleDeleteCustomBrush}
          />
        )}

        {!fullscreenWorkspace && libraryOpen && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize library drawer"
            onPointerDown={startResizeLeft}
            className="hidden md:block w-1.5 cursor-col-resize bg-transparent hover:bg-blue-500/40 transition-colors shrink-0 z-20 -ml-0.5"
          />
        )}

        <div className="relative flex-1 flex min-w-0 h-full">
          {cropSession && cropTarget ? (
            <CropToolbar
              cropSession={cropSession}
              targetName={cropTarget.name}
              maxWidth={cropTarget.width}
              maxHeight={cropTarget.height}
              applying={cropApplying}
              onChangeSession={setCropSession}
              onApplyCrop={handleApplyCrop}
              onCancelCrop={handleCancelCrop}
            />
          ) : (
            <ContextualFormatBar
              selectedObjects={selectedObjects}
              onPreviewObjects={handlePreviewObjects}
              onUpdateObjects={handleUpdateObjects}
              onZOrder={(action: ZOrderAction) => {
                commitState({ objects: reorderObjectZ(activeObjects, selectedIds, action) });
              }}
              onDuplicate={handleDuplicate}
              onSaveCustomShape={handleSaveCustomShape}
              onEnterCropMode={() => enterCropMode()}
              onBooleanOp={handleBooleanOp}
              onGroup={handleGroup}
              onUngroup={handleUngroup}
              onConvertTextToPath={handleConvertTextToPath}
              onEditPathNodes={handleEditPathNodes}
              onConvertToPath={handleConvertToPath}
              onToggleOpenClosedPath={handleToggleOpenClosedPath}
              onOutlineStroke={handleOutlineStroke}
              onCreateCompoundPath={handleCreateCompoundPath}
              onOpenEffects={() => setInspectorTab('effects')}
              onRemoveImageBackground={handleRemoveImageBackground}
              onDelete={handleDeleteSelection}
            />
          )}
          <CanvasWorkspace
            svgRef={svgRef}
            objects={displayedObjects}
            layers={activeLayers}
            activeLayerId={activeLayerId}
            selectedIds={selectedIds}
            activeTool={activeTool}
            brushSettings={brushSettings}
            canvasSettings={canvasSettings}
            viewport={viewport}
            pendingSymbol={pendingSymbol}
            cropSession={cropSession}
            artboards={artboards}
            activeArtboardId={activeArtboardId}
            activePage={activePage}
            cadLastPoint={lastCadPoint}
            onCadLastPointChange={setLastCadPoint}
            onUpdateBrushSettings={(patch) =>
              setBrushSettings((prev) => ({ ...prev, ...patch }))
            }
            onSelectArtboard={setActiveArtboardId}
            onChangeCropSession={setCropSession}
            onApplyCropMode={handleApplyCrop}
            onCancelCropMode={handleCancelCrop}
            onViewportChange={setViewport}
            onSelectIds={setSelectedIds}
            onCommitObjects={(nextObjs) => commitState({ objects: nextObjs })}
            onTransientObjects={setTransientObjects}
            onCropToRect={(rect) => {
              const cropped = cropObjectsToRect(activeObjects, rect);
              commitState({
                objects: cropped,
                canvasSettings: {
                  ...canvasSettings,
                  infiniteMode: false,
                  width: Math.round(rect.width),
                  height: Math.round(rect.height),
                },
              });
              setSelectedIds([]);
              showToast('Canvas cropped to selection');
            }}
            onUpdateCanvasSettings={(patch) =>
              commitState({ canvasSettings: { ...canvasSettings, ...patch } })
            }
            onDropSymbol={(def, wx, wy) => {
              const inst = instantiateSymbol(def, wx, wy, activeLayerId);
              commitState({ objects: [...activeObjects, inst] });
              setSelectedIds([inst.id]);
              setActiveTool('select');
            }}
            onDropShape={(variant, wx, wy) => insertShapeAt(variant, wx, wy)}
            onDropFiles={(files, wx, wy) => handleImportFiles(files, wx, wy)}
            onCursorMove={setCursor}
            onSwitchToSelect={() => {
              setCropSession(null);
              setPendingSymbol(null);
              setActiveTool('select');
            }}
          />
        </div>

        {!fullscreenWorkspace && (
          <>
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize inspector panel"
              onPointerDown={startResizeRight}
              className="hidden lg:block w-1.5 cursor-col-resize bg-transparent hover:bg-blue-500/40 transition-colors shrink-0 z-20 -mr-0.5"
            />

            <RightInspector
              panelWidth={rightPanelWidth}
              selectedObjects={selectedObjects}
              layers={activeLayers}
              activeLayerId={activeLayerId}
              canvasSettings={canvasSettings}
              brushSettings={brushSettings}
              savedSwatches={savedSwatches}
              colorHistory={colorHistory}
              customPalettes={customPalettes}
              activeTab={inspectorTab}
              onChangeTab={setInspectorTab}
              artboards={artboards}
              activeArtboardId={activeArtboardId}
              onSelectArtboard={setActiveArtboardId}
              onAddArtboard={handleAddArtboard}
              onDeleteArtboard={handleDeleteArtboard}
              onBrushColorChange={(c) => {
                setBrushSettings((prev) => ({ ...prev, color: c }));
                recordColorHistory(c);
              }}
              onAddSwatch={(hex) =>
                setSavedSwatches((prev) => (prev.includes(hex) ? prev : [...prev, hex]))
              }
              onRemoveSwatch={(hex) =>
                setSavedSwatches((prev) => prev.filter((item) => item !== hex))
              }
              onSaveCustomPalette={(name, colors) =>
                setCustomPalettes((prev) => [
                  { id: generateId('pal'), name, colors },
                  ...prev,
                ])
              }
              onDeleteCustomPalette={(id) =>
                setCustomPalettes((prev) => prev.filter((p) => p.id !== id))
              }
              onPreviewObjects={handlePreviewObjects}
              onUpdateObjects={handleUpdateObjects}
              onAlign={(mode: AlignMode) => {
                commitState({ objects: alignObjects(activeObjects, selectedIds, mode) });
              }}
              onAlignToTarget={handleAlignToTarget}
              onMatchSizes={handleMatchSizes}
              onAutoLayoutDiagram={handleAutoLayoutDiagram}
              onDistribute={(axis) => {
                commitState({ objects: distributeObjects(activeObjects, selectedIds, axis) });
              }}
              onZOrder={(action: ZOrderAction) => {
                commitState({ objects: reorderObjectZ(activeObjects, selectedIds, action) });
              }}
              onBooleanOp={handleBooleanOp}
              onEditPathNodes={handleEditPathNodes}
              onConvertToPath={handleConvertToPath}
              onToggleOpenClosedPath={handleToggleOpenClosedPath}
              onOutlineStroke={handleOutlineStroke}
              onJoinPaths={handleJoinPaths}
              onCreateCompoundPath={handleCreateCompoundPath}
              onRefinePath={handleRefinePath}
              onBreakAnchorHandles={handleBreakAnchorHandles}
              onDuplicateAlongPath={handleDuplicateAlongPath}
              onConvertTextToPath={handleConvertTextToPath}
              onRemoveImageBackground={handleRemoveImageBackground}
              onBakeImageAdjustments={handleBakeImageAdjustments}
              onResizeImagePixels={handleResizeImagePixels}
              onRotateImagePixels={handleRotateImagePixels}
              onPerspectiveWarpImage={handlePerspectiveWarpImage}
              onSaveSnapshot={() => handleSaveSnapshot()}
              onExportDxf={handleExportDxf}
              onSaveCustomShape={handleSaveCustomShape}
              onEnterCropMode={() => enterCropMode()}
              onSelectLayer={setActiveLayerId}
              onAddLayer={() => {
                const nl = createDefaultLayer(`Layer ${activeLayers.length + 1}`);
                commitState({ layers: [...activeLayers, nl] });
                setActiveLayerId(nl.id);
              }}
              onDuplicateLayer={handleDuplicateLayer}
              onGroupLayers={handleGroupLayers}
              onMergeSelectedLayers={handleMergeSelectedLayers}
              onMergeVisibleLayers={handleMergeVisibleLayers}
              onFlattenLayers={handleFlattenLayers}
              onDeleteLayer={(id) => {
                if (activeLayers.length <= 1) return;
                const remainingLayers = activeLayers.filter((l) => l.id !== id);
                const fallbackId = remainingLayers[0].id;
                const remainingObjects = activeObjects.filter((o) => o.layerId !== id);
                commitState({ layers: remainingLayers, objects: remainingObjects });
                if (activeLayerId === id) setActiveLayerId(fallbackId);
              }}
              onUpdateLayer={(id, patch) => {
                commitState({
                  layers: activeLayers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
                });
              }}
              onMoveLayer={(id, dir) => {
                const idx = activeLayers.findIndex((l) => l.id === id);
                if (idx === -1) return;
                const targetIdx = dir === 'up' ? idx - 1 : idx + 1;
                if (targetIdx < 0 || targetIdx >= activeLayers.length) return;
                const copy = [...activeLayers];
                [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
                commitState({ layers: copy });
              }}
              onUpdateCanvasSettings={updateCanvasSettings}
              cadConstraints={cadConstraints}
              lastConstraintSolve={lastConstraintSolve}
              onAddCadConstraint={handleAddCadConstraint}
              onToggleCadConstraint={handleToggleCadConstraint}
              onRemoveCadConstraint={handleRemoveCadConstraint}
              onSolveCadConstraints={() => handleSolveCadConstraints()}
              cadBlocks={cadBlocks}
              cadXrefs={cadXrefs}
              allObjects={activeObjects}
              onCreateCadBlock={handleCreateCadBlock}
              onInsertCadBlock={handleInsertCadBlock}
              onRenameCadBlock={handleRenameCadBlock}
              onDeleteCadBlock={handleDeleteCadBlock}
              onExplodeCadBlock={handleExplodeCadBlock}
              onAttachCadXref={() => xrefInputRef.current?.click()}
              onToggleCadXref={handleToggleCadXref}
              onUpdateCadXref={handleUpdateCadXref}
              onRemoveCadXref={handleRemoveCadXref}
              onAddAssociativeDim={handleAddAssociativeDim}
              onReattachCadDimension={handleReattachCadDimension}
              onDetachCadDimensionToStatic={handleDetachCadDimensionToStatic}
            />
          </>
        )}

        {aiPanelOpen && (
          <AIAssistantPanel
            contextSummary={aiContextSummary}
            onApplyPlan={handleApplyAIPlan}
            onClose={() => setAiPanelOpen(false)}
          />
        )}
      </div>

      {/* V6 Docked CAD Command Console */}
      {!fullscreenWorkspace && (
        <CadCommandBar
          visible={cadConsoleVisible}
          canvasSettings={canvasSettings}
          lastMessage={cadCommandOutput}
          onExecuteCommand={handleExecuteCadCommand}
          onUpdateSettings={updateCanvasSettings}
          onClose={() => setCadConsoleVisible(false)}
        />
      )}

      {/* Desktop Bottom Status & Zoom Bar */}
      <BottomStatusBar
        cursor={cursor}
        zoom={viewport.zoom}
        selectedCount={selectedIds.length}
        totalCount={activeObjects.length}
        activeTool={activeTool}
        canvasSettings={canvasSettings}
        onZoomChange={(z) => setViewport((v) => ({ ...v, zoom: z }))}
        onFitToScreen={handleFitToScreen}
        onToggleGrid={() => updateCanvasSettings({ gridEnabled: !canvasSettings.gridEnabled })}
        onToggleSnap={() => updateCanvasSettings({ snapToGrid: !canvasSettings.snapToGrid })}
        onToggleRulers={() => updateCanvasSettings({ rulersEnabled: !canvasSettings.rulersEnabled })}
      />

      {/* Modals */}
      <CommandPaletteModal
        open={commandPaletteOpen}
        actions={commandPaletteActions}
        onClose={() => setCommandPaletteOpen(false)}
      />

      <DocumentLayoutModal
        open={documentLayoutOpen}
        pages={pages}
        activePageId={activePageId}
        canvasSettings={canvasSettings}
        onSelectPage={handleSelectPage}
        onAddPage={handleAddPage}
        onDuplicatePage={handleDuplicatePage}
        onDeletePage={handleDeletePage}
        onUpdatePage={handleUpdatePage}
        onUpdateCanvasSettings={updateCanvasSettings}
        onExportPdf={handleExportMultiPagePdf}
        onClose={() => setDocumentLayoutOpen(false)}
      />

      <ExportStudioModal
        open={exportOpen}
        svgRef={svgRef}
        project={buildCurrentProject()}
        selectedIds={selectedIds}
        onClose={() => setExportOpen(false)}
      />

      <TemplateModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onSelectTemplate={(tpl: ProjectTemplate) => {
          const created = tpl.create();
          loadProjectIntoStudio(created);
          showToast(`Loaded template "${tpl.name}"`);
        }}
      />

      <ProjectsModal
        open={projectsOpen}
        projects={savedProjects}
        activeProjectId={projectMeta.id}
        activeSnapshots={projectMeta.versionHistory ?? []}
        onClose={() => setProjectsOpen(false)}
        onOpenProject={(proj) => {
          loadProjectIntoStudio(proj);
          showToast(`Opened "${proj.name}"`);
        }}
        onDeleteProject={(id) => {
          deleteSavedProject(id);
          setSavedProjects(loadAllSavedProjects());
        }}
        onDuplicateProject={handleDuplicateProject}
        onToggleFavorite={handleToggleProjectFavorite}
        onToggleArchive={handleToggleProjectArchive}
        onSetFolder={handleSetProjectFolder}
        onSaveSnapshot={handleSaveSnapshot}
        onRestoreSnapshot={handleRestoreSnapshot}
        onSaveAsNew={() => {
          const copy: UDSProject = normalizeProject({
            ...buildCurrentProject(),
            id: generateId('proj'),
            name: `${projectMeta.name} (Copy)`,
            createdAt: new Date().toISOString(),
          });
          saveActiveProject(copy);
          loadProjectIntoStudio(copy);
          setSavedProjects(loadAllSavedProjects());
          showToast('Saved copy as new project');
        }}
        onOpenLocalBackup={() => setLocalBackupOpen(true)}
      />

      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      <DocumentPropertiesModal
        open={docPropsOpen}
        projectName={projectMeta.name}
        canvasSettings={canvasSettings}
        onClose={() => setDocPropsOpen(false)}
        onApply={({ name, canvasSettings: nextCs }) => {
          setProjectMeta((prev) => ({ ...prev, name }));
          updateCanvasSettings(nextCs);
          showToast('Updated document properties');
        }}
      />

      <FindObjectModal
        open={findOpen}
        objects={activeObjects}
        onClose={() => setFindOpen(false)}
        onSelectObject={(obj) => {
          setSelectedIds([obj.id]);
          setActiveTool('select');
        }}
      />

      <PreferencesAndShortcutsModal
        open={prefsOpen}
        theme={theme}
        accent={accent}
        density={density}
        customShortcuts={customShortcuts}
        onClose={() => setPrefsOpen(false)}
        onChangeTheme={setTheme}
        onChangeAccent={setAccent}
        onChangeDensity={setDensity}
        onSaveShortcuts={(map) => {
          setCustomShortcuts(map);
          showToast('Saved workspace preferences & shortcuts');
        }}
      />

      <TutorialsAndAboutModal
        open={Boolean(helpModalTab)}
        initialTab={helpModalTab ?? 'tutorials'}
        onClose={() => setHelpModalTab(null)}
      />

      <ScreenshotModal
        open={captureOpen}
        initialImageUrl={capturedInitialUrl}
        onClose={() => {
          setCaptureOpen(false);
          setCapturedInitialUrl(null);
        }}
        onImportCapture={handleImportCapturedScreenshot}
      />

      <CustomShapeModal
        open={customShapeOpen}
        activeLayerId={activeLayerId}
        onClose={() => setCustomShapeOpen(false)}
        onSaveCustomSymbol={(def) => {
          const next = [...customSymbols, def];
          setCustomSymbols(next);
          saveCustomSymbols(next);
          showToast(`Saved "${def.name}" to Your Custom Shapes`);
        }}
        onInsertDirectly={(obj) => {
          commitState({ objects: [...activeObjects, obj] });
          setSelectedIds([obj.id]);
          setActiveTool('select');
        }}
      />

      <DriveBackupModal
        open={driveOpen}
        project={buildCurrentProject()}
        onClose={() => setDriveOpen(false)}
        onDriveBackupLinked={(meta) =>
          setProjectMeta((prev) => ({
            ...prev,
            driveBackup: meta,
          }))
        }
        onLoadProjectFromDrive={(proj) => {
          loadProjectIntoStudio(proj);
        }}
        onNotify={showToast}
      />

      <LocalBackupModal
        open={localBackupOpen}
        project={buildCurrentProject()}
        prefs={localBackupPrefs}
        onUpdatePrefs={handleUpdateLocalBackupPrefs}
        onClose={() => setLocalBackupOpen(false)}
        onRestoreProject={handleRestoreFromLocalBackup}
        onNotify={showToast}
      />

      {/* Transient Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-18 md:bottom-11 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium shadow-lg pointer-events-none"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
