import type { CanvasObject, CanvasSettings, Layer, ShapeVariant, UDSProject } from '../types/studio';
import { createDefaultCadDimStyle, DEFAULT_CAD_SNAP_MODES } from './cadEngine';
import { generateId } from './geometry';
import { instantiateSymbol, SYMBOL_CATALOG } from './libraryCatalog';

export interface ProjectTemplate {
  id: string;
  name: string;
  category: string;
  description: string;
  create: () => UDSProject;
}

export function createDefaultSettings(): CanvasSettings {
  return {
    width: 1600,
    height: 1000,
    dpi: 96,
    infiniteMode: true,
    backgroundPreset: 'white',
    backgroundColor: '#ffffff',
    unit: 'in',
    gridEnabled: false,
    gridStyle: 'line',
    gridColor: '#94a3b8',
    gridOpacity: 0.28,
    gridSize: 24,
    gridMajorInterval: 4,
    gridMinorInterval: 1,
    gridLineThickness: 1,
    gridMajorLineThickness: 1.5,
    snapToGrid: true,
    smartSnap: true,
    snapToObjects: true,
    rulersEnabled: false,
    rulerOriginX: 0,
    rulerOriginY: 0,
    guidesEnabled: false,
    showSmartGuides: true,
    showSelectionBoundaries: true,
    showObjectOutlines: false,
    showLayerBoundaries: false,
    showCanvasBackground: true,
    guides: [],
    canvasRotation: 0,
    cadScaleRatio: 1,
    cadDecimalPrecision: 2,
    cadAnglePrecision: 1,
    cadSnapTolerance: 14,
    cadDimStyle: createDefaultCadDimStyle(),
    cadSnapModes: { ...DEFAULT_CAD_SNAP_MODES },
    orthoMode: false,
    polarTracking: true,
    polarAngleStep: 45,
    dynamicInput: true,
    showPrintPreview: false,
    colorProfile: 'sRGB',
  };
}

export function createDefaultLayer(name = 'Layer 1'): Layer {
  return {
    id: generateId('layer'),
    name,
    visible: true,
    locked: false,
    opacity: 1,
  };
}

function sym(
  symbolId: string,
  cx: number,
  cy: number,
  layerId: string,
  patch?: Partial<CanvasObject>
): CanvasObject {
  const def = SYMBOL_CATALOG.find((s) => s.id === symbolId)!;
  const obj = instantiateSymbol(def, cx, cy, layerId);
  return { ...obj, ...patch };
}

function conn(
  layerId: string,
  from: CanvasObject,
  fromPort: string,
  to: CanvasObject,
  toPort: string,
  opts: Partial<CanvasObject> = {}
): CanvasObject {
  return {
    id: generateId('conn'),
    name: opts.isWire ? 'Wire' : 'Connector',
    kind: 'connector',
    layerId,
    x: 0,
    y: 0,
    width: 40,
    height: 40,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    fill: 'none',
    stroke: opts.isWire ? '#0f172a' : '#334155',
    strokeWidth: opts.isWire ? 2.2 : 1.8,
    strokeStyle: 'solid',
    startObjectId: from.id,
    startPortId: fromPort,
    endObjectId: to.id,
    endPortId: toPort,
    routing: 'orthogonal',
    startHead: 'none',
    endHead: opts.isWire ? 'none' : 'triangle',
    ...opts,
  };
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: 'tpl_er_diagram',
    name: 'E-Commerce ER Schema',
    category: 'Computer Science',
    description: 'Crow’s Foot relational database schema with entities, keys, and cardinalities.',
    create: () => {
      const layer = createDefaultLayer('Schema Entities');
      const users = sym('er_table_crowsfoot', 250, 240, layer.id, {
        text: {
          content: 'Users',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 13,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
        diagram: {
          attributes: ['PK user_id : uuid', 'email : varchar(255)', 'full_name : text', 'created_at : timestamptz'],
        },
      });
      const orders = sym('er_table_crowsfoot', 560, 240, layer.id, {
        text: {
          content: 'Orders',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 13,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
        diagram: {
          attributes: ['PK order_id : uuid', 'FK user_id : uuid', 'total_cents : int4', 'status : text'],
        },
      });
      const items = sym('er_table_crowsfoot', 560, 460, layer.id, {
        text: {
          content: 'OrderItems',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 13,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
        diagram: {
          attributes: ['PK item_id : uuid', 'FK order_id : uuid', 'FK product_id : uuid', 'qty : int4'],
        },
      });
      const products = sym('er_table_crowsfoot', 250, 460, layer.id, {
        text: {
          content: 'Products',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 13,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
        diagram: {
          attributes: ['PK product_id : uuid', 'sku : varchar(64)', 'price_cents : int4', 'stock : int4'],
        },
      });
      const c1 = conn(layer.id, users, 'e', orders, 'w', {
        startHead: 'crow_one',
        endHead: 'crow_zero_many',
        connectorLabel: '1 : N places',
        stroke: '#1d4ed8',
      });
      const c2 = conn(layer.id, orders, 's', items, 'n', {
        startHead: 'crow_one',
        endHead: 'crow_one_many',
        connectorLabel: '1 : 1..N',
        stroke: '#1d4ed8',
      });
      const c3 = conn(layer.id, products, 'e', items, 'w', {
        startHead: 'crow_one',
        endHead: 'crow_zero_many',
        connectorLabel: 'referenced by',
        stroke: '#047857',
      });
      return {
        version: '1.0.0',
        id: generateId('proj'),
        name: 'E-Commerce ER Schema',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [users, orders, items, products, c1, c2, c3],
        canvasSettings: createDefaultSettings(),
      };
    },
  },
  {
    id: 'tpl_electrical_circuit',
    name: 'Inverting Op-Amp & RC Circuit',
    category: 'Electrical Engineering',
    description: 'Clean schematic with DC source, resistor network, Op-Amp, LED load, and ground.',
    create: () => {
      const layer = createDefaultLayer('Schematic');
      const vcc = sym('elec_dc_supply', 100, 260, layer.id, {
        electrical: { refDes: 'V1', value: '5V DC', voltage: '5V' },
      });
      const rIn = sym('elec_resistor', 240, 220, layer.id, {
        electrical: { refDes: 'R1', value: '10kΩ' },
      });
      const rFb = sym('elec_resistor', 380, 120, layer.id, {
        electrical: { refDes: 'R2', value: '100kΩ' },
      });
      const opamp = sym('ic_opamp', 380, 260, layer.id, {
        electrical: { refDes: 'U1', value: 'LM358' },
      });
      const cOut = sym('elec_capacitor', 530, 260, layer.id, {
        electrical: { refDes: 'C1', value: '100nF' },
      });
      const led = sym('semi_led', 660, 260, layer.id, {
        electrical: { refDes: 'D1', value: 'Status LED', voltage: '2.0V', current: '15mA' },
      });
      const gnd1 = sym('elec_ground', 100, 380, layer.id);
      const gnd2 = sym('elec_ground', 290, 360, layer.id);
      const gnd3 = sym('elec_ground', 720, 370, layer.id);

      const w1 = conn(layer.id, vcc, 'p1', rIn, 'p1', { isWire: true });
      const w2 = conn(layer.id, rIn, 'p2', opamp, 'in_minus', { isWire: true });
      const w3 = conn(layer.id, rIn, 'p2', rFb, 'p1', { isWire: true });
      const w4 = conn(layer.id, rFb, 'p2', opamp, 'out', { isWire: true });
      const w5 = conn(layer.id, opamp, 'out', cOut, 'p1', { isWire: true });
      const w6 = conn(layer.id, cOut, 'p2', led, 'p1', { isWire: true });
      const w7 = conn(layer.id, vcc, 'p2', gnd1, 'top', { isWire: true });
      const w8 = conn(layer.id, opamp, 'in_plus', gnd2, 'top', { isWire: true });
      const w9 = conn(layer.id, led, 'p2', gnd3, 'top', { isWire: true });

      return {
        version: '1.0.0',
        id: generateId('proj'),
        name: 'Inverting Op-Amp & RC Circuit',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [vcc, rIn, rFb, opamp, cOut, led, gnd1, gnd2, gnd3, w1, w2, w3, w4, w5, w6, w7, w8, w9],
        canvasSettings: createDefaultSettings(),
      };
    },
  },
  {
    id: 'tpl_network_topology',
    name: 'Enterprise LAN/WAN Topology',
    category: 'Computer Networks',
    description: 'Segmented network diagram with WAN cloud, firewall, core router, L2 switch, and servers.',
    create: () => {
      const layer = createDefaultLayer('Network Topology');
      const wan = sym('net_cloud', 180, 260, layer.id);
      const fw = sym('net_firewall', 350, 260, layer.id);
      const router = sym('net_router', 510, 260, layer.id);
      const sw = sym('net_switch', 680, 260, layer.id);
      const srv = sym('net_server', 860, 170, layer.id);
      const db = sym('net_database', 860, 340, layer.id);
      const pc = sym('net_computer', 680, 420, layer.id);

      const links = [
        conn(layer.id, wan, 'e', fw, 'w', { endHead: 'none', connectorLabel: 'Fiber 10G', stroke: '#0284c7' }),
        conn(layer.id, fw, 'e', router, 'w', { endHead: 'none', stroke: '#dc2626' }),
        conn(layer.id, router, 'e', sw, 'w', { endHead: 'none', stroke: '#1d4ed8' }),
        conn(layer.id, sw, 'e', srv, 'w', { endHead: 'none', stroke: '#334155' }),
        conn(layer.id, sw, 'e', db, 'w', { endHead: 'none', stroke: '#047857' }),
        conn(layer.id, sw, 's', pc, 'n', { endHead: 'none', stroke: '#475569' }),
      ];

      return {
        version: '1.0.0',
        id: generateId('proj'),
        name: 'Enterprise LAN/WAN Topology',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [wan, fw, router, sw, srv, db, pc, ...links],
        canvasSettings: createDefaultSettings(),
      };
    },
  },
  {
    id: 'tpl_star_ring_mesh',
    name: 'Star, Ring & Mesh Topologies',
    category: 'Computer Networks',
    description: 'Comparison layout featuring Star, Ring, and Mesh network topologies side by side.',
    create: () => {
      const layer = createDefaultLayer('Topologies');
      // Star Topology
      const hub = sym('net_switch', 180, 220, layer.id, { text: { content: 'Star Switch', fontFamily: 'Plus Jakarta Sans', fontSize: 12, bold: true, italic: false, underline: false, align: 'center', color: '#0f172a', backgroundColor: 'transparent', bulleted: false, boxBorder: false } });
      const s1 = sym('net_computer', 80, 110, layer.id, { text: { content: 'Node A', fontFamily: 'Plus Jakarta Sans', fontSize: 11, bold: true, italic: false, underline: false, align: 'center', color: '#0f172a', backgroundColor: 'transparent', bulleted: false, boxBorder: false } });
      const s2 = sym('net_computer', 280, 110, layer.id, { text: { content: 'Node B', fontFamily: 'Plus Jakarta Sans', fontSize: 11, bold: true, italic: false, underline: false, align: 'center', color: '#0f172a', backgroundColor: 'transparent', bulleted: false, boxBorder: false } });
      const s3 = sym('net_computer', 180, 340, layer.id, { text: { content: 'Node C', fontFamily: 'Plus Jakarta Sans', fontSize: 11, bold: true, italic: false, underline: false, align: 'center', color: '#0f172a', backgroundColor: 'transparent', bulleted: false, boxBorder: false } });
      // Mesh Topology
      const m1 = sym('net_router', 480, 140, layer.id, { text: { content: 'Mesh R1', fontFamily: 'Plus Jakarta Sans', fontSize: 11, bold: true, italic: false, underline: false, align: 'center', color: '#0f172a', backgroundColor: 'transparent', bulleted: false, boxBorder: false } });
      const m2 = sym('net_router', 660, 140, layer.id, { text: { content: 'Mesh R2', fontFamily: 'Plus Jakarta Sans', fontSize: 11, bold: true, italic: false, underline: false, align: 'center', color: '#0f172a', backgroundColor: 'transparent', bulleted: false, boxBorder: false } });
      const m3 = sym('net_router', 480, 310, layer.id, { text: { content: 'Mesh R3', fontFamily: 'Plus Jakarta Sans', fontSize: 11, bold: true, italic: false, underline: false, align: 'center', color: '#0f172a', backgroundColor: 'transparent', bulleted: false, boxBorder: false } });
      const m4 = sym('net_router', 660, 310, layer.id, { text: { content: 'Mesh R4', fontFamily: 'Plus Jakarta Sans', fontSize: 11, bold: true, italic: false, underline: false, align: 'center', color: '#0f172a', backgroundColor: 'transparent', bulleted: false, boxBorder: false } });

      const links = [
        conn(layer.id, hub, 'n', s1, 's', { routing: 'straight', endHead: 'none' }),
        conn(layer.id, hub, 'n', s2, 's', { routing: 'straight', endHead: 'none' }),
        conn(layer.id, hub, 's', s3, 'n', { routing: 'straight', endHead: 'none' }),
        conn(layer.id, m1, 'e', m2, 'w', { routing: 'straight', endHead: 'none', stroke: '#0284c7' }),
        conn(layer.id, m1, 's', m3, 'n', { routing: 'straight', endHead: 'none', stroke: '#0284c7' }),
        conn(layer.id, m2, 's', m4, 'n', { routing: 'straight', endHead: 'none', stroke: '#0284c7' }),
        conn(layer.id, m3, 'e', m4, 'w', { routing: 'straight', endHead: 'none', stroke: '#0284c7' }),
        conn(layer.id, m1, 'e', m4, 'w', { routing: 'straight', endHead: 'none', stroke: '#0284c7' }),
        conn(layer.id, m2, 'w', m3, 'e', { routing: 'straight', endHead: 'none', stroke: '#0284c7' }),
      ];

      return {
        version: '1.0.0',
        id: generateId('proj'),
        name: 'Star, Ring & Mesh Topologies',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [hub, s1, s2, s3, m1, m2, m3, m4, ...links],
        canvasSettings: createDefaultSettings(),
      };
    },
  },
  {
    id: 'tpl_canva_launch',
    name: 'Social Launch Card (Canva Style)',
    category: 'Design & Social',
    description: '16:9 hero banner with gradient backdrop, starburst badge, callout, and pill CTA button.',
    create: () => {
      const layer = createDefaultLayer('Design Card');
      const card: CanvasObject = {
        id: generateId('shp'),
        name: 'Hero Backdrop',
        kind: 'shape',
        shapeVariant: 'roundedRect',
        layerId: layer.id,
        x: 80,
        y: 60,
        width: 720,
        height: 420,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#eff6ff',
        stroke: '#cbd5e1',
        strokeWidth: 1,
        strokeStyle: 'solid',
        cornerRadius: 24,
        gradient: {
          enabled: true,
          startColor: '#1e1b4b',
          endColor: '#2563eb',
          angle: 135,
        },
        shadow: {
          enabled: true,
          color: 'rgba(15, 23, 42, 0.25)',
          blur: 16,
          offsetX: 0,
          offsetY: 8,
        },
      };
      const badge: CanvasObject = {
        id: generateId('shp'),
        name: 'Launch Burst',
        kind: 'shape',
        shapeVariant: 'burst',
        layerId: layer.id,
        x: 650,
        y: 85,
        width: 110,
        height: 110,
        rotation: -12,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#fbbf24',
        stroke: '#f59e0b',
        strokeWidth: 2,
        strokeStyle: 'solid',
        text: {
          content: 'NEW\nv2.0',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 15,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      const headline: CanvasObject = {
        id: generateId('txt'),
        name: 'Headline',
        kind: 'text',
        layerId: layer.id,
        x: 130,
        y: 120,
        width: 470,
        height: 110,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        text: {
          content: 'Design Anything.\nShip Faster Together.',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 34,
          bold: true,
          italic: false,
          underline: false,
          align: 'left',
          color: '#ffffff',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      const sub: CanvasObject = {
        id: generateId('txt'),
        name: 'Subtitle',
        kind: 'text',
        layerId: layer.id,
        x: 130,
        y: 235,
        width: 440,
        height: 60,
        rotation: 0,
        opacity: 0.92,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        text: {
          content: 'Vector shapes, custom badges, diagrams & Google Drive link backup.',
          fontFamily: 'DM Sans',
          fontSize: 16,
          bold: false,
          italic: false,
          underline: false,
          align: 'left',
          color: '#dbeafe',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      const cta: CanvasObject = {
        id: generateId('shp'),
        name: 'CTA Pill',
        kind: 'shape',
        shapeVariant: 'pill',
        layerId: layer.id,
        x: 130,
        y: 330,
        width: 210,
        height: 54,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#ffffff',
        stroke: '#ffffff',
        strokeWidth: 0,
        strokeStyle: 'solid',
        text: {
          content: 'Start Creating →',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 15,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#1d4ed8',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      const callout: CanvasObject = {
        id: generateId('shp'),
        name: 'Speech Callout',
        kind: 'shape',
        shapeVariant: 'speechBubble',
        layerId: layer.id,
        x: 500,
        y: 280,
        width: 230,
        height: 110,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#ffffff',
        stroke: '#93c5fd',
        strokeWidth: 2,
        strokeStyle: 'solid',
        text: {
          content: 'Cloud Synced\nwith Drive Links',
          fontFamily: 'DM Sans',
          fontSize: 14,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };

      return {
        version: '1.0.0',
        id: generateId('proj'),
        name: 'Social Launch Card',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [card, badge, headline, sub, cta, callout],
        canvasSettings: {
          ...createDefaultSettings(),
          infiniteMode: false,
          width: 880,
          height: 540,
        },
      };
    },
  },
  {
    id: 'tpl_v5_cad_bracket',
    name: 'CAD Mechanical Flange (mm)',
    category: 'CAD & Engineering',
    description: 'Precision millimeter technical plate with bore circles, dimension callouts, and angle datum.',
    create: () => {
      const layer = createDefaultLayer('CAD Drawing');
      const plate: CanvasObject = {
        id: generateId('cad'),
        name: 'Base Flange',
        kind: 'shape',
        shapeVariant: 'roundedRect',
        layerId: layer.id,
        x: 220,
        y: 160,
        width: 420,
        height: 240,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#f8fafc',
        stroke: '#0f172a',
        strokeWidth: 2.2,
        strokeStyle: 'solid',
        cornerRadius: 24,
      };
      const centerBore: CanvasObject = {
        id: generateId('cad'),
        name: 'Main Bore Ø42mm',
        kind: 'shape',
        shapeVariant: 'circle',
        layerId: layer.id,
        x: 350,
        y: 200,
        width: 160,
        height: 160,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#e2e8f0',
        stroke: '#0f172a',
        strokeWidth: 2,
        strokeStyle: 'solid',
        cad: { kind: 'circle', unit: 'mm', scaleRatio: 1, annotation: 'Ø 42.3 mm' },
      };
      const dimTop: CanvasObject = {
        id: generateId('cad'),
        name: 'Width Dimension',
        kind: 'path',
        layerId: layer.id,
        x: 220,
        y: 120,
        width: 420,
        height: 12,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: '#1d4ed8',
        strokeWidth: 1.6,
        strokeStyle: 'solid',
        points: [{ x: 0, y: 6 }, { x: 420, y: 6 }],
        closed: false,
        cad: { kind: 'dimension', unit: 'mm', scaleRatio: 1, measuredValue: 111.1, annotation: '111.1 mm' },
      };
      const dimSide: CanvasObject = {
        id: generateId('cad'),
        name: 'Height Dimension',
        kind: 'path',
        layerId: layer.id,
        x: 676,
        y: 160,
        width: 12,
        height: 240,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: '#1d4ed8',
        strokeWidth: 1.6,
        strokeStyle: 'solid',
        points: [{ x: 6, y: 0 }, { x: 6, y: 240 }],
        closed: false,
        cad: { kind: 'dimension', unit: 'mm', scaleRatio: 1, measuredValue: 63.5, annotation: '63.5 mm' },
      };
      const boltLeft: CanvasObject = {
        id: generateId('cad'),
        name: 'Bolt Hole L Ø10mm',
        kind: 'shape',
        shapeVariant: 'circle',
        layerId: layer.id,
        x: 256,
        y: 260,
        width: 40,
        height: 40,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#ffffff',
        stroke: '#0f172a',
        strokeWidth: 1.8,
        strokeStyle: 'solid',
        cad: { kind: 'circle', unit: 'mm', scaleRatio: 1, annotation: 'Ø 10.6 mm' },
      };
      const boltRight: CanvasObject = {
        id: generateId('cad'),
        name: 'Bolt Hole R Ø10mm',
        kind: 'shape',
        shapeVariant: 'circle',
        layerId: layer.id,
        x: 564,
        y: 260,
        width: 40,
        height: 40,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#ffffff',
        stroke: '#0f172a',
        strokeWidth: 1.8,
        strokeStyle: 'solid',
        cad: { kind: 'circle', unit: 'mm', scaleRatio: 1, annotation: 'Ø 10.6 mm' },
      };
      return {
        version: '5.0.0',
        id: generateId('proj'),
        name: 'CAD Mechanical Flange',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [plate, centerBore, boltLeft, boltRight, dimTop, dimSide],
        canvasSettings: {
          ...createDefaultSettings(),
          unit: 'mm',
          gridColor: '#cbd5e1',
          backgroundColor: '#ffffff',
        },
      };
    },
  },
  {
    id: 'tpl_v5_vector_emblem',
    name: 'Vector Geometric Badge & Crest',
    category: 'Vector Design',
    description: 'Editable vector paths, gradients, and crisp anchor geometry ready for boolean & node editing.',
    create: () => {
      const layer = createDefaultLayer('Vector Artwork');
      const objects: CanvasObject[] = [
        {
          id: generateId('vec'),
          name: 'Outer Crest Polygon',
          kind: 'shape',
          shapeVariant: 'hexagon',
          layerId: layer.id,
          x: 240,
          y: 120,
          width: 240,
          height: 240,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          fill: '#2563eb',
          stroke: '#1e3a8a',
          strokeWidth: 4,
          strokeStyle: 'solid',
          gradient: {
            enabled: true,
            startColor: '#1d4ed8',
            endColor: '#0284c7',
            angle: 135,
          },
        },
        {
          id: generateId('vec'),
          name: 'Inner Precision Ring',
          kind: 'shape',
          shapeVariant: 'circle',
          layerId: layer.id,
          x: 290,
          y: 170,
          width: 140,
          height: 140,
          rotation: 0,
          opacity: 0.95,
          visible: true,
          locked: false,
          fill: '#ffffff',
          stroke: '#93c5fd',
          strokeWidth: 3,
          strokeStyle: 'solid',
        },
        {
          id: generateId('vec'),
          name: 'Vector Star Mark',
          kind: 'shape',
          shapeVariant: 'star',
          starPoints: 5,
          layerId: layer.id,
          x: 320,
          y: 200,
          width: 80,
          height: 80,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          fill: '#f59e0b',
          stroke: '#b45309',
          strokeWidth: 2,
          strokeStyle: 'solid',
        },
        {
          id: generateId('vec'),
          name: 'Custom Ribbon Path',
          kind: 'path',
          layerId: layer.id,
          x: 180,
          y: 380,
          width: 360,
          height: 64,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          fill: '#0f172a',
          stroke: '#334155',
          strokeWidth: 2,
          strokeStyle: 'solid',
          points: [
            { x: 0, y: 12 },
            { x: 360, y: 12 },
            { x: 336, y: 38 },
            { x: 360, y: 64 },
            { x: 0, y: 64 },
            { x: 24, y: 38 },
          ],
          closed: true,
          text: {
            content: 'PRECISION VECTOR STUDIO',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 15,
            fontWeight: 700,
            bold: true,
            italic: false,
            underline: false,
            align: 'center',
            color: '#ffffff',
            backgroundColor: 'transparent',
            bulleted: false,
            boxBorder: false,
          },
        },
        {
          id: generateId('vec'),
          name: 'Vector Edition Tag',
          kind: 'shape',
          shapeVariant: 'pill',
          layerId: layer.id,
          x: 295,
          y: 454,
          width: 130,
          height: 32,
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          fill: '#dbeafe',
          stroke: '#2563eb',
          strokeWidth: 1.5,
          strokeStyle: 'solid',
          text: {
            content: 'VECTOR V5',
            fontFamily: 'Plus Jakarta Sans',
            fontSize: 11,
            fontWeight: 700,
            bold: true,
            italic: false,
            underline: false,
            align: 'center',
            color: '#1e3a8a',
            backgroundColor: 'transparent',
            bulleted: false,
            boxBorder: false,
          },
        },
      ];
      return {
        version: '5.0.0',
        id: generateId('proj'),
        name: 'Vector Geometric Badge',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects,
        canvasSettings: {
          ...createDefaultSettings(),
          infiniteMode: false,
          width: 800,
          height: 540,
        },
      };
    },
  },
  {
    id: 'tpl_blank',
    name: 'Blank Studio Canvas',
    category: 'General',
    description: 'Clean infinite workspace ready for freehand, vector, diagram, or CAD drafting.',
    create: () => {
      const layer = createDefaultLayer('Layer 1');
      return {
        version: '1.0.0',
        id: generateId('proj'),
        name: 'Untitled Studio Project',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [],
        canvasSettings: createDefaultSettings(),
      };
    },
  },
  {
    id: 'tpl_a4_flyer',
    name: 'A4 Event Flyer & Poster',
    category: 'Graphic & Print Layout',
    description: 'Print-ready A4 flyer composition with hero frame, callout badge, and structured typography.',
    create: () => {
      const layer = createDefaultLayer('Flyer Layout');
      const bgCard: CanvasObject = {
        id: generateId('shp'),
        name: 'Hero Banner',
        kind: 'shape',
        shapeVariant: 'roundedRect',
        layerId: layer.id,
        x: 60,
        y: 60,
        width: 674,
        height: 460,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#1e3a8a',
        stroke: '#1d4ed8',
        strokeWidth: 2,
        strokeStyle: 'solid',
        cornerRadius: 24,
        gradient: { enabled: true, type: 'linear', startColor: '#0f172a', endColor: '#1d4ed8', angle: 135 },
      };
      const title: CanvasObject = {
        id: generateId('txt'),
        name: 'Event Headline',
        kind: 'text',
        layerId: layer.id,
        x: 100,
        y: 120,
        width: 580,
        height: 90,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        text: {
          content: 'DESIGN SUMMIT 2026',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 40,
          bold: true,
          italic: false,
          underline: false,
          align: 'left',
          color: '#ffffff',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      const badge: CanvasObject = {
        id: generateId('shp'),
        name: 'Highlight Pill',
        kind: 'shape',
        shapeVariant: 'pill',
        layerId: layer.id,
        x: 100,
        y: 230,
        width: 240,
        height: 48,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#fbbf24',
        stroke: '#f59e0b',
        strokeWidth: 1.5,
        strokeStyle: 'solid',
        text: {
          content: 'A4 PRINT EDITION',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 14,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      return {
        version: '6.0.0',
        id: generateId('proj'),
        name: 'A4 Event Flyer',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [bgCard, title, badge],
        canvasSettings: {
          ...createDefaultSettings(),
          width: 794,
          height: 1123,
          infiniteMode: false,
          unit: 'mm',
        },
        pages: [
          {
            id: generateId('page'),
            name: 'Page 1 (A4)',
            preset: 'A4',
            orientation: 'portrait',
            widthPx: 794,
            heightPx: 1123,
            marginTopPx: 36,
            marginRightPx: 36,
            marginBottomPx: 36,
            marginLeftPx: 36,
            bleedPx: 12,
            columns: 2,
            columnGapPx: 20,
            headerText: 'DESIGN SUMMIT 2026',
            footerText: 'Universal Drawing Studio V6',
            showPageNumber: true,
          },
        ],
      };
    },
  },
  {
    id: 'tpl_business_card',
    name: 'Modern Business Card',
    category: 'Graphic & Print Layout',
    description: '3.5 × 2 in corporate identity card with print bleed guides and vector emblem.',
    create: () => {
      const layer = createDefaultLayer('Card Front');
      const cardBg: CanvasObject = {
        id: generateId('shp'),
        name: 'Card Surface',
        kind: 'shape',
        shapeVariant: 'roundedRect',
        layerId: layer.id,
        x: 20,
        y: 20,
        width: 316,
        height: 172,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#0f172a',
        stroke: '#334155',
        strokeWidth: 1.5,
        strokeStyle: 'solid',
        cornerRadius: 12,
      };
      const mark: CanvasObject = {
        id: generateId('shp'),
        name: 'Identity Hexagon',
        kind: 'shape',
        shapeVariant: 'hexagon',
        layerId: layer.id,
        x: 44,
        y: 56,
        width: 56,
        height: 56,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#2563eb',
        stroke: '#60a5fa',
        strokeWidth: 2,
        strokeStyle: 'solid',
      };
      const nameTxt: CanvasObject = {
        id: generateId('txt'),
        name: 'Contact Name',
        kind: 'text',
        layerId: layer.id,
        x: 118,
        y: 58,
        width: 200,
        height: 60,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        text: {
          content: 'ALEX RIVERA\nPrincipal Architect',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 16,
          bold: true,
          italic: false,
          underline: false,
          align: 'left',
          color: '#f8fafc',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      return {
        version: '6.0.0',
        id: generateId('proj'),
        name: 'Modern Business Card',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [cardBg, mark, nameTxt],
        canvasSettings: {
          ...createDefaultSettings(),
          width: 356,
          height: 212,
          infiniteMode: false,
          unit: 'in',
        },
      };
    },
  },
  {
    id: 'tpl_youtube_thumbnail',
    name: '16:9 Social & Video Banner',
    category: 'Graphic & Print Layout',
    description: '1280 × 720 bold social thumbnail with high-contrast badge and headline.',
    create: () => {
      const layer = createDefaultLayer('Banner Content');
      const backdrop: CanvasObject = {
        id: generateId('shp'),
        name: 'Banner Frame',
        kind: 'shape',
        shapeVariant: 'rect',
        layerId: layer.id,
        x: 0,
        y: 0,
        width: 1280,
        height: 720,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#1e1b4b',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        gradient: { enabled: true, type: 'linear', startColor: '#0f172a', endColor: '#4338ca', angle: 120 },
      };
      const headline: CanvasObject = {
        id: generateId('txt'),
        name: 'Thumbnail Title',
        kind: 'text',
        layerId: layer.id,
        x: 80,
        y: 180,
        width: 760,
        height: 180,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: 'none',
        stroke: 'none',
        strokeWidth: 0,
        strokeStyle: 'solid',
        text: {
          content: 'PRECISION CAD\nWORKFLOW',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 64,
          bold: true,
          italic: false,
          underline: false,
          align: 'left',
          color: '#ffffff',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      const star: CanvasObject = {
        id: generateId('shp'),
        name: 'Burst Badge',
        kind: 'shape',
        shapeVariant: 'burst',
        layerId: layer.id,
        x: 940,
        y: 160,
        width: 240,
        height: 240,
        rotation: 0,
        opacity: 1,
        visible: true,
        locked: false,
        fill: '#f59e0b',
        stroke: '#fef3c7',
        strokeWidth: 4,
        strokeStyle: 'solid',
        text: {
          content: 'V6.0',
          fontFamily: 'Plus Jakarta Sans',
          fontSize: 32,
          bold: true,
          italic: false,
          underline: false,
          align: 'center',
          color: '#0f172a',
          backgroundColor: 'transparent',
          bulleted: false,
          boxBorder: false,
        },
      };
      return {
        version: '6.0.0',
        id: generateId('proj'),
        name: '16:9 Social Banner',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        layers: [layer],
        objects: [backdrop, headline, star],
        canvasSettings: {
          ...createDefaultSettings(),
          width: 1280,
          height: 720,
          infiniteMode: false,
          unit: 'px',
        },
      };
    },
  },
];

export interface CanvaShapeDefaults {
  width: number;
  height: number;
  fill: string;
  stroke: string;
  isLineLike: boolean;
  cornerRadius?: number;
  polygonSides?: number;
  starPoints?: number;
}

export function getCanvaShapeDefaults(variant: ShapeVariant): CanvaShapeDefaults {
  const isLineLike =
    variant === 'line' ||
    variant === 'arrow' ||
    variant === 'doubleArrow' ||
    variant === 'curvedLine' ||
    variant === 'arc';

  const width =
    variant === 'pill'
      ? 180
      : variant === 'badge'
      ? 170
      : variant === 'frame'
      ? 240
      : isLineLike
      ? 160
      : 120;

  const height =
    variant === 'pill'
      ? 54
      : variant === 'badge'
      ? 64
      : variant === 'frame'
      ? 180
      : isLineLike
      ? 44
      : variant === 'square' || variant === 'circle'
      ? 120
      : 110;

  let fill = '#dbeafe';
  let stroke = '#2563eb';
  if (variant === 'star' || variant === 'burst') {
    fill = '#fef3c7';
    stroke = '#d97706';
  } else if (variant === 'heart') {
    fill = '#ffe4e6';
    stroke = '#e11d48';
  } else if (variant === 'badge') {
    fill = '#ede9fe';
    stroke = '#7c3aed';
  } else if (variant === 'cross') {
    fill = '#d1fae5';
    stroke = '#059669';
  } else if (isLineLike) {
    fill = 'none';
    stroke = '#1e293b';
  }

  return {
    width,
    height,
    fill,
    stroke,
    isLineLike,
    cornerRadius: variant === 'roundedRect' ? 16 : undefined,
    polygonSides: variant === 'polygon' ? 7 : undefined,
    starPoints: variant === 'star' ? 5 : undefined,
  };
}

export function createProjectFromImageObjects(
  title: string,
  objects: CanvasObject[],
  width: number,
  height: number
): UDSProject {
  const layer = createDefaultLayer('Image Layer');
  const reboundObjects = objects.map((obj) => ({
    ...obj,
    layerId: layer.id,
  }));
  const cleanTitle = title.trim() || 'Imported Image';

  return {
    version: '1.0.0',
    id: generateId('proj'),
    name: cleanTitle,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    layers: [layer],
    objects: reboundObjects,
    canvasSettings: {
      ...createDefaultSettings(),
      infiniteMode: false,
      width: Math.max(200, Math.round(width)),
      height: Math.max(200, Math.round(height)),
    },
  };
}

