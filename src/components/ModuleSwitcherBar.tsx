import React from 'react';
import {
  Bot,
  Box,
  Compass,
  Download,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Maximize2,
  Minimize2,
  PenTool,
  Shapes,
  Share2,
  Spline,
} from 'lucide-react';
import type { StudioModuleId } from '../types/studio';

interface ModuleSwitcherBarProps {
  activeModule: StudioModuleId;
  fullscreenWorkspace: boolean;
  onSelectModule: (moduleId: StudioModuleId) => void;
  onToggleFullscreen: () => void;
}

interface ModuleTabDef {
  id: StudioModuleId;
  label: string;
  icon: React.ReactNode;
}

const MODULE_TABS: ModuleTabDef[] = [
  { id: 'drawing', label: 'Drawing', icon: <PenTool className="w-3.5 h-3.5" /> },
  { id: 'vector', label: 'Vector', icon: <Spline className="w-3.5 h-3.5" /> },
  { id: 'design', label: 'Graphic Design', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'image_edit', label: 'Image Edit', icon: <ImageIcon className="w-3.5 h-3.5" /> },
  { id: 'custom_shape', label: 'Custom Shape', icon: <Shapes className="w-3.5 h-3.5" /> },
  { id: 'cad', label: 'CAD', icon: <Compass className="w-3.5 h-3.5" /> },
  { id: 'diagrams', label: 'Diagrams', icon: <Share2 className="w-3.5 h-3.5" /> },
  { id: 'ai_assistant', label: 'AI Assistant', icon: <Bot className="w-3.5 h-3.5" /> },
  { id: 'document_layout', label: 'Layout', icon: <FileText className="w-3.5 h-3.5" /> },
  { id: 'templates', label: 'Templates', icon: <LayoutTemplate className="w-3.5 h-3.5" /> },
  { id: 'projects', label: 'Projects', icon: <FolderOpen className="w-3.5 h-3.5" /> },
  { id: 'export', label: 'Export', icon: <Download className="w-3.5 h-3.5" /> },
];

export const ModuleSwitcherBar: React.FC<ModuleSwitcherBarProps> = ({
  activeModule,
  fullscreenWorkspace,
  onSelectModule,
  onToggleFullscreen,
}) => {
  return (
    <nav
      data-testid="uds-module-switcher"
      aria-label="Studio modules"
      className="hidden md:flex h-10 bg-slate-50 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 px-3 items-center justify-between gap-2 shrink-0 select-none"
    >
      <div className="flex items-center gap-1 overflow-x-auto studio-scroll min-w-0 py-0.5">
        {MODULE_TABS.map((tab) => {
          const isActive = activeModule === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`uds-module-tab-${tab.id}`}
              onClick={() => onSelectModule(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`h-7 px-1.5 xl:px-2.5 rounded-md text-[11px] xl:text-xs font-medium inline-flex items-center gap-1 xl:gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isActive
                  ? 'text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
              style={isActive ? { backgroundColor: 'var(--uds-accent)' } : undefined}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="hidden xl:inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
          <Box className="w-3 h-3" />
          Workspace synced
        </span>
        <button
          type="button"
          onClick={onToggleFullscreen}
          title={fullscreenWorkspace ? 'Exit Fullscreen Canvas' : 'Expand Canvas Workspace'}
          aria-label={fullscreenWorkspace ? 'Exit Fullscreen Canvas' : 'Expand Canvas Workspace'}
          className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
            fullscreenWorkspace
              ? 'border-blue-500 text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40'
              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {fullscreenWorkspace ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          <span>{fullscreenWorkspace ? 'Show Panels' : 'Focus Canvas'}</span>
        </button>
      </div>
    </nav>
  );
};
