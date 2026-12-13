import type {
  CadDimensionType,
  CanvasObject,
  ImageAdjustments,
  MeasurementUnit,
  ShapeVariant,
  StudioModuleId,
  UDSProject,
} from '../types/studio';
import {
  alignObjects,
  type AlignMode,
  generateId,
  reorderObjectZ,
  type ZOrderAction,
} from './geometry';
import { SYMBOL_CATALOG } from './libraryCatalog';
import { createDefaultImageAdjustments } from './imageProcessing';
import {
  convertUnitToPx,
  createAssociativeDimensionForObject,
  recomputeAssociativeDimensions,
} from './cadEngine';

export const DOMAIN_REFUSAL_MESSAGE =
  'I am the Universal Drawing Studio AI Assistant. I only support drawing, graphic design, image editing, vector design, diagrams, CAD, and features available in this application.';

export type AIProviderId = 'builtin' | 'gemini' | 'local';

export interface AIProviderSettings {
  provider: AIProviderId;
  model: string;
  localEndpoint: string;
  timeoutMs: number;
}

export interface AIStatusResponse {
  geminiConfigured: boolean;
  models: { id: string; label: string }[];
  localPresets: { id: string; label: string; defaultEndpoint: string; defaultModel: string }[];
}

export interface AIUsageMetrics {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
}

export type AIOperationType =
  | 'addShape'
  | 'addText'
  | 'addSymbol'
  | 'addConnector'
  | 'addDimension'
  | 'updateSelected'
  | 'setBackground'
  | 'alignSelected'
  | 'arrangeLayers'
  | 'explainTool';

export interface AIDesignOperation {
  type: AIOperationType;
  name?: string;
  shapeVariant?: ShapeVariant;
  symbolId?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
  rotation?: number;
  cornerRadius?: number;
  textContent?: string;
  fontSize?: number;
  textColor?: string;
  fromIndex?: number;
  toIndex?: number;
  targetIndex?: number;
  dimensionType?: CadDimensionType;
  dimLineOffset?: number;
  unit?: MeasurementUnit;
  connectorLabel?: string;
  alignMode?: AlignMode;
  layerAction?: ZOrderAction;
  gradient?: { startColor: string; endColor: string; angle: number };
  imageAdjustmentsPatch?: Partial<ImageAdjustments>;
}

export interface AIDesignPlan {
  rejected: boolean;
  refusalReason?: string;
  objective: string;
  category: string;
  improvedPrompt: string;
  structuredPrompt: string;
  explanation: string;
  canvasWidth?: number;
  canvasHeight?: number;
  backgroundColor?: string;
  layerNames?: string[];
  effectsSummary?: string[];
  operations: AIDesignOperation[];
  provider?: AIProviderId;
  model?: string;
  usage?: AIUsageMetrics | null;
}

export interface AIPromptHistoryItem {
  id: string;
  prompt: string;
  improvedPrompt: string;
  category: string;
  createdAt: string;
  saved?: boolean;
  plan?: AIDesignPlan;
}

export interface AICanvasContextSummary {
  projectName: string;
  activeModule: StudioModuleId;
  objectCount: number;
  selectedCount: number;
  selectedNames: string[];
  canvasWidth: number;
  canvasHeight: number;
  unit: string;
}

const AI_SETTINGS_KEY = 'uds_ai_settings_v5';
const AI_HISTORY_KEY = 'uds_ai_prompt_history_v5';

export function loadAISettings(): AIProviderSettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AIProviderSettings>;
      return {
        provider:
          parsed.provider === 'gemini' || parsed.provider === 'local'
            ? parsed.provider
            : 'builtin',
        model: parsed.model || 'gemini-4-hydrogen',
        localEndpoint: parsed.localEndpoint || 'http://localhost:11434',
        timeoutMs: Math.max(3000, Math.min(45000, parsed.timeoutMs || 20000)),
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    provider: 'builtin',
    model: 'gemini-4-hydrogen',
    localEndpoint: 'http://localhost:11434',
    timeoutMs: 20000,
  };
}

export function saveAISettings(settings: AIProviderSettings): void {
  try {
    localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadAIPromptHistory(): AIPromptHistoryItem[] {
  try {
    const raw = localStorage.getItem(AI_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AIPromptHistoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAIPromptHistory(items: AIPromptHistoryItem[]): void {
  try {
    localStorage.setItem(AI_HISTORY_KEY, JSON.stringify(items.slice(0, 40)));
  } catch {
    // ignore
  }
}

const DESIGN_DOMAIN_TERMS = [
  'draw', 'drawing', 'sketch', 'paint', 'brush', 'pencil', 'pen', 'eraser', 'calligraphy', 'airbrush',
  'graphic', 'design', 'illustrat', 'vector', 'shape', 'rect', 'rectangle', 'square', 'circle',
  'ellipse', 'triangle', 'polygon', 'star', 'arrow', 'line', 'curve', 'bezier', 'path', 'icon',
  'logo', 'brand', 'poster', 'banner', 'flyer', 'card', 'mockup', 'ui', 'wireframe', 'layout',
  'composition', 'palette', 'color', 'gradient', 'shadow', 'opacity', 'transparent', 'transparency',
  'background', 'image', 'photo', 'crop', 'resize', 'rotate', 'mask', 'clip', 'filter', 'brightness',
  'brighter', 'brighten', 'darker', 'darken', 'contrast', 'saturation', 'hue', 'exposure', 'temperature',
  'sharpen', 'blur', 'pixelate', 'vignette', 'grayscale', 'sepia', 'vivid', 'remove background',
  'diagram', 'flowchart', 'mind map', 'mindmap', 'org chart', 'network', 'uml', 'er diagram', 'erd',
  'database', 'schema', 'architecture', 'block diagram', 'circuit', 'schematic', 'resistor',
  'capacitor', 'op-amp', 'opamp', 'ic', 'cad', 'technical', 'blueprint', 'dimension', 'dimensions',
  'angle', 'unit', 'mm', 'cm', 'm', 'meter', 'meters', 'in', 'inch', 'inches', 'ft', 'feet',
  'width', 'height', 'radius', 'diameter', 'fillet', 'chamfer', 'offset', 'hatch', 'custom shape',
  'artboard', 'canvas', 'grid', 'ruler', 'guide', 'snap', 'layer',
  'group', 'ungroup', 'align', 'distribute', 'boolean', 'union', 'subtract', 'intersect', 'exclude',
  'combine', 'compound', 'anchor', 'text', 'typography', 'font', 'heading', 'title', 'label',
  'export', 'import', 'svg', 'png', 'pdf', 'dxf', 'tool', 'studio', 'uds', 'template', 'tutorial',
  'selected', 'badge', 'flange', 'bracket', 'topology', 'server', 'router', 'switch', 'firewall',
  'constraint', 'command', 'retouch', 'clone', 'heal', 'dodge', 'burn', 'bleed', 'margin', 'page',
  'print', 'block', 'xref', 'multileader', 'eyedropper', 'knife', 'scissors', 'shape builder',
];

const OFF_TOPIC_PATTERNS = [
  /\b(python|javascript|typescript|java|c\+\+|rust|golang|sql query|leetcode|sort an array|bubble sort)\b/i,
  /\b(weather|forecast|stock price|bitcoin|crypto|forex|sports score|movie review|song lyrics|recipe|cook|pasta|cake)\b/i,
  /\b(medical advice|diagnose|symptom|lawyer|legal advice|relationship advice|horoscope|history of|capital of)\b/i,
];

export function validateDesignPromptDomain(prompt: string): {
  valid: boolean;
  refusalReason?: string;
} {
  const clean = prompt.trim();
  if (!clean) {
    return { valid: false, refusalReason: 'Please enter a design-related request.' };
  }
  const lower = clean.toLowerCase();
  const hasDesignKeyword = DESIGN_DOMAIN_TERMS.some((kw) => {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = kw.length <= 4 ? `\\b${escaped}\\b` : `\\b${escaped}`;
    return new RegExp(pattern, 'i').test(lower);
  });
  if (hasDesignKeyword) {
    return { valid: true };
  }
  if (OFF_TOPIC_PATTERNS.some((re) => re.test(lower))) {
    return { valid: false, refusalReason: DOMAIN_REFUSAL_MESSAGE };
  }
  return { valid: false, refusalReason: DOMAIN_REFUSAL_MESSAGE };
}

export function buildStructuredStudioPrompt(params: {
  project: string;
  designType: string;
  canvasSize: string;
  style: string;
  colors: string;
  elements: string;
  layers: string;
  effects: string;
  output: string;
}): string {
  return [
    `PROJECT: ${params.project}`,
    `DESIGN TYPE: ${params.designType}`,
    `CANVAS: ${params.canvasSize}`,
    `STYLE: ${params.style}`,
    `COLORS: ${params.colors}`,
    `ELEMENTS: ${params.elements}`,
    `LAYERS: ${params.layers}`,
    `EFFECTS: ${params.effects}`,
    `OUTPUT: ${params.output}`,
  ].join('\n');
}

export function improveStudioPrompt(prompt: string): string {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();
  const extras: string[] = [];
  if (!/color|palette|blue|dark|light|gradient|bright/.test(lower)) {
    extras.push('harmonious cobalt & slate palette with clean contrast');
  }
  if (!/size|px|in|ft|16:9|square|canvas/.test(lower)) {
    extras.push('high-precision vector artboard layout');
  }
  if (!/layer|align/.test(lower)) {
    extras.push('organized named layers with smart alignment');
  }
  return extras.length > 0 ? `${clean} — with ${extras.join(', ')}.` : clean;
}

export function rewriteStudioPromptForProduction(prompt: string): string {
  const improved = improveStudioPrompt(prompt);
  return `Universal Drawing Studio V6 Specification: Create ${improved} Use precision vector geometry, parametric constraints, editable text layers, print margins/bleed if applicable, and export-ready SVG/PNG/PDF/DXF composition.`;
}

export function buildDeterministicDesignPlan(
  prompt: string,
  mode: 'generate' | 'improve' | 'rewrite',
  ctx?: AICanvasContextSummary
): AIDesignPlan {
  const check = validateDesignPromptDomain(prompt);
  if (!check.valid) {
    return {
      rejected: true,
      refusalReason: check.refusalReason ?? DOMAIN_REFUSAL_MESSAGE,
      objective: 'Rejected non-design prompt',
      category: 'Restricted',
      improvedPrompt: '',
      structuredPrompt: '',
      explanation: check.refusalReason ?? DOMAIN_REFUSAL_MESSAGE,
      operations: [],
      provider: 'builtin',
    };
  }

  const lower = prompt.toLowerCase();
  const improved =
    mode === 'rewrite' ? rewriteStudioPromptForProduction(prompt) : improveStudioPrompt(prompt);

  // 1. Selected object & image adjustment commands
  if (
    /\b(selected|selection|make it|make my|change color|transparent|align|distribute|bring to front|send to back|brighter|brighten|darker|contrast|saturation|grayscale|sepia|vivid)\b/.test(
      lower
    )
  ) {
    const ops: AIDesignOperation[] = [];
    const imgAdj: Partial<ImageAdjustments> = {};
    if (lower.includes('brighter') || lower.includes('brighten') || lower.includes('brightness')) {
      imgAdj.brightness = 28;
      imgAdj.exposure = 12;
    }
    if (lower.includes('darker') || lower.includes('darken')) {
      imgAdj.brightness = -24;
    }
    if (lower.includes('contrast')) {
      imgAdj.contrast = 25;
    }
    if (lower.includes('saturation') || lower.includes('vivid')) {
      imgAdj.saturation = 32;
      imgAdj.presetFilter = 'vivid';
    }
    if (lower.includes('grayscale')) {
      imgAdj.presetFilter = 'grayscale';
    }
    if (lower.includes('sepia')) {
      imgAdj.presetFilter = 'sepia';
    }

    if (Object.keys(imgAdj).length > 0) {
      ops.push({ type: 'updateSelected', imageAdjustmentsPatch: imgAdj });
    } else if (lower.includes('transparent')) {
      ops.push({ type: 'updateSelected', fill: 'none', opacity: 0.9 });
    } else if (lower.includes('red')) {
      ops.push({ type: 'updateSelected', fill: '#fee2e2', stroke: '#dc2626' });
    } else if (lower.includes('blue') || lower.includes('cobalt')) {
      ops.push({ type: 'updateSelected', fill: '#dbeafe', stroke: '#2563eb' });
    } else if (lower.includes('green') || lower.includes('emerald')) {
      ops.push({ type: 'updateSelected', fill: '#d1fae5', stroke: '#059669' });
    } else if (lower.includes('amber') || lower.includes('gold')) {
      ops.push({ type: 'updateSelected', fill: '#fef3c7', stroke: '#d97706' });
    }

    if (lower.includes('align center')) {
      ops.push({ type: 'alignSelected', alignMode: 'center' });
    } else if (lower.includes('align left')) {
      ops.push({ type: 'alignSelected', alignMode: 'left' });
    } else if (lower.includes('align right')) {
      ops.push({ type: 'alignSelected', alignMode: 'right' });
    }

    if (lower.includes('front')) {
      ops.push({ type: 'arrangeLayers', layerAction: 'front' });
    } else if (lower.includes('back')) {
      ops.push({ type: 'arrangeLayers', layerAction: 'back' });
    }

    if (ops.length === 0) {
      ops.push({
        type: 'updateSelected',
        gradient: { startColor: '#2563eb', endColor: '#1e1b4b', angle: 135 },
      });
    }

    return {
      rejected: false,
      objective:
        Object.keys(imgAdj).length > 0
          ? 'Adjust Selected Image Properties'
          : 'Update Selected Canvas Objects',
      category: Object.keys(imgAdj).length > 0 ? 'Image Editing' : 'Selection & Styling',
      improvedPrompt: improved,
      structuredPrompt: buildStructuredStudioPrompt({
        project: ctx?.projectName || 'Active UDS Project',
        designType: Object.keys(imgAdj).length > 0 ? 'Non-Destructive Image Adjustment' : 'Object Property & Layer Edit',
        canvasSize: `${ctx?.canvasWidth || 1600}x${ctx?.canvasHeight || 1000}`,
        style: 'Clean studio refinement',
        colors: 'Updated per instruction',
        elements: `${ctx?.selectedCount || 1} selected canvas object(s)`,
        layers: 'Preserve current layer hierarchy',
        effects: Object.keys(imgAdj).length > 0 ? JSON.stringify(imgAdj) : 'Updated fill/stroke/alignment attributes',
        output: 'Live Canvas Update',
      }),
      explanation: `Prepared ${ops.length} direct modification operation(s) for the selected objects.`,
      operations: ops,
      provider: 'builtin',
    };
  }

  // 2. Network Diagram generation
  if (/\b(network|topology|router|switch|firewall|server|lan|wan|cloud)\b/.test(lower)) {
    const ops: AIDesignOperation[] = [
      { type: 'addSymbol', symbolId: 'net_cloud', name: 'WAN Internet', x: 140, y: 260 },
      { type: 'addSymbol', symbolId: 'net_firewall', name: 'Edge Firewall', x: 320, y: 260 },
      { type: 'addSymbol', symbolId: 'net_router', name: 'Core Router', x: 490, y: 260 },
      { type: 'addSymbol', symbolId: 'net_switch', name: 'Distribution Switch', x: 670, y: 260 },
      { type: 'addSymbol', symbolId: 'net_server', name: 'App Server', x: 860, y: 170 },
      { type: 'addSymbol', symbolId: 'net_database', name: 'Primary DB', x: 860, y: 340 },
      { type: 'addConnector', fromIndex: 0, toIndex: 1, connectorLabel: '10G Fiber', stroke: '#0284c7' },
      { type: 'addConnector', fromIndex: 1, toIndex: 2, connectorLabel: 'DMZ', stroke: '#dc2626' },
      { type: 'addConnector', fromIndex: 2, toIndex: 3, connectorLabel: 'Trunk', stroke: '#1d4ed8' },
      { type: 'addConnector', fromIndex: 3, toIndex: 4, stroke: '#334155' },
      { type: 'addConnector', fromIndex: 3, toIndex: 5, stroke: '#047857' },
    ];
    return {
      rejected: false,
      objective: 'Enterprise Network Topology Diagram',
      category: 'Network Diagram',
      improvedPrompt: improved,
      structuredPrompt: buildStructuredStudioPrompt({
        project: 'Enterprise Network Architecture',
        designType: 'Computer Network Topology Diagram',
        canvasSize: '1200x760',
        style: 'Technical vector diagram with crisp orthogonal links',
        colors: 'Cobalt #1d4ed8, Cyan #0284c7, Emerald #047857, Slate #0f172a',
        elements: 'WAN Cloud, Edge Firewall, Core Router, Switch, App Server, Database, Orthogonal Links',
        layers: 'Network Topology',
        effects: 'Clean labeled port connectors',
        output: 'SVG / PDF / PNG',
      }),
      explanation: 'Constructed a 6-node network topology with connected firewall, router, switch, server, and database nodes.',
      layerNames: ['Network Topology'],
      effectsSummary: ['Port-snapped orthogonal connectors'],
      operations: ops,
      provider: 'builtin',
    };
  }

  // 3. ER / Database Schema Diagram
  if (/\b(er diagram|erd|database|schema|sql|entity|table)\b/.test(lower)) {
    const ops: AIDesignOperation[] = [
      { type: 'addSymbol', symbolId: 'er_table_crowsfoot', name: 'Customers', x: 180, y: 220 },
      { type: 'addSymbol', symbolId: 'er_table_crowsfoot', name: 'Orders', x: 480, y: 220 },
      { type: 'addSymbol', symbolId: 'er_table_crowsfoot', name: 'Order_Items', x: 480, y: 420 },
      { type: 'addConnector', fromIndex: 0, toIndex: 1, connectorLabel: '1 : N places', stroke: '#1d4ed8' },
      { type: 'addConnector', fromIndex: 1, toIndex: 2, connectorLabel: '1 : 1..N contains', stroke: '#047857' },
    ];
    return {
      rejected: false,
      objective: 'Relational Database ER Diagram',
      category: 'Database ER Diagram',
      improvedPrompt: improved,
      structuredPrompt: buildStructuredStudioPrompt({
        project: 'Relational Database Schema',
        designType: 'Entity Relationship Diagram (ERD)',
        canvasSize: '1100x720',
        style: 'Structured technical schema',
        colors: 'Blue #1d4ed8, Emerald #047857, White #ffffff',
        elements: 'Customers, Orders, Order_Items entities + cardinality connectors',
        layers: 'Schema Entities',
        effects: 'Grid-aligned layout',
        output: 'SVG / PDF / JSON',
      }),
      explanation: 'Generated a 3-entity relational schema with Crow’s Foot cardinality connectors.',
      operations: ops,
      provider: 'builtin',
    };
  }

  // 4. Flowchart / UML / Algorithm
  if (/\b(flowchart|uml|mind map|mindmap|org chart|workflow|process)\b/.test(lower)) {
    const ops: AIDesignOperation[] = [
      { type: 'addShape', shapeVariant: 'pill', name: 'Start', x: 340, y: 120, width: 180, height: 56, fill: '#d1fae5', stroke: '#059669', textContent: 'Start Process', fontSize: 15, textColor: '#065f46' },
      { type: 'addShape', shapeVariant: 'roundedRect', name: 'Validate Input', x: 320, y: 220, width: 220, height: 70, fill: '#dbeafe', stroke: '#2563eb', cornerRadius: 12, textContent: 'Validate Input Data', fontSize: 14, textColor: '#1e3a8a' },
      { type: 'addShape', shapeVariant: 'diamond', name: 'Decision', x: 350, y: 335, width: 160, height: 100, fill: '#fef3c7', stroke: '#d97706', textContent: 'Valid?', fontSize: 14, textColor: '#92400e' },
      { type: 'addShape', shapeVariant: 'pill', name: 'Complete', x: 340, y: 485, width: 180, height: 56, fill: '#ede9fe', stroke: '#7c3aed', textContent: 'Done', fontSize: 15, textColor: '#5b21b6' },
      { type: 'addConnector', fromIndex: 0, toIndex: 1, stroke: '#334155' },
      { type: 'addConnector', fromIndex: 1, toIndex: 2, stroke: '#334155' },
      { type: 'addConnector', fromIndex: 2, toIndex: 3, connectorLabel: 'Yes', stroke: '#059669' },
    ];
    return {
      rejected: false,
      objective: 'Structured Process Flowchart',
      category: 'Flowcharts & UML',
      improvedPrompt: improved,
      structuredPrompt: buildStructuredStudioPrompt({
        project: 'Process Workflow Flowchart',
        designType: 'Algorithmic Flowchart',
        canvasSize: '960x720',
        style: 'Clean geometric flowchart',
        colors: 'Emerald #059669, Cobalt #2563eb, Amber #d97706, Violet #7c3aed',
        elements: 'Start terminal, process block, decision diamond, completion node, directional arrows',
        layers: 'Flowchart',
        effects: 'Center-aligned flow hierarchy',
        output: 'SVG / PNG / PDF',
      }),
      explanation: 'Created a 4-stage vertical flowchart with Start, Process, Decision Diamond, and Done nodes.',
      operations: ops,
      provider: 'builtin',
    };
  }

  // 4.5 Measured Parametric CAD Shape + Associative Dimensions
  const unitTokenToMeasurement = (raw?: string): MeasurementUnit => {
    const t = (raw || '').toLowerCase();
    if (t.startsWith('mm') || t.includes('millimeter')) return 'mm';
    if (t.startsWith('cm') || t.includes('centimeter')) return 'cm';
    if (t === 'm' || t.includes('meter')) return 'm';
    if (t === 'ft' || t.includes('feet') || t.includes('foot')) return 'ft';
    if (t === 'px' || t.includes('pixel')) return 'px';
    if (t === 'pt' || t.includes('point')) return 'pt';
    return 'in';
  };
  const widthMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(inches|inch|in|feet|foot|ft|meters|meter|m|mm|cm|px|pt)?\s*(?:wide|width|\bw\b)/i)
    || prompt.match(/(?:width\s*(?:of|=|:)?\s*)(\d+(?:\.\d+)?)\s*(inches|inch|in|feet|foot|ft|meters|meter|m|mm|cm|px|pt)?/i);
  const heightMatch = prompt.match(/(\d+(?:\.\d+)?)\s*(inches|inch|in|feet|foot|ft|meters|meter|m|mm|cm|px|pt)?\s*(?:high|tall|height|\bh\b)/i)
    || prompt.match(/(?:height\s*(?:of|=|:)?\s*)(\d+(?:\.\d+)?)\s*(inches|inch|in|feet|foot|ft|meters|meter|m|mm|cm|px|pt)?/i);
  const radiusMatch = prompt.match(/(?:radius|diameter)\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)\s*(inches|inch|in|feet|foot|ft|meters|meter|m|mm|cm|px|pt)?/i)
    || prompt.match(/(\d+(?:\.\d+)?)\s*(inches|inch|in|feet|foot|ft|meters|meter|m|mm|cm|px|pt)?\s*(?:radius|diameter)/i);
  const wantsDims = /\b(dimension|dimensions|measure|callout|width|height)\b/i.test(lower);

  if (
    (widthMatch || heightMatch || radiusMatch) &&
    (/\b(rect|rectangle|square|box|circle|plate|shape|cad)\b/i.test(lower) || wantsDims)
  ) {
    const dpi = 96;
    const isCircle = /\b(circle|bore|hole)\b/i.test(lower) && Boolean(radiusMatch);
    if (isCircle && radiusMatch) {
      const val = Number.parseFloat(radiusMatch[1]) || 2;
      const unit = unitTokenToMeasurement(radiusMatch[2] || ctx?.unit);
      const isDiameter = /\bdiameter\b/i.test(lower);
      const diameterPx = Math.max(24, convertUnitToPx(isDiameter ? val : val * 2, unit, 1, dpi));
      const ops: AIDesignOperation[] = [
        {
          type: 'addShape',
          shapeVariant: 'circle',
          name: `CAD Circle (${val} ${unit})`,
          x: 240,
          y: 180,
          width: diameterPx,
          height: diameterPx,
          fill: '#f8fafc',
          stroke: '#0f172a',
          strokeWidth: 2,
        },
        {
          type: 'addDimension',
          targetIndex: 0,
          dimensionType: isDiameter ? 'diameter' : 'radius',
          unit,
        },
      ];
      return {
        rejected: false,
        objective: `Measured Circle + ${isDiameter ? 'Diameter' : 'Radius'} Dimension`,
        category: 'CAD & Technical Drawing',
        improvedPrompt: improved,
        structuredPrompt: buildStructuredStudioPrompt({
          project: `Measured Circle (${val} ${unit})`,
          designType: 'Precision CAD Geometry with Associative Dimension',
          canvasSize: `${ctx?.canvasWidth || 1600}x${ctx?.canvasHeight || 1000}`,
          style: 'Technical CAD Blueprint',
          colors: 'Drafting Ink #0f172a, Dimension Cobalt #1d4ed8',
          elements: `Circle (${Math.round(diameterPx)}px), Associative ${isDiameter ? 'Diameter' : 'Radius'} Dimension`,
          layers: 'CAD Geometry',
          effects: 'Live associative measurement tracking',
          output: 'DXF / SVG / PNG',
        }),
        explanation: `Created a ${val} ${unit} ${isDiameter ? 'diameter' : 'radius'} circle (${Math.round(diameterPx)}px @ ${dpi} DPI) with an associative CAD dimension.`,
        operations: ops,
        provider: 'builtin',
      };
    }

    const wVal = widthMatch ? Number.parseFloat(widthMatch[1]) : 4;
    const hVal = heightMatch ? Number.parseFloat(heightMatch[1]) : wVal;
    const unit = unitTokenToMeasurement(widthMatch?.[2] || heightMatch?.[2] || ctx?.unit);
    const widthPx = Math.max(24, Math.round(convertUnitToPx(wVal, unit, 1, dpi)));
    const heightPx = Math.max(24, Math.round(convertUnitToPx(hVal, unit, 1, dpi)));
    const ops: AIDesignOperation[] = [
      {
        type: 'addShape',
        shapeVariant: 'rect',
        name: `Rectangle (${wVal} × ${hVal} ${unit})`,
        x: 220,
        y: 180,
        width: widthPx,
        height: heightPx,
        fill: '#eff6ff',
        stroke: '#0f172a',
        strokeWidth: 2,
      },
    ];
    if (wantsDims) {
      ops.push(
        {
          type: 'addDimension',
          targetIndex: 0,
          dimensionType: 'horizontal',
          dimLineOffset: -32,
          unit,
        },
        {
          type: 'addDimension',
          targetIndex: 0,
          dimensionType: 'vertical',
          dimLineOffset: 32,
          unit,
        }
      );
    }
    return {
      rejected: false,
      objective: `Measured Rectangle (${wVal} × ${hVal} ${unit}) & Associative Dimensions`,
      category: 'CAD & Technical Drawing',
      improvedPrompt: improved,
      structuredPrompt: buildStructuredStudioPrompt({
        project: `Measured CAD Rectangle (${wVal} × ${hVal} ${unit})`,
        designType: 'Precision 2D CAD Geometry + Associative Dimensions',
        canvasSize: `${ctx?.canvasWidth || 1600}x${ctx?.canvasHeight || 1000}`,
        style: 'Technical Drafting',
        colors: 'Drafting Ink #0f172a, Dimension Cobalt #1d4ed8',
        elements: `Rectangle (${widthPx}px × ${heightPx}px), Horizontal Width Dim, Vertical Height Dim`,
        layers: 'CAD Geometry',
        effects: 'Associative geometry links',
        output: 'DXF / SVG / PNG',
      }),
      explanation: `Created a ${wVal} × ${hVal} ${unit} rectangle (${widthPx} × ${heightPx} px @ ${dpi} DPI)${wantsDims ? ' with linked horizontal and vertical CAD dimensions' : ''}.`,
      operations: ops,
      provider: 'builtin',
    };
  }

  // 5. Electrical / CAD technical drawing
  if (/\b(circuit|schematic|electrical|resistor|capacitor|cad|mechanical|blueprint|bracket|flange)\b/.test(lower)) {
    const isCad = /\b(cad|mechanical|blueprint|bracket|flange|dimension)\b/.test(lower);
    if (isCad) {
      const ops: AIDesignOperation[] = [
        { type: 'addShape', shapeVariant: 'roundedRect', name: 'Mounting Plate', x: 220, y: 180, width: 420, height: 220, fill: '#f8fafc', stroke: '#0f172a', strokeWidth: 2, cornerRadius: 20 },
        { type: 'addShape', shapeVariant: 'circle', name: 'Center Bore', x: 360, y: 220, width: 140, height: 140, fill: '#e2e8f0', stroke: '#0f172a', strokeWidth: 2 },
        { type: 'addShape', shapeVariant: 'circle', name: 'Bolt Hole L', x: 255, y: 270, width: 40, height: 40, fill: '#ffffff', stroke: '#0f172a', strokeWidth: 1.5 },
        { type: 'addShape', shapeVariant: 'circle', name: 'Bolt Hole R', x: 565, y: 270, width: 40, height: 40, fill: '#ffffff', stroke: '#0f172a', strokeWidth: 1.5 },
        { type: 'addText', name: 'CAD Title Block', x: 220, y: 420, width: 420, height: 40, textContent: 'SCALE 1:1 — UNITS: IN — MOUNTING PLATE', fontSize: 13, textColor: '#0f172a' },
      ];
      return {
        rejected: false,
        objective: 'CAD Technical Plate Blueprint',
        category: 'CAD & Technical Drawing',
        improvedPrompt: improved,
        structuredPrompt: buildStructuredStudioPrompt({
          project: 'CAD Technical Mounting Plate',
          designType: 'Precision 2D CAD Drawing',
          canvasSize: '1200x800',
          style: 'Engineering drafting blueprint',
          colors: 'Drafting Ink #0f172a, Aluminum Fill #f8fafc',
          elements: 'Outer flange plate, center bore circle, symmetric bolt holes, title block',
          layers: 'CAD Geometry',
          effects: 'Precision alignment',
          output: 'DXF / SVG / PDF',
        }),
        explanation: 'Generated a symmetric CAD mounting plate with central bore, dual bolt holes, and title block ready for DXF export.',
        operations: ops,
        provider: 'builtin',
      };
    }

    const ops: AIDesignOperation[] = [
      { type: 'addSymbol', symbolId: 'elec_dc_supply', name: 'V1 (5V)', x: 140, y: 240 },
      { type: 'addSymbol', symbolId: 'elec_resistor', name: 'R1 (1kΩ)', x: 310, y: 200 },
      { type: 'addSymbol', symbolId: 'semi_led', name: 'D1 (LED)', x: 490, y: 240 },
      { type: 'addSymbol', symbolId: 'elec_ground', name: 'GND', x: 140, y: 360 },
      { type: 'addConnector', fromIndex: 0, toIndex: 1, stroke: '#0f172a' },
      { type: 'addConnector', fromIndex: 1, toIndex: 2, stroke: '#0f172a' },
      { type: 'addConnector', fromIndex: 0, toIndex: 3, stroke: '#0f172a' },
    ];
    return {
      rejected: false,
      objective: 'DC LED Driver Schematic',
      category: 'Electrical & Circuit Diagram',
      improvedPrompt: improved,
      structuredPrompt: buildStructuredStudioPrompt({
        project: '5V LED Circuit Schematic',
        designType: 'Electrical Schematic Diagram',
        canvasSize: '1000x680',
        style: 'IEEE schematic symbology',
        colors: 'Schematic Ink #0f172a',
        elements: '5V DC Supply, 1kΩ Resistor, LED Load, Ground, Wire connections',
        layers: 'Schematic',
        effects: 'Orthogonal schematic wires',
        output: 'SVG / PDF / PNG',
      }),
      explanation: 'Built a wired 5V DC source -> resistor -> LED schematic with ground reference.',
      operations: ops,
      provider: 'builtin',
    };
  }

  // 6. Tool tutorial / guidance
  if (/\b(how to|explain|tutorial|guide me|what tool|how do i)\b/.test(lower)) {
    return {
      rejected: false,
      objective: 'Universal Drawing Studio V5 Workflow Guide',
      category: 'Studio Guidance',
      improvedPrompt: improved,
      structuredPrompt: buildStructuredStudioPrompt({
        project: 'UDS Workflow Guidance',
        designType: 'Interactive Tool Tutorial',
        canvasSize: 'Active Workspace',
        style: 'Step-by-step instructions',
        colors: 'N/A',
        elements: 'Relevant studio modules and shortcuts',
        layers: 'No mutation required',
        effects: 'Actionable studio walkthrough',
        output: 'Assistant Guidance',
      }),
      explanation:
        'In Universal Drawing Studio V5: (1) Switch between Drawing, Graphic Design, Image Editing, Vector Design, Diagrams, and CAD using the top Module Bar without losing your objects. (2) Select 2+ shapes to run Boolean Union/Subtract/Intersect/Exclude or Compound Paths. (3) Toggle Grid and Rulers anytime from the View menu and switch units cleanly in inches, feet, px, pt, mm, or cm. (4) Select any image and open Effects for non-destructive filters, masking, Crop, or Background Removal.',
      operations: [{ type: 'explainTool', name: 'Studio Workflow Guide' }],
      provider: 'builtin',
    };
  }

  // 7. Graphic Design Logo / Poster / Hero Card
  const isLogo = /\b(logo|icon|badge|emblem|brand|monogram|avatar)\b/.test(lower);
  if (isLogo) {
    const ops: AIDesignOperation[] = [
      {
        type: 'addShape',
        shapeVariant: 'hexagon',
        name: 'Logo Outer Shield',
        x: 340,
        y: 170,
        width: 220,
        height: 220,
        fill: '#2563eb',
        stroke: '#1e3a8a',
        strokeWidth: 4,
        gradient: { startColor: '#1d4ed8', endColor: '#0284c7', angle: 135 },
      },
      {
        type: 'addShape',
        shapeVariant: 'star',
        name: 'Logo Core Mark',
        x: 395,
        y: 225,
        width: 110,
        height: 110,
        fill: '#ffffff',
        stroke: '#dbeafe',
        strokeWidth: 2,
      },
      {
        type: 'addText',
        name: 'Brand Wordmark',
        x: 270,
        y: 410,
        width: 360,
        height: 56,
        textContent: 'BRAND STUDIO',
        fontSize: 28,
        textColor: '#0f172a',
      },
    ];
    return {
      rejected: false,
      objective: 'Vector Geometric Logo & Wordmark',
      category: 'Logo & Brand Design',
      improvedPrompt: improved,
      structuredPrompt: buildStructuredStudioPrompt({
        project: 'Vector Geometric Brand Logo',
        designType: 'Logo & Emblem Design',
        canvasSize: '900x640',
        style: 'Minimal geometric tech emblem',
        colors: 'Cobalt #1d4ed8, Cyan #0284c7, Pure White #ffffff, Slate #0f172a',
        elements: 'Hexagonal gradient emblem, precision center star mark, bold geometric wordmark',
        layers: 'Logo Emblem, Typography',
        effects: '135° vector gradient fill + balanced center alignment',
        output: 'Transparent PNG / SVG',
      }),
      explanation: 'Constructed a layered geometric logo emblem with cobalt gradient shield, crisp center mark, and wordmark.',
      operations: ops,
      provider: 'builtin',
    };
  }

  // Generic graphic design poster / card
  const ops: AIDesignOperation[] = [
    {
      type: 'addShape',
      shapeVariant: 'roundedRect',
      name: 'Poster Frame',
      x: 160,
      y: 100,
      width: 680,
      height: 420,
      fill: '#eff6ff',
      stroke: '#bfdbfe',
      strokeWidth: 2,
      cornerRadius: 24,
      gradient: { startColor: '#0f172a', endColor: '#1d4ed8', angle: 135 },
    },
    {
      type: 'addText',
      name: 'Poster Headline',
      x: 210,
      y: 155,
      width: 500,
      height: 84,
      textContent: 'DESIGN WITH PRECISION',
      fontSize: 34,
      textColor: '#ffffff',
    },
    {
      type: 'addShape',
      shapeVariant: 'pill',
      name: 'CTA Pill',
      x: 210,
      y: 380,
      width: 210,
      height: 52,
      fill: '#ffffff',
      stroke: '#ffffff',
      textContent: 'Explore Studio',
      fontSize: 15,
      textColor: '#1d4ed8',
    },
    {
      type: 'addShape',
      shapeVariant: 'burst',
      name: 'Accent Badge',
      x: 680,
      y: 140,
      width: 110,
      height: 110,
      fill: '#fbbf24',
      stroke: '#f59e0b',
      textContent: 'PRO',
      fontSize: 16,
      textColor: '#0f172a',
    },
  ];
  return {
    rejected: false,
    objective: 'Modern Vector Poster Composition',
    category: 'Graphic Design Poster',
    improvedPrompt: improved,
    structuredPrompt: buildStructuredStudioPrompt({
      project: 'Graphic Design Hero Poster',
      designType: 'Vector Poster / Social Card',
      canvasSize: '1000x620',
      style: 'High-contrast modern studio card',
      colors: 'Deep Navy #0f172a, Cobalt #1d4ed8, Amber #fbbf24, White #ffffff',
      elements: 'Gradient container card, bold display typography, accent burst badge, CTA pill button',
      layers: 'Background, Typography, Accents',
      effects: '135° linear gradient fill, rounded 24px corners',
      output: 'PNG / SVG / PDF',
    }),
    explanation: 'Designed a structured graphic poster card with gradient backdrop, bold headline, accent badge, and CTA pill.',
    operations: ops,
    provider: 'builtin',
  };
}

export async function fetchAIStatus(): Promise<AIStatusResponse> {
  const res = await fetch('/api/ai/status');
  if (!res.ok) {
    throw new Error(`Failed to fetch AI status (HTTP ${res.status}).`);
  }
  return (await res.json()) as AIStatusResponse;
}

export async function testAIConnection(
  settings: AIProviderSettings
): Promise<{ ok: boolean; latencyMs?: number; error?: string; models?: string[] }> {
  if (settings.provider === 'builtin') {
    return { ok: true, latencyMs: 1, models: ['uds-studio-planner-v5'] };
  }
  const res = await fetch('/api/ai/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  return (await res.json()) as {
    ok: boolean;
    latencyMs?: number;
    error?: string;
    models?: string[];
  };
}

export async function requestAIDesignPlan(
  prompt: string,
  mode: 'generate' | 'improve' | 'rewrite',
  settings: AIProviderSettings,
  canvasContext: AICanvasContextSummary
): Promise<AIDesignPlan> {
  const domainCheck = validateDesignPromptDomain(prompt);
  if (!domainCheck.valid) {
    return {
      rejected: true,
      refusalReason: domainCheck.refusalReason ?? DOMAIN_REFUSAL_MESSAGE,
      objective: 'Domain Check Failed',
      category: 'Restricted',
      improvedPrompt: '',
      structuredPrompt: '',
      explanation: domainCheck.refusalReason ?? DOMAIN_REFUSAL_MESSAGE,
      operations: [],
      provider: settings.provider,
    };
  }

  if (settings.provider === 'builtin') {
    return buildDeterministicDesignPlan(prompt, mode, canvasContext);
  }

  const res = await fetch('/api/ai/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      mode,
      provider: settings.provider,
      model: settings.model,
      localEndpoint: settings.localEndpoint,
      timeoutMs: settings.timeoutMs,
      canvasContext,
    }),
  });

  const payload = await res.json();
  if (!res.ok) {
    throw new Error(
      typeof payload?.error === 'string'
        ? payload.error
        : `AI request failed with HTTP ${res.status}.`
    );
  }

  return {
    rejected: Boolean(payload.rejected),
    refusalReason: payload.refusalReason,
    objective: payload.objective || 'AI Design Plan',
    category: payload.category || 'Design',
    improvedPrompt: payload.improvedPrompt || improveStudioPrompt(prompt),
    structuredPrompt: payload.structuredPrompt || '',
    explanation: payload.explanation || 'Design plan ready.',
    canvasWidth: payload.canvasWidth,
    canvasHeight: payload.canvasHeight,
    backgroundColor: payload.backgroundColor,
    layerNames: Array.isArray(payload.layerNames) ? payload.layerNames : [],
    effectsSummary: Array.isArray(payload.effectsSummary) ? payload.effectsSummary : [],
    operations: Array.isArray(payload.operations) ? payload.operations : [],
    provider: settings.provider,
    model: payload.model || settings.model,
    usage: payload.usage ?? null,
  };
}

export function executeAIDesignPlan(
  project: UDSProject,
  plan: AIDesignPlan,
  activeLayerId: string,
  selectedIds: string[]
): {
  nextProject: UDSProject;
  addedIds: string[];
  switchModule?: StudioModuleId;
} {
  if (plan.rejected || plan.operations.length === 0) {
    return { nextProject: project, addedIds: [] };
  }

  let nextObjects = [...project.objects];
  let nextLayers = [...project.layers];
  const nextSettings = { ...project.canvasSettings };
  let switchModule: StudioModuleId | undefined;

  const createdNodes: CanvasObject[] = [];
  const addedIds: string[] = [];

  let targetLayerId = activeLayerId || nextLayers[0]?.id || 'layer_1';
  if (
    plan.layerNames &&
    plan.layerNames.length > 0 &&
    plan.operations.some((op) => op.type === 'addShape' || op.type === 'addSymbol')
  ) {
    const layerName = plan.layerNames[0];
    const existing = nextLayers.find((l) => l.name.toLowerCase() === layerName.toLowerCase());
    if (existing) {
      targetLayerId = existing.id;
    } else {
      const createdLayer = {
        id: generateId('layer'),
        name: layerName,
        visible: true,
        locked: false,
        opacity: 1,
      };
      nextLayers = [...nextLayers, createdLayer];
      targetLayerId = createdLayer.id;
    }
  }

  if (plan.backgroundColor) {
    nextSettings.backgroundColor = plan.backgroundColor;
  }

  for (const op of plan.operations) {
    if (op.type === 'addShape') {
      const variant = op.shapeVariant ?? 'roundedRect';
      const obj: CanvasObject = {
        id: generateId('ai_shp'),
        name: op.name || variant,
        kind: 'shape',
        shapeVariant: variant,
        layerId: targetLayerId,
        x: typeof op.x === 'number' ? op.x : 180,
        y: typeof op.y === 'number' ? op.y : 140,
        width: Math.max(24, op.width ?? 160),
        height: Math.max(24, op.height ?? 110),
        rotation: op.rotation ?? 0,
        opacity: op.opacity ?? 1,
        visible: true,
        locked: false,
        fill: op.fill ?? '#dbeafe',
        stroke: op.stroke ?? '#2563eb',
        strokeWidth: op.strokeWidth ?? 2,
        strokeStyle: 'solid',
        cornerRadius: op.cornerRadius ?? (variant === 'roundedRect' ? 16 : undefined),
        gradient: op.gradient ? { enabled: true, ...op.gradient } : undefined,
        text: op.textContent
          ? {
              content: op.textContent,
              fontFamily: 'Plus Jakarta Sans',
              fontSize: op.fontSize ?? 15,
              bold: true,
              italic: false,
              underline: false,
              align: 'center',
              color: op.textColor ?? '#0f172a',
              backgroundColor: 'transparent',
              bulleted: false,
              boxBorder: false,
            }
          : undefined,
      };
      nextObjects.push(obj);
      createdNodes.push(obj);
      addedIds.push(obj.id);
    } else if (op.type === 'addText') {
      const obj: CanvasObject = {
        id: generateId('ai_txt'),
        name: op.name || 'AI Text',
        kind: 'text',
        layerId: targetLayerId,
        x: typeof op.x === 'number' ? op.x : 200,
        y: typeof op.y === 'number' ? op.y : 160,
        width: Math.max(80, op.width ?? 360),
        height: Math.max(32, op.height ?? 56),
        rotation: op.rotation ?? 0,
        opacity: op.opacity ?? 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        text: {
          content: op.textContent || 'Universal Studio',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: op.fontSize ?? 28,
          fontWeight: 700,
          bold: true,
          italic: false,
          underline: false,
          align: 'left',
          color: op.textColor ?? '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      nextObjects.push(obj);
      createdNodes.push(obj);
      addedIds.push(obj.id);
    } else if (op.type === 'addSymbol') {
      const symDef = SYMBOL_CATALOG.find((s) => s.id === op.symbolId) || SYMBOL_CATALOG[0];
      const obj: CanvasObject = {
        id: generateId('ai_sym'),
        name: op.name || symDef.name,
        kind: 'symbol',
        symbolId: symDef.id,
        symbolCategory: symDef.category,
        layerId: targetLayerId,
        x: typeof op.x === 'number' ? op.x : 220,
        y: typeof op.y === 'number' ? op.y : 220,
        width: op.width ?? symDef.defaultWidth,
        height: op.height ?? symDef.defaultHeight,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: op.fill ?? symDef.defaultFill,
        stroke: op.stroke ?? symDef.defaultStroke,
        strokeWidth: symDef.defaultStrokeWidth ?? 1.8,
        strokeStyle: 'solid',
        electrical: symDef.electrical ? { ...symDef.electrical } : undefined,
        diagram: symDef.diagram ? { ...symDef.diagram } : undefined,
        ports: symDef.ports.map((p) => ({ ...p })),
        text: symDef.defaultText
          ? {
              content: op.name || symDef.defaultText,
              fontFamily: 'Plus Jakarta Sans',
              fontSize: 12,
              bold: true,
              italic: false,
              underline: false,
              align: 'center',
              color: '#0f172a',
              backgroundColor: 'transparent',
              bulleted: false,
              boxBorder: false,
            }
          : undefined,
      };
      nextObjects.push(obj);
      createdNodes.push(obj);
      addedIds.push(obj.id);
    } else if (op.type === 'addConnector') {
      const fromObj = typeof op.fromIndex === 'number' ? createdNodes[op.fromIndex] : undefined;
      const toObj = typeof op.toIndex === 'number' ? createdNodes[op.toIndex] : undefined;
      if (fromObj && toObj) {
        const connObj: CanvasObject = {
          id: generateId('ai_conn'),
          name: op.connectorLabel || 'Connector',
          kind: 'connector',
          layerId: targetLayerId,
          x: fromObj.x,
          y: fromObj.y,
          width: 40,
          height: 40,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          fill: 'none',
          stroke: op.stroke ?? '#1d4ed8',
          strokeWidth: 2,
          strokeStyle: 'solid',
          startObjectId: fromObj.id,
          startPortId: 'e',
          endObjectId: toObj.id,
          endPortId: 'w',
          routing: 'orthogonal',
          startHead: 'none',
          endHead: 'triangle',
          connectorLabel: op.connectorLabel,
        };
        nextObjects.push(connObj);
        addedIds.push(connObj.id);
      }
    } else if (op.type === 'addDimension') {
      const targetObj =
        typeof op.targetIndex === 'number'
          ? createdNodes[op.targetIndex]
          : nextObjects.find((o) => selectedIds.includes(o.id)) ?? createdNodes[createdNodes.length - 1];
      if (targetObj) {
        if (op.unit) {
          nextSettings.unit = op.unit;
        }
        const dimObj = createAssociativeDimensionForObject(
          targetObj,
          op.dimensionType ?? 'horizontal',
          targetLayerId,
          { ...nextSettings, unit: op.unit ?? nextSettings.unit },
          op.dimLineOffset
        );
        nextObjects.push(dimObj);
        addedIds.push(dimObj.id);
        switchModule = 'cad';
      }
    } else if (op.type === 'updateSelected' && selectedIds.length > 0) {
      const selSet = new Set(selectedIds);
      nextObjects = nextObjects.map((o) => {
        if (!selSet.has(o.id)) return o;
        const patch: Partial<CanvasObject> = {};
        if (op.fill !== undefined) patch.fill = op.fill;
        if (op.stroke !== undefined) patch.stroke = op.stroke;
        if (op.opacity !== undefined) patch.opacity = op.opacity;
        if (op.gradient) patch.gradient = { enabled: true, ...op.gradient };
        if (op.imageAdjustmentsPatch) {
          const baseAdj = createDefaultImageAdjustments(o.imageAdjustments);
          patch.imageAdjustments = {
            ...baseAdj,
            ...op.imageAdjustmentsPatch,
            brightness:
              typeof op.imageAdjustmentsPatch.brightness === 'number'
                ? Math.max(-100, Math.min(100, baseAdj.brightness + op.imageAdjustmentsPatch.brightness))
                : baseAdj.brightness,
          };
          if (o.kind === 'image') {
            switchModule = 'image_edit';
          }
        } else if (o.kind === 'image' && !o.imageAdjustments) {
          patch.imageAdjustments = createDefaultImageAdjustments();
        }
        return { ...o, ...patch };
      });
    } else if (op.type === 'alignSelected' && selectedIds.length >= 2) {
      nextObjects = alignObjects(nextObjects, selectedIds, op.alignMode ?? 'center');
    } else if (op.type === 'arrangeLayers' && selectedIds.length > 0) {
      nextObjects = reorderObjectZ(nextObjects, selectedIds, op.layerAction ?? 'front');
    } else if (op.type === 'setBackground' && op.fill) {
      nextSettings.backgroundColor = op.fill;
    }
  }

  nextObjects = recomputeAssociativeDimensions(nextObjects, nextSettings);

  return {
    nextProject: {
      ...project,
      layers: nextLayers,
      objects: nextObjects,
      canvasSettings: nextSettings,
    },
    addedIds,
    switchModule,
  };
}
