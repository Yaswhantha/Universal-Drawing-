import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DIST_DIR = path.resolve(__dirname, 'dist');

const SUPPORTED_GEMINI_MODELS = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (Fast Design & Prompting)' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Complex Diagrams & CAD)' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (Low-Latency Edits)' },
] as const;

const ALLOWED_GEMINI_MODEL_SET = new Set<string>(SUPPORTED_GEMINI_MODELS.map((m) => m.id));

const DOMAIN_REFUSAL_MESSAGE =
  'I am the Universal Drawing Studio AI Assistant. I only support drawing, graphic design, image editing, vector design, diagrams, CAD, and features available in this application.';

const DESIGN_DOMAIN_KEYWORDS = [
  'draw', 'drawing', 'sketch', 'paint', 'brush', 'pencil', 'pen', 'eraser', 'ink', 'stroke',
  'graphic', 'design', 'illustrat', 'vector', 'shape', 'rect', 'rectangle', 'square', 'circle',
  'ellipse', 'triangle', 'polygon', 'star', 'arrow', 'line', 'curve', 'bezier', 'path', 'icon',
  'logo', 'brand', 'poster', 'banner', 'flyer', 'card', 'mockup', 'ui', 'wireframe', 'layout',
  'composition', 'palette', 'color', 'gradient', 'shadow', 'opacity', 'transparent', 'background',
  'image', 'photo', 'crop', 'resize', 'rotate', 'mask', 'clip', 'filter', 'brightness', 'brighter',
  'brighten', 'contrast', 'saturation', 'hue', 'exposure', 'temperature', 'sharpen', 'blur', 'pixelate',
  'vignette', 'remove background', 'diagram', 'flowchart', 'mind map', 'mindmap', 'org chart',
  'network', 'uml', 'er diagram', 'erd', 'database', 'schema', 'architecture', 'block diagram',
  'circuit', 'schematic', 'resistor', 'capacitor', 'ic', 'cad', 'technical', 'blueprint',
  'dimension', 'dimensions', 'angle', 'unit', 'mm', 'cm', 'm', 'meter', 'meters', 'inch', 'inches', 'feet',
  'width', 'height', 'radius', 'diameter', 'fillet', 'chamfer', 'offset', 'hatch', 'custom shape',
  'artboard', 'canvas', 'grid', 'ruler', 'guide', 'snap', 'layer', 'group', 'ungroup', 'align',
  'distribute', 'boolean', 'union', 'subtract', 'intersect', 'exclude', 'combine', 'compound',
  'anchor', 'text', 'typography', 'font', 'heading', 'title', 'label', 'export', 'import', 'svg',
  'png', 'pdf', 'dxf', 'tool', 'studio', 'uds', 'template', 'tutorial', 'help', 'explain',
  'selected', 'object', 'improve', 'optimize', 'change', 'make', 'create', 'add', 'move', 'scale',
];

const OFF_TOPIC_PATTERNS = [
  /\b(python|javascript|typescript|java|c\+\+|rust|golang|sql query|leetcode|algorithm homework|sort array)\b/i,
  /\b(weather|forecast|stock price|bitcoin|crypto|forex|sports score|movie|song lyrics|recipe|cook)\b/i,
  /\b(medical advice|diagnose|lawyer|legal advice|relationship advice|horoscope|write an essay|history of rome)\b/i,
];

function isDesignDomainPrompt(prompt: string): boolean {
  const trimmed = prompt.trim();
  if (!trimmed) return false;
  const lower = trimmed.toLowerCase();
  const hasDesignTerm = DESIGN_DOMAIN_KEYWORDS.some((kw) => lower.includes(kw));
  if (hasDesignTerm) return true;
  if (OFF_TOPIC_PATTERNS.some((re) => re.test(lower))) return false;
  return false;
}

function validateSafeLocalEndpoint(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(mode: 'generate' | 'improve' | 'rewrite', canvasContext: unknown): string {
  const ctxSummary = JSON.stringify(canvasContext ?? {}).slice(0, 3500);
  return [
    'You are the Universal Drawing Studio V5 AI Design Assistant.',
    'STRICT DOMAIN RULE: You ONLY assist with Universal Drawing Studio V5 tasks: drawing, vector graphic design, shapes, illustrations, image editing, photo composition, logos/icons, posters/banners, UI mockups, diagrams (flowchart, mind map, network, UML, ER, architecture, electrical/CAD), typography, color palettes, layouts, layers, exports, and UDS tools. Do NOT generate animation timelines or keyframe animation.',
    `If the user request is outside Universal Drawing Studio V5, set rejected=true and refusalReason="${DOMAIN_REFUSAL_MESSAGE}" and return empty operations.`,
    `Requested mode: ${mode}.`,
    `Active canvas context JSON: ${ctxSummary}`,
    'Every canvas operation you emit must strictly match one of the supported action types (addShape, addText, addSymbol, addConnector, addDimension, updateSelected, setBackground, alignSelected, arrangeLayers, explainTool) with numeric coordinates inside the canvas (96 px = 1 inch, 37.795 px = 1 cm, 3.7795 px = 1 mm, 3779.5 px = 1 m).',
    'For shape variant use one of: rect, roundedRect, square, circle, ellipse, triangle, diamond, pentagon, hexagon, octagon, star, burst, pill, badge, speechBubble, heart, cloudShape, cross, blockArrowRight, frame, line, arrow, doubleArrow.',
    'For addDimension emit targetIndex (0-based index of the earlier addShape operation), dimensionType (horizontal, vertical, linear, aligned, angular, radius, diameter), dimLineOffset (e.g. -32 or 32), and unit.',
    'For structured prompt text, format cleanly with uppercase section headers: PROJECT:, DESIGN TYPE:, CANVAS:, STYLE:, COLORS:, ELEMENTS:, LAYERS:, EFFECTS:, OUTPUT:.',
  ].join('\n');
}

const AI_DESIGN_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    rejected: { type: Type.BOOLEAN },
    refusalReason: { type: Type.STRING },
    objective: { type: Type.STRING },
    category: { type: Type.STRING },
    improvedPrompt: { type: Type.STRING },
    structuredPrompt: { type: Type.STRING },
    explanation: { type: Type.STRING },
    canvasWidth: { type: Type.INTEGER },
    canvasHeight: { type: Type.INTEGER },
    backgroundColor: { type: Type.STRING },
    layerNames: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    effectsSummary: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    operations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING },
          name: { type: Type.STRING },
          shapeVariant: { type: Type.STRING },
          symbolId: { type: Type.STRING },
          x: { type: Type.NUMBER },
          y: { type: Type.NUMBER },
          width: { type: Type.NUMBER },
          height: { type: Type.NUMBER },
          fill: { type: Type.STRING },
          stroke: { type: Type.STRING },
          strokeWidth: { type: Type.NUMBER },
          opacity: { type: Type.NUMBER },
          rotation: { type: Type.NUMBER },
          textContent: { type: Type.STRING },
          fontSize: { type: Type.INTEGER },
          textColor: { type: Type.STRING },
          fromIndex: { type: Type.INTEGER },
          toIndex: { type: Type.INTEGER },
          targetIndex: { type: Type.INTEGER },
          dimensionType: { type: Type.STRING },
          dimLineOffset: { type: Type.NUMBER },
          unit: { type: Type.STRING },
          connectorLabel: { type: Type.STRING },
          alignMode: { type: Type.STRING },
          layerAction: { type: Type.STRING },
          imageAdjustmentsPatch: {
            type: Type.OBJECT,
            properties: {
              brightness: { type: Type.NUMBER },
              contrast: { type: Type.NUMBER },
              saturation: { type: Type.NUMBER },
              exposure: { type: Type.NUMBER },
              presetFilter: { type: Type.STRING },
            },
          },
        },
      },
    },
  },
};

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    res.json({
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      models: SUPPORTED_GEMINI_MODELS,
      localPresets: [
        { id: 'ollama', label: 'Ollama (Local)', defaultEndpoint: 'http://localhost:11434', defaultModel: 'llama3.2' },
        { id: 'lmstudio', label: 'LM Studio (Local OpenAI API)', defaultEndpoint: 'http://localhost:1234', defaultModel: 'local-model' },
      ],
    });
  });

  app.post('/api/ai/test', async (req: Request, res: Response) => {
    const provider = String(req.body?.provider ?? 'gemini');
    const model = String(req.body?.model ?? 'gemini-4-hydrogen');
    const timeoutMs = Math.max(2000, Math.min(30000, Number(req.body?.timeoutMs ?? 12000)));
    const started = Date.now();

    if (provider === 'gemini') {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          ok: false,
          provider: 'gemini',
          error: 'GEMINI_API_KEY is not configured in environment secrets. Use Built-in Studio Planner or configure GEMINI_API_KEY.',
        });
        return;
      }
      const chosenModel = ALLOWED_GEMINI_MODEL_SET.has(model) ? model : 'gemini-4-hydrogen';
      try {
        const result = await Promise.race([
          ai.models.generateContent({
            model: chosenModel,
            contents: 'Reply with OK.',
            config: {
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Gemini connection test timed out.')), timeoutMs)
          ),
        ]);
        res.json({
          ok: true,
          provider: 'gemini',
          model: chosenModel,
          latencyMs: Date.now() - started,
          reply: (result.text ?? 'OK').trim(),
          usage: result.usageMetadata ?? null,
        });
      } catch (err) {
        res.status(502).json({
          ok: false,
          provider: 'gemini',
          model: chosenModel,
          latencyMs: Date.now() - started,
          error: err instanceof Error ? err.message : 'Failed to reach Gemini API.',
        });
      }
      return;
    }

    if (provider === 'local') {
      const endpointRaw = String(req.body?.localEndpoint ?? 'http://localhost:11434');
      const safeUrl = validateSafeLocalEndpoint(endpointRaw);
      if (!safeUrl) {
        res.status(400).json({
          ok: false,
          provider: 'local',
          error: 'Local AI endpoint must target http(s)://localhost or http(s)://127.0.0.1.',
        });
        return;
      }
      try {
        const tagsUrl = new URL('/api/tags', safeUrl);
        const upstream = await fetch(tagsUrl.toString(), {
          method: 'GET',
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (upstream.ok) {
          const data = (await upstream.json()) as { models?: Array<{ name?: string }> };
          const models = Array.isArray(data.models) ? data.models.map((m) => m.name).filter(Boolean) : [];
          res.json({
            ok: true,
            provider: 'local',
            latencyMs: Date.now() - started,
            models,
          });
          return;
        }
        const v1Url = new URL('/v1/models', safeUrl);
        const v1Res = await fetch(v1Url.toString(), {
          method: 'GET',
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!v1Res.ok) {
          throw new Error(`Local model server responded with HTTP ${v1Res.status}.`);
        }
        const v1Data = (await v1Res.json()) as { data?: Array<{ id?: string }> };
        const models = Array.isArray(v1Data.data) ? v1Data.data.map((m) => m.id).filter(Boolean) : [];
        res.json({
          ok: true,
          provider: 'local',
          latencyMs: Date.now() - started,
          models,
        });
      } catch (err) {
        res.status(502).json({
          ok: false,
          provider: 'local',
          latencyMs: Date.now() - started,
          error: err instanceof Error ? err.message : 'Local AI endpoint unreachable.',
        });
      }
      return;
    }

    res.status(400).json({ ok: false, error: `Unsupported AI provider: ${provider}` });
  });

  app.post('/api/ai/generate', async (req: Request, res: Response) => {
    const prompt = String(req.body?.prompt ?? '').trim();
    const provider = String(req.body?.provider ?? 'gemini');
    const mode = (req.body?.mode === 'improve' || req.body?.mode === 'rewrite' ? req.body.mode : 'generate') as
      | 'generate'
      | 'improve'
      | 'rewrite';
    const model = String(req.body?.model ?? 'gemini-4-hydrogen');
    const timeoutMs = Math.max(3000, Math.min(45000, Number(req.body?.timeoutMs ?? 20000)));
    const canvasContext = req.body?.canvasContext ?? {};

    if (!prompt) {
      res.status(400).json({ error: 'Please enter a design prompt.' });
      return;
    }

    if (!isDesignDomainPrompt(prompt)) {
      res.json({
        rejected: true,
        refusalReason: DOMAIN_REFUSAL_MESSAGE,
        structuredPrompt: '',
        operations: [],
      });
      return;
    }

    if (provider === 'gemini') {
      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY is not configured in Settings > Secrets. Switch to Built-in Studio Planner or configure GEMINI_API_KEY.',
        });
        return;
      }
      const chosenModel = ALLOWED_GEMINI_MODEL_SET.has(model) ? model : 'gemini-4-hydrogen';
      try {
        const response = await Promise.race([
          ai.models.generateContent({
            model: chosenModel,
            contents: `User design request: "${prompt}"`,
            config: {
              systemInstruction: buildSystemInstruction(mode, canvasContext),
              responseMimeType: 'application/json',
              responseSchema: AI_DESIGN_RESPONSE_SCHEMA,
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Gemini AI request timed out.')), timeoutMs)
          ),
        ]);

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          res.status(502).json({ error: 'AI provider returned an empty response.' });
          return;
        }
        const parsed = JSON.parse(rawText);
        res.json({
          ...parsed,
          provider: 'gemini',
          model: chosenModel,
          usage: response.usageMetadata ?? null,
        });
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Gemini AI generation failed.',
        });
      }
      return;
    }

    if (provider === 'local') {
      const endpointRaw = String(req.body?.localEndpoint ?? 'http://localhost:11434');
      const safeUrl = validateSafeLocalEndpoint(endpointRaw);
      if (!safeUrl) {
        res.status(400).json({
          error: 'Local AI endpoint must target http(s)://localhost or http(s)://127.0.0.1.',
        });
        return;
      }
      try {
        const sys = buildSystemInstruction(mode, canvasContext);
        const chatUrl = new URL('/v1/chat/completions', safeUrl);
        const upstream = await fetch(chatUrl.toString(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            model: model || 'llama3.2',
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: sys },
              { role: 'user', content: `Return strictly JSON matching the UDS design schema for: ${prompt}` },
            ],
          }),
        });
        if (!upstream.ok) {
          throw new Error(`Local model server returned HTTP ${upstream.status}.`);
        }
        const payload = (await upstream.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
        };
        const content = payload.choices?.[0]?.message?.content ?? '';
        const parsed = JSON.parse(content);
        res.json({
          ...parsed,
          provider: 'local',
          model,
          usage: payload.usage
            ? {
                promptTokenCount: payload.usage.prompt_tokens ?? 0,
                candidatesTokenCount: payload.usage.completion_tokens ?? 0,
                totalTokenCount: payload.usage.total_tokens ?? 0,
              }
            : null,
        });
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Local AI generation failed.',
        });
      }
      return;
    }

    res.status(400).json({ error: `Unsupported AI provider: ${provider}` });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.ENABLE_HMR === 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Universal Drawing Studio V5 server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Universal Drawing Studio server:', err);
  process.exit(1);
});
