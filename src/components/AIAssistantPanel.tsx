import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  Bot,
  Check,
  Eraser,
  History,
  Play,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import {
  DOMAIN_REFUSAL_MESSAGE,
  fetchAIStatus,
  improveStudioPrompt,
  loadAIPromptHistory,
  loadAISettings,
  requestAIDesignPlan,
  saveAIPromptHistory,
  saveAISettings,
  testAIConnection,
  type AICanvasContextSummary,
  type AIDesignPlan,
  type AIPromptHistoryItem,
  type AIProviderId,
  type AIProviderSettings,
  type AIStatusResponse,
} from '../engine/aiAssistant';

interface AIAssistantPanelProps {
  contextSummary: AICanvasContextSummary;
  onApplyPlan: (plan: AIDesignPlan) => void;
  onClose: () => void;
}

const STARTER_PROMPTS = [
  {
    label: 'Geometric Logo',
    prompt: 'Create a minimalist geometric technology logo badge with balanced alignment and typography',
  },
  {
    label: 'Network Topology',
    prompt: 'Draw a 3-tier enterprise network architecture diagram with router, firewall, web servers, and database',
  },
  {
    label: 'ER Diagram',
    prompt: 'Create a database ER diagram for an e-commerce store with users, orders, and products tables',
  },
  {
    label: 'Process Flowchart',
    prompt: 'Create a clean user onboarding flowchart with start, validation, decision branch, and completion steps',
  },
  {
    label: 'CAD Flange',
    prompt: 'Draw a CAD mechanical mounting plate with precision bolt circles and dimension callouts',
  },
  {
    label: 'Brighter Image',
    prompt: 'Make my selected image brighter with balanced exposure and clarity',
  },
];

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({
  contextSummary,
  onApplyPlan,
  onClose,
}) => {
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [plan, setPlan] = useState<AIDesignPlan | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [settings, setSettings] = useState<AIProviderSettings>(() => loadAISettings());
  const [showSettings, setShowSettings] = useState(false);
  const [serverStatus, setServerStatus] = useState<AIStatusResponse | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<AIPromptHistoryItem[]>(() =>
    loadAIPromptHistory()
  );
  const [activeTab, setActiveTab] = useState<'studio' | 'history' | 'saved'>('studio');

  useEffect(() => {
    let active = true;
    fetchAIStatus()
      .then((res) => {
        if (active) setServerStatus(res);
      })
      .catch(() => {
        // Offline or unreachable status falls back gracefully
      });
    return () => {
      active = false;
    };
  }, []);

  const updateSettings = (patch: Partial<AIProviderSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveAISettings(next);
      return next;
    });
    setConnResult(null);
  };

  const pushHistory = (userPrompt: string, generatedPlan: AIDesignPlan) => {
    const entry: AIPromptHistoryItem = {
      id: `ai_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      prompt: userPrompt,
      improvedPrompt: generatedPlan.improvedPrompt,
      category: generatedPlan.category,
      createdAt: new Date().toISOString(),
      saved: false,
      plan: generatedPlan,
    };
    setHistoryItems((prev) => {
      const next = [entry, ...prev].slice(0, 40);
      saveAIPromptHistory(next);
      return next;
    });
  };

  const handleRun = async (mode: 'generate' | 'improve' | 'rewrite') => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setErrorMsg('Enter a drawing, design, image edit, vector, diagram, or CAD request.');
      return;
    }

    if (mode === 'improve') {
      const improved = improveStudioPrompt(trimmed);
      setPrompt(improved);
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await requestAIDesignPlan(trimmed, mode, settings, contextSummary);
      setPlan(result);
      if (!result.rejected) {
        pushHistory(trimmed, result);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to generate design plan.');
    } finally {
      setLoading(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConn(true);
    setConnResult(null);
    try {
      const res = await testAIConnection(settings);
      setConnResult(
        res.ok
          ? `Connected (${res.latencyMs ?? 0}ms)`
          : `Connection issue: ${res.error || 'Unavailable'}`
      );
    } catch (err) {
      setConnResult(err instanceof Error ? err.message : 'Connection test failed.');
    } finally {
      setTestingConn(false);
    }
  };

  const toggleSaveHistory = (id: string) => {
    setHistoryItems((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...item, saved: !item.saved } : item));
      saveAIPromptHistory(next);
      return next;
    });
  };

  const deleteHistoryItem = (id: string) => {
    setHistoryItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      saveAIPromptHistory(next);
      return next;
    });
  };

  const displayedHistory =
    activeTab === 'saved' ? historyItems.filter((item) => item.saved) : historyItems;

  return (
    <aside
      data-testid="uds-ai-assistant-panel"
      aria-label="AI Design Assistant"
      className="fixed inset-x-0 top-12 bottom-16 z-30 md:static md:inset-auto md:z-auto w-full md:w-80 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col shrink-0 md:h-full overflow-hidden shadow-xl md:shadow-none"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Bot className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
            AI Design Assistant
          </h2>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="uds-ai-settings-toggle"
            onClick={() => setShowSettings((s) => !s)}
            aria-expanded={showSettings}
            className={`h-7 px-2 rounded-md text-xs font-medium inline-flex items-center gap-1 border cursor-pointer ${
              showSettings
                ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Provider Settings</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Design Assistant"
            className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="px-3.5 pt-2 pb-1 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setActiveTab('studio')}
          className={`px-2.5 py-1 rounded-md text-xs font-medium cursor-pointer ${
            activeTab === 'studio'
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          Prompt Studio
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
            activeTab === 'history'
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <History className="w-3 h-3" />
          <span>History ({historyItems.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('saved')}
          className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
            activeTab === 'saved'
              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bookmark className="w-3 h-3" />
          <span>Saved</span>
        </button>
      </div>

      {/* Collapsible Provider Settings (ZERO API key fields) */}
      {showSettings && (
        <div
          data-testid="uds-ai-provider-settings"
          className="px-3.5 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0 text-xs"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-800 dark:text-slate-100">AI Provider</span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {serverStatus?.geminiConfigured ? 'Server Gemini available' : 'Built-in planner active'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'builtin', label: 'Built-in' },
                { id: 'gemini', label: 'Cloud Gemini' },
                { id: 'local', label: 'Local LLM' },
              ] as { id: AIProviderId; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({ provider: opt.id })}
                className={`py-1.5 px-2 rounded-md border font-medium cursor-pointer ${
                  settings.provider === opt.id
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {settings.provider === 'gemini' && (
            <div className="space-y-1.5">
              <label className="block text-slate-600 dark:text-slate-300">
                <span className="block mb-1">Gemini Model</span>
                <select
                  aria-label="Gemini model"
                  value={settings.model}
                  onChange={(e) => updateSettings({ model: e.target.value })}
                  className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                >
                  <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
                  <option value="gemini-4-neon">gemini-4-neon</option>
                  <option value="gemini-3.5-flash-lite">gemini-3.5-flash-lite</option>
                </select>
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Credentials are managed strictly on the server via environment variables.
              </p>
            </div>
          )}

          {settings.provider === 'local' && (
            <div className="space-y-2">
              <label className="block text-slate-600 dark:text-slate-300">
                <span className="block mb-1">Loopback Endpoint (Ollama / LM Studio)</span>
                <input
                  type="url"
                  value={settings.localEndpoint}
                  onChange={(e) => updateSettings({ localEndpoint: e.target.value })}
                  placeholder="http://localhost:11434"
                  className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                />
              </label>
              <label className="block text-slate-600 dark:text-slate-300">
                <span className="block mb-1">Local Model Name</span>
                <input
                  type="text"
                  value={settings.model}
                  onChange={(e) => updateSettings({ model: e.target.value })}
                  placeholder="llama3.2"
                  className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                />
              </label>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              disabled={testingConn}
              onClick={handleTestConnection}
              className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 font-medium cursor-pointer"
            >
              {testingConn ? 'Testing...' : 'Test Connection'}
            </button>
            {connResult && (
              <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {connResult}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Scrollable Body */}
      <div className="flex-1 overflow-y-auto studio-scroll p-3.5 space-y-3.5">
        {activeTab === 'studio' ? (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Design prompt</span>
                <span className="font-mono-num">
                  {contextSummary.objectCount} objects · {contextSummary.selectedCount} selected
                </span>
              </div>
              <textarea
                data-testid="uds-ai-prompt-input"
                aria-label="Design prompt"
                rows={4}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Describe a drawing, graphic design, image adjustment, vector path, diagram, or CAD part..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
              />
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                data-testid="uds-ai-generate-btn"
                disabled={loading}
                onClick={() => handleRun('generate')}
                className="h-8 px-3 rounded-md text-xs font-medium text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                style={{ backgroundColor: 'var(--uds-accent)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{loading ? 'Generating...' : 'Generate'}</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleRun('improve')}
                className="h-8 px-2.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Improve Prompt</span>
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleRun('rewrite')}
                className="h-8 px-2.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Rewrite</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPrompt('');
                  setPlan(null);
                  setErrorMsg(null);
                }}
                className="h-8 px-2.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>

            {/* Starter Prompt Chips */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Starter studio prompts
              </div>
              <div className="flex flex-wrap gap-1.5">
                {STARTER_PROMPTS.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => setPrompt(chip.prompt)}
                    className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[11px] text-slate-700 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 p-2.5 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Strict Domain Refusal State */}
            {plan?.rejected && (
              <div
                data-testid="uds-ai-refusal-banner"
                role="alert"
                className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-950 dark:text-amber-100 space-y-1.5"
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>Design Scope Notice</span>
                </div>
                <p className="leading-relaxed">
                  {plan.refusalReason || DOMAIN_REFUSAL_MESSAGE}
                </p>
              </div>
            )}

            {/* Generated Plan Preview & Execute */}
            {plan && !plan.rejected && (
              <div
                data-testid="uds-ai-plan-preview"
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-3 space-y-2.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-slate-100">
                      {plan.objective}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {plan.category} · {plan.provider} · {plan.operations.length} operations
                    </div>
                  </div>
                </div>

                <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                  {plan.explanation}
                </p>

                <button
                  type="button"
                  data-testid="uds-ai-apply-btn"
                  onClick={() => onApplyPlan(plan)}
                  className="w-full h-8 px-3 rounded-md text-xs font-medium bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Apply to Canvas</span>
                </button>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Structured Prompt Spec
                  </div>
                  <pre className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-mono leading-snug max-h-24 overflow-y-auto studio-scroll">
                    {plan.structuredPrompt}
                  </pre>
                </div>

                <div className="space-y-1">
                  <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Planned Canvas Actions
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300">
                    {plan.operations.slice(0, 6).map((op, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="truncate">
                          {op.type}: {op.name || op.textContent || op.symbolId || op.connectorLabel || 'element'}
                        </span>
                      </li>
                    ))}
                    {plan.operations.length > 6 && (
                      <li className="text-slate-500 dark:text-slate-400 pl-4">
                        +{plan.operations.length - 6} more operations
                      </li>
                    )}
                  </ul>
                </div>

                {plan.usage && (
                  <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                    Tokens: {plan.usage.promptTokenCount ?? 0} in / {plan.usage.candidatesTokenCount ?? 0} out
                  </div>
                )}
              </div>
            )}
          </>
        ) : (
          <div className="space-y-2">
            {displayedHistory.length === 0 ? (
              <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
                {activeTab === 'saved'
                  ? 'Bookmark prompts from your history to keep favorite design recipes here.'
                  : 'Generated design prompts will appear here.'}
              </div>
            ) : (
              displayedHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-2.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span>
                      {item.category} · {new Date(item.createdAt).toLocaleTimeString()}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleSaveHistory(item.id)}
                        title={item.saved ? 'Remove bookmark' : 'Bookmark prompt'}
                        className={`p-1 rounded cursor-pointer ${
                          item.saved
                            ? 'text-amber-500'
                            : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteHistoryItem(item.id)}
                        title="Delete prompt"
                        className="p-1 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="text-slate-800 dark:text-slate-200 line-clamp-3">{item.prompt}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setPrompt(item.prompt);
                      setActiveTab('studio');
                    }}
                    className="text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                  >
                    Load into Prompt Studio
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
