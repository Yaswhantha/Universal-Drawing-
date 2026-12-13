import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Compass, Magnet, Terminal, X } from 'lucide-react';
import type { CadSnapMode, CanvasSettings } from '../types/studio';
import { getCadCommandSuggestions } from '../engine/cadCommandEngine';
import { DEFAULT_CAD_SNAP_MODES } from '../engine/cadEngine';

const ALL_OSNAP_MODES: { id: CadSnapMode; label: string }[] = [
  { id: 'endpoint', label: 'Endpoint' },
  { id: 'midpoint', label: 'Midpoint' },
  { id: 'center', label: 'Center' },
  { id: 'quadrant', label: 'Quadrant' },
  { id: 'intersection', label: 'Intersection' },
  { id: 'perpendicular', label: 'Perpendicular' },
  { id: 'tangent', label: 'Tangent' },
  { id: 'nearest', label: 'Nearest' },
  { id: 'extension', label: 'Extension' },
  { id: 'parallel', label: 'Parallel' },
  { id: 'insertion', label: 'Insertion' },
  { id: 'grid', label: 'Grid' },
];

interface CadCommandBarProps {
  visible: boolean;
  canvasSettings: CanvasSettings;
  lastMessage: string;
  onExecuteCommand: (rawInput: string) => void;
  onUpdateSettings: (patch: Partial<CanvasSettings>) => void;
  onClose: () => void;
}

export const CadCommandBar: React.FC<CadCommandBarProps> = ({
  visible,
  canvasSettings,
  lastMessage,
  onExecuteCommand,
  onUpdateSettings,
  onClose,
}) => {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showOsnapMenu, setShowOsnapMenu] = useState(false);

  const suggestions = useMemo(() => getCadCommandSuggestions(input), [input]);
  const snapRecord: Record<CadSnapMode, boolean> = {
    ...DEFAULT_CAD_SNAP_MODES,
    ...(canvasSettings.cadSnapModes ?? {}),
  };
  const enabledCount = ALL_OSNAP_MODES.filter((m) => snapRecord[m.id]).length;

  if (!visible) return null;

  const submit = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    onExecuteCommand(trimmed);
    setHistory((prev) => [trimmed, ...prev.slice(0, 29)]);
    setHistoryIdx(-1);
    setInput('');
    setShowSuggestions(false);
  };

  const toggleSnapMode = (mode: CadSnapMode) => {
    onUpdateSettings({
      cadSnapModes: {
        ...snapRecord,
        [mode]: !snapRecord[mode],
      },
    });
  };

  return (
    <div
      data-testid="uds-cad-command-bar"
      className="relative bg-slate-900 text-slate-100 border-t border-slate-700 px-3 py-1.5 flex flex-col gap-1 shrink-0 z-30"
    >
      {showSuggestions && suggestions.length > 0 && (
        <div className="absolute bottom-full left-3 mb-1 w-[460px] max-w-[92vw] rounded-lg border border-slate-700 bg-slate-900/95 shadow-2xl p-1.5 z-40 max-h-56 overflow-y-auto">
          <div className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex justify-between">
            <span>CAD Command Autocomplete</span>
            <span>Tab to fill • Enter to run</span>
          </div>
          {suggestions.slice(0, 8).map((s) => (
            <button
              key={s.command}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setInput(`${s.command} `);
                setShowSuggestions(false);
              }}
              className="w-full px-2 py-1 rounded text-left hover:bg-slate-800 flex items-center justify-between gap-2 text-xs cursor-pointer"
            >
              <span className="font-mono-num font-semibold text-sky-400">
                {s.command}{' '}
                <span className="text-[10px] text-slate-400 font-normal">({s.aliases.join('/')})</span>
              </span>
              <span className="text-[11px] text-slate-300 truncate">{s.syntax}</span>
            </button>
          ))}
        </div>
      )}

      {showOsnapMenu && (
        <div className="absolute bottom-full right-10 mb-1 w-64 rounded-lg border border-slate-700 bg-slate-900 shadow-2xl p-2 z-40">
          <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-slate-800">
            <span className="text-[11px] font-semibold text-slate-200">CAD OSnap Modes (12)</span>
            <button
              type="button"
              onClick={() => setShowOsnapMenu(false)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-1 text-[11px]">
            {ALL_OSNAP_MODES.map((m) => {
              const on = Boolean(snapRecord[m.id]);
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => toggleSnapMode(m.id)}
                  className={`px-2 py-1 rounded text-left border transition-colors cursor-pointer ${
                    on
                      ? 'bg-sky-600/25 border-sky-500 text-sky-200 font-medium'
                      : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {on ? '✓ ' : ''}
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Terminal className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span
            data-testid="uds-cad-command-output"
            className="font-mono-num text-slate-300 truncate"
            title={lastMessage}
          >
            {lastMessage || 'CAD Console Ready — e.g. RECTANGLE 200,160 180,100 | LINE @120,0 | MOVE 40,0'}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="uds-cad-toggle-ortho"
            onClick={() => onUpdateSettings({ orthoMode: !canvasSettings.orthoMode })}
            title="Toggle Ortho Mode (F8)"
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
              canvasSettings.orthoMode
                ? 'bg-sky-600 border-sky-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            ORTHO (F8)
          </button>
          <button
            type="button"
            data-testid="uds-cad-toggle-polar"
            onClick={() => onUpdateSettings({ polarTracking: !(canvasSettings.polarTracking ?? true) })}
            title="Toggle Polar Tracking (F10)"
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer flex items-center gap-1 ${
              canvasSettings.polarTracking ?? true
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <Compass className="w-3 h-3" />
            POLAR ({canvasSettings.polarAngleStep ?? 45}°)
          </button>
          <button
            type="button"
            data-testid="uds-cad-toggle-dyn"
            onClick={() => onUpdateSettings({ dynamicInput: !(canvasSettings.dynamicInput ?? true) })}
            title="Toggle Dynamic Input HUD"
            className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
              canvasSettings.dynamicInput ?? true
                ? 'bg-indigo-600 border-indigo-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            DYN
          </button>
          <button
            type="button"
            data-testid="uds-cad-osnap-btn"
            onClick={() => setShowOsnapMenu((v) => !v)}
            title="Configure 12 OSnap Modes"
            className="px-2 py-0.5 rounded text-[10px] font-semibold border bg-slate-800 border-slate-700 text-sky-300 hover:bg-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <Magnet className="w-3 h-3" />
            OSNAP ({enabledCount})
            {showOsnapMenu ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide CAD Console"
            className="p-0.5 rounded text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="font-mono-num text-xs font-bold text-sky-400 select-none">Command:</span>
        <input
          data-testid="uds-cad-command-input"
          type="text"
          value={input}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
          onChange={(e) => {
            setInput(e.target.value);
            setShowSuggestions(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            } else if (e.key === 'Tab' && suggestions[0]) {
              e.preventDefault();
              setInput(`${suggestions[0].command} `);
            } else if (e.key === 'ArrowUp' && history.length > 0) {
              e.preventDefault();
              const nextIdx = Math.min(history.length - 1, historyIdx + 1);
              setHistoryIdx(nextIdx);
              setInput(history[nextIdx]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              if (historyIdx <= 0) {
                setHistoryIdx(-1);
                setInput('');
              } else {
                const nextIdx = historyIdx - 1;
                setHistoryIdx(nextIdx);
                setInput(history[nextIdx]);
              }
            }
          }}
          placeholder="Type LINE, PLINE, CIRCLE, RECTANGLE, MOVE, ROTATE, SCALE, MIRROR, OFFSET, ARRAY, DISTANCE, AREA, HELP…"
          className="flex-1 bg-slate-950 border border-slate-700 focus:border-sky-500 rounded px-2.5 py-1 text-xs font-mono-num text-white placeholder:text-slate-500 outline-none"
        />
        <button
          type="button"
          data-testid="uds-cad-command-run"
          onClick={submit}
          className="px-3 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer shrink-0"
        >
          Execute
        </button>
      </div>
    </div>
  );
};
