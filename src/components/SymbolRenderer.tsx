import React from 'react';
import type { ArrowHeadType, CadArrowStyle, CanvasObject, SymbolDefinition } from '../types/studio';
import {
  buildPolygonPoints,
  buildSmoothSvgPath,
  buildStarPoints,
  computeConnectorPoints,
  connectorPathD,
  resolveConnectorEndpoints,
} from '../engine/geometry';
import { pointsToSvgPathD } from '../engine/vectorEngine';
import { computeCadDimensionGeometry } from '../engine/cadEngine';
import { instantiateSymbol } from '../engine/libraryCatalog';
import { buildCssFilterFromAdjustments, getMaskClipPathD } from '../engine/imageProcessing';

function getDashArray(style: CanvasObject['strokeStyle'], strokeWidth: number): string | undefined {
  const sw = Math.max(1, strokeWidth);
  if (style === 'dashed') return `${sw * 4} ${sw * 2.5}`;
  if (style === 'dotted') return `${sw} ${sw * 2}`;
  return undefined;
}

function renderCadArrowShape(
  x: number,
  y: number,
  angleRad: number,
  style: CadArrowStyle,
  color: string,
  size: number,
  key: string | number
): React.ReactNode {
  if (style === 'none') return null;
  const deg = (angleRad * 180) / Math.PI;
  const s = Math.max(6, size || 9);
  if (style === 'dot') {
    return <circle key={key} cx={x} cy={y} r={Math.max(2.2, s * 0.28)} fill={color} />;
  }
  if (style === 'tick') {
    return (
      <g key={key} transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <line x1={-s * 0.45} y1={s * 0.45} x2={s * 0.45} y2={-s * 0.45} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      </g>
    );
  }
  if (style === 'open') {
    return (
      <g key={key} transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <polyline
          points={`${-s},${-s * 0.42} 0,0 ${-s},${s * 0.42}`}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }
  return (
    <g key={key} transform={`translate(${x}, ${y}) rotate(${deg})`}>
      <polygon points={`0,0 ${-s},${-s * 0.36} ${-s},${s * 0.36}`} fill={color} />
    </g>
  );
}

function renderArrowMarker(
  head: ArrowHeadType | undefined,
  x: number,
  y: number,
  angleRad: number,
  color: string,
  sw: number
): React.ReactNode {
  if (!head || head === 'none') return null;
  const deg = (angleRad * 180) / Math.PI;
  const s = Math.max(8, sw * 4.5);

  if (head === 'triangle') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <polygon points={`0,0 ${-s},${-s * 0.48} ${-s},${s * 0.48}`} fill={color} />
      </g>
    );
  }
  if (head === 'open') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <polyline
          points={`${-s},${-s * 0.48} 0,0 ${-s},${s * 0.48}`}
          fill="none"
          stroke={color}
          strokeWidth={Math.max(1.5, sw)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }
  if (head === 'diamond') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <polygon
          points={`0,0 ${-s * 0.7},${-s * 0.42} ${-s * 1.4},0 ${-s * 0.7},${s * 0.42}`}
          fill="#ffffff"
          stroke={color}
          strokeWidth={Math.max(1.5, sw)}
        />
      </g>
    );
  }
  if (head === 'circle') {
    return (
      <circle
        cx={x}
        cy={y}
        r={Math.max(3.5, sw * 1.6)}
        fill="#ffffff"
        stroke={color}
        strokeWidth={Math.max(1.5, sw)}
      />
    );
  }
  if (head === 'crow_one') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <line x1={-s * 0.6} y1={-s * 0.5} x2={-s * 0.6} y2={s * 0.5} stroke={color} strokeWidth={Math.max(1.8, sw)} />
        <line x1={-s * 1.0} y1={-s * 0.5} x2={-s * 1.0} y2={s * 0.5} stroke={color} strokeWidth={Math.max(1.8, sw)} />
      </g>
    );
  }
  if (head === 'crow_many') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <line x1={-s * 1.1} y1={0} x2={0} y2={-s * 0.55} stroke={color} strokeWidth={Math.max(1.8, sw)} />
        <line x1={-s * 1.1} y1={0} x2={0} y2={s * 0.55} stroke={color} strokeWidth={Math.max(1.8, sw)} />
      </g>
    );
  }
  if (head === 'crow_zero_many') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <line x1={-s * 1.1} y1={0} x2={0} y2={-s * 0.55} stroke={color} strokeWidth={Math.max(1.8, sw)} />
        <line x1={-s * 1.1} y1={0} x2={0} y2={s * 0.55} stroke={color} strokeWidth={Math.max(1.8, sw)} />
        <circle cx={-s * 1.45} cy={0} r={s * 0.28} fill="#ffffff" stroke={color} strokeWidth={Math.max(1.5, sw)} />
      </g>
    );
  }
  if (head === 'crow_one_many') {
    return (
      <g transform={`translate(${x}, ${y}) rotate(${deg})`}>
        <line x1={-s * 1.1} y1={0} x2={0} y2={-s * 0.55} stroke={color} strokeWidth={Math.max(1.8, sw)} />
        <line x1={-s * 1.1} y1={0} x2={0} y2={s * 0.55} stroke={color} strokeWidth={Math.max(1.8, sw)} />
        <line x1={-s * 1.25} y1={-s * 0.5} x2={-s * 1.25} y2={s * 0.5} stroke={color} strokeWidth={Math.max(1.8, sw)} />
      </g>
    );
  }
  return null;
}

function renderSymbolGraphic(obj: CanvasObject): React.ReactNode {
  const { width: w, height: h, fill, stroke, strokeWidth: sw, symbolId } = obj;
  const dash = getDashArray(obj.strokeStyle, sw);

  switch (symbolId) {
    // ================= ER DIAGRAMS =================
    case 'er_entity':
      return <rect x={0} y={0} width={w} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
    case 'er_weak_entity':
      return (
        <>
          <rect x={0} y={0} width={w} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={5} y={5} width={Math.max(4, w - 10)} height={Math.max(4, h - 10)} rx={2} fill="none" stroke={stroke} strokeWidth={Math.max(1, sw * 0.75)} />
        </>
      );
    case 'er_relationship':
      return (
        <polygon
          points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case 'er_identifying_rel':
      return (
        <>
          <polygon points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`} fill={fill} stroke={stroke} strokeWidth={sw} />
          <polygon points={`${w / 2},6 ${w - 9},${h / 2} ${w / 2},${h - 6} 9,${h / 2}`} fill="none" stroke={stroke} strokeWidth={Math.max(1, sw * 0.75)} />
        </>
      );
    case 'er_attribute':
    case 'er_pk_attribute':
    case 'er_fk_attribute':
    case 'er_composite_attr':
      return <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'er_multivalued_attr':
      return (
        <>
          <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />
          <ellipse cx={w / 2} cy={h / 2} rx={Math.max(4, w / 2 - 5)} ry={Math.max(4, h / 2 - 5)} fill="none" stroke={stroke} strokeWidth={Math.max(1, sw * 0.75)} />
        </>
      );
    case 'er_derived_attr':
      return <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray="6 4" />;

    case 'er_table_crowsfoot': {
      const attrs = obj.diagram?.attributes ?? [];
      const headerH = 30;
      return (
        <>
          <rect x={0} y={0} width={w} height={h} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={0} y={0} width={w} height={headerH} rx={6} fill={stroke} />
          <rect x={0} y={headerH - 6} width={w} height={6} fill={stroke} />
          <text x={w / 2} y={19} textAnchor="middle" fill="#ffffff" fontSize={12.5} fontWeight={700} fontFamily="Plus Jakarta Sans">
            {obj.text?.content || 'Table'}
          </text>
          {attrs.map((attr, idx) => (
            <text
              key={idx}
              x={10}
              y={headerH + 18 + idx * 20}
              fill="#1e293b"
              fontSize={11}
              fontFamily="JetBrains Mono"
            >
              {attr}
            </text>
          ))}
        </>
      );
    }

    // ================= UML & SOFTWARE =================
    case 'uml_class':
    case 'uml_interface': {
      const attrs = obj.diagram?.attributes ?? [];
      const methods = obj.diagram?.methods ?? [];
      const hasSub = Boolean(obj.diagram?.subtitle);
      const headerH = hasSub ? 42 : 30;
      const attrH = attrs.length > 0 ? attrs.length * 17 + 12 : 0;
      return (
        <>
          <rect x={0} y={0} width={w} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={0} y1={headerH} x2={w} y2={headerH} stroke={stroke} strokeWidth={1.5} />
          {hasSub && (
            <text x={w / 2} y={14} textAnchor="middle" fill="#64748b" fontSize={10} fontFamily="DM Sans">
              {obj.diagram?.subtitle}
            </text>
          )}
          <text x={w / 2} y={hasSub ? 31 : 20} textAnchor="middle" fill="#0f172a" fontSize={12.5} fontWeight={700} fontFamily="Plus Jakarta Sans">
            {obj.text?.content || 'Class'}
          </text>
          {attrs.length > 0 && (
            <>
              {attrs.map((a, i) => (
                <text key={i} x={8} y={headerH + 15 + i * 17} fill="#334155" fontSize={10.5} fontFamily="JetBrains Mono">
                  {a}
                </text>
              ))}
              <line x1={0} y1={headerH + attrH} x2={w} y2={headerH + attrH} stroke={stroke} strokeWidth={1.2} />
            </>
          )}
          {methods.map((m, i) => (
            <text key={i} x={8} y={headerH + attrH + 16 + i * 17} fill="#0f172a" fontSize={10.5} fontFamily="JetBrains Mono">
              {m}
            </text>
          ))}
        </>
      );
    }
    case 'uml_actor': {
      const cx = w / 2;
      const headR = Math.min(w * 0.2, 13);
      return (
        <>
          <circle cx={cx} cy={headR + 4} r={headR} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={cx} y1={headR * 2 + 4} x2={cx} y2={h * 0.58} stroke={stroke} strokeWidth={sw} />
          <line x1={cx - w * 0.34} y1={h * 0.38} x2={cx + w * 0.34} y2={h * 0.38} stroke={stroke} strokeWidth={sw} />
          <line x1={cx} y1={h * 0.58} x2={cx - w * 0.28} y2={h * 0.82} stroke={stroke} strokeWidth={sw} />
          <line x1={cx} y1={h * 0.58} x2={cx + w * 0.28} y2={h * 0.82} stroke={stroke} strokeWidth={sw} />
        </>
      );
    }
    case 'uml_usecase':
      return <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'uml_lifeline':
      return (
        <>
          <rect x={4} y={0} width={w - 8} height={38} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w / 2} y1={38} x2={w / 2} y2={h} stroke={stroke} strokeWidth={sw} strokeDasharray="6 5" />
        </>
      );
    case 'uml_activation':
      return <rect x={0} y={0} width={w} height={h} rx={2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'uml_state':
      return <rect x={0} y={0} width={w} height={h} rx={16} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'uml_activity_start':
      return <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) / 2 - 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'uml_activity_end':
      return (
        <>
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) / 2 - 2} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) / 2 - 7} fill={fill} />
        </>
      );
    case 'uml_component':
      return (
        <>
          <rect x={10} y={0} width={w - 10} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={0} y={h * 0.22} width={20} height={h * 0.18} rx={2} fill="#ffffff" stroke={stroke} strokeWidth={1.6} />
          <rect x={0} y={h * 0.58} width={20} height={h * 0.18} rx={2} fill="#ffffff" stroke={stroke} strokeWidth={1.6} />
        </>
      );
    case 'uml_deployment': {
      const d = 14;
      return (
        <>
          <polygon points={`0,${d} ${d},0 ${w},0 ${w - d},${d}`} fill="#e2e8f0" stroke={stroke} strokeWidth={sw} />
          <polygon points={`${w - d},${d} ${w},0 ${w},${h - d} ${w - d},${h}`} fill="#cbd5e1" stroke={stroke} strokeWidth={sw} />
          <rect x={0} y={d} width={w - d} height={h - d} fill={fill} stroke={stroke} strokeWidth={sw} />
        </>
      );
    }

    // ================= COMPUTER NETWORKS =================
    case 'net_computer':
      return (
        <>
          <rect x={w * 0.14} y={4} width={w * 0.72} height={h * 0.56} rx={5} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={w * 0.2} y={10} width={w * 0.6} height={h * 0.42} rx={2} fill="#bfdbfe" />
          <line x1={w * 0.5} y1={h * 0.6} x2={w * 0.5} y2={h * 0.74} stroke={stroke} strokeWidth={sw * 1.4} />
          <rect x={w * 0.24} y={h * 0.74} width={w * 0.52} height={5} rx={2} fill={stroke} />
        </>
      );
    case 'net_server':
      return (
        <>
          <rect x={w * 0.14} y={2} width={w * 0.72} height={h * 0.78} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.22} y1={h * 0.22} x2={w * 0.78} y2={h * 0.22} stroke={stroke} strokeWidth={1.4} />
          <line x1={w * 0.22} y1={h * 0.44} x2={w * 0.78} y2={h * 0.44} stroke={stroke} strokeWidth={1.4} />
          <circle cx={w * 0.72} cy={h * 0.12} r={2.8} fill="#10b981" />
          <circle cx={w * 0.72} cy={h * 0.33} r={2.8} fill="#10b981" />
          <circle cx={w * 0.72} cy={h * 0.56} r={2.8} fill="#3b82f6" />
        </>
      );
    case 'net_router':
      return (
        <>
          <ellipse cx={w / 2} cy={h * 0.45} rx={w * 0.45} ry={h * 0.34} fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d={`M ${w * 0.3} ${h * 0.45} L ${w * 0.7} ${h * 0.45} M ${w * 0.5} ${h * 0.26} L ${w * 0.5} ${h * 0.64}`} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
        </>
      );
    case 'net_switch':
      return (
        <>
          <rect x={2} y={4} width={w - 4} height={h * 0.65} rx={5} fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d={`M ${w * 0.22} ${h * 0.26} H ${w * 0.78} M ${w * 0.78} ${h * 0.46} H ${w * 0.22}`} stroke={stroke} strokeWidth={2} strokeLinecap="round" />
        </>
      );
    case 'net_hub':
      return (
        <>
          <rect x={2} y={4} width={w - 4} height={h * 0.64} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.2} y1={h * 0.36} x2={w * 0.8} y2={h * 0.36} stroke={stroke} strokeWidth={2.2} />
        </>
      );
    case 'net_firewall':
      return (
        <>
          <rect x={4} y={4} width={w - 8} height={h * 0.72} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={4} y1={h * 0.28} x2={w - 4} y2={h * 0.28} stroke={stroke} strokeWidth={1.5} />
          <line x1={4} y1={h * 0.52} x2={w - 4} y2={h * 0.52} stroke={stroke} strokeWidth={1.5} />
          <line x1={w * 0.5} y1={4} x2={w * 0.5} y2={h * 0.28} stroke={stroke} strokeWidth={1.5} />
          <line x1={w * 0.3} y1={h * 0.28} x2={w * 0.3} y2={h * 0.52} stroke={stroke} strokeWidth={1.5} />
          <line x1={w * 0.7} y1={h * 0.28} x2={w * 0.7} y2={h * 0.52} stroke={stroke} strokeWidth={1.5} />
        </>
      );
    case 'net_cloud':
      return (
        <path
          d={`M ${w * 0.24} ${h * 0.78} H ${w * 0.78} C ${w * 0.92} ${h * 0.78} ${w * 0.96} ${h * 0.55} ${w * 0.84} ${h * 0.45} C ${w * 0.86} ${h * 0.22} ${w * 0.64} ${h * 0.12} ${w * 0.48} ${h * 0.24} C ${w * 0.34} ${h * 0.12} ${w * 0.14} ${h * 0.24} ${w * 0.16} ${h * 0.46} C ${w * 0.04} ${h * 0.52} ${w * 0.08} ${h * 0.78} ${w * 0.24} ${h * 0.78} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case 'net_database':
    case 'arch_storage':
      return (
        <>
          <path
            d={`M ${w * 0.12} ${h * 0.18} V ${h * 0.76} A ${w * 0.38} ${h * 0.12} 0 0 0 ${w * 0.88} ${h * 0.76} V ${h * 0.18} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          <ellipse cx={w / 2} cy={h * 0.18} rx={w * 0.38} ry={h * 0.12} fill={fill} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'net_wap':
      return (
        <>
          <circle cx={w / 2} cy={h * 0.56} r={7} fill={stroke} />
          <path d={`M ${w * 0.3} ${h * 0.42} A ${w * 0.24} ${w * 0.24} 0 0 1 ${w * 0.7} ${h * 0.42}`} fill="none" stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
          <path d={`M ${w * 0.16} ${h * 0.28} A ${w * 0.38} ${w * 0.38} 0 0 1 ${w * 0.84} ${h * 0.28}`} fill="none" stroke={stroke} strokeWidth={2.2} strokeLinecap="round" />
          <rect x={w * 0.2} y={h * 0.68} width={w * 0.6} height={10} rx={3} fill={fill} stroke={stroke} strokeWidth={1.6} />
        </>
      );
    case 'net_bus_backbone':
      return <rect x={0} y={h / 2 - 4} width={w} height={8} rx={4} fill={stroke} />;

    // ================= FLOWCHARTS & ALGORITHMS =================
    case 'flow_terminator':
      return <rect x={0} y={0} width={w} height={h} rx={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'flow_process':
      return <rect x={0} y={0} width={w} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'flow_decision':
      return <polygon points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'flow_io':
      return <polygon points={`${w * 0.15},0 ${w},0 ${w * 0.85},${h} 0,${h}`} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'flow_subprocess':
      return (
        <>
          <rect x={0} y={0} width={w} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={12} y1={0} x2={12} y2={h} stroke={stroke} strokeWidth={sw} />
          <line x1={w - 12} y1={0} x2={w - 12} y2={h} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'flow_document':
      return (
        <path
          d={`M 0 0 H ${w} V ${h * 0.82} Q ${w * 0.75} ${h * 0.68} ${w * 0.5} ${h * 0.85} T 0 ${h * 0.85} Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case 'algo_pseudocode': {
      const lines = obj.diagram?.attributes ?? [];
      return (
        <>
          <rect x={0} y={0} width={w} height={h} rx={8} fill={fill} stroke={stroke} strokeWidth={sw} />
          <text x={12} y={22} fill="#38bdf8" fontSize={12} fontWeight={700} fontFamily="JetBrains Mono">
            {obj.text?.content || 'Algorithm'}
          </text>
          {lines.map((ln, idx) => (
            <text key={idx} x={12} y={44 + idx * 18} fill="#e2e8f0" fontSize={11} fontFamily="JetBrains Mono">
              {ln}
            </text>
          ))}
        </>
      );
    }
    case 'algo_array':
      return <rect x={0} y={0} width={w} height={h} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />;

    // ================= ELECTRICAL BASIC =================
    case 'elec_resistor': {
      const cy = h / 2;
      return (
        <path
          d={`M 0 ${cy} H ${w * 0.22} L ${w * 0.28} ${cy - 11} L ${w * 0.37} ${cy + 11} L ${w * 0.46} ${cy - 11} L ${w * 0.55} ${cy + 11} L ${w * 0.64} ${cy - 11} L ${w * 0.73} ${cy + 11} L ${w * 0.78} ${cy} H ${w}`}
          fill="none"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      );
    }
    case 'elec_var_resistor': {
      const cy = h * 0.6;
      return (
        <>
          <path
            d={`M 0 ${cy} H ${w * 0.22} L ${w * 0.28} ${cy - 10} L ${w * 0.37} ${cy + 10} L ${w * 0.46} ${cy - 10} L ${w * 0.55} ${cy + 10} L ${w * 0.64} ${cy - 10} L ${w * 0.73} ${cy + 10} L ${w * 0.78} ${cy} H ${w}`}
            fill="none"
            stroke={stroke}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <line x1={w * 0.5} y1={0} x2={w * 0.5} y2={cy - 10} stroke={stroke} strokeWidth={sw} />
          <polygon points={`${w * 0.5},${cy - 8} ${w * 0.44},${cy - 17} ${w * 0.56},${cy - 17}`} fill={stroke} />
        </>
      );
    }
    case 'elec_capacitor': {
      const cy = h / 2;
      return (
        <>
          <line x1={0} y1={cy} x2={w * 0.44} y2={cy} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.44} y1={h * 0.14} x2={w * 0.44} y2={h * 0.86} stroke={stroke} strokeWidth={sw * 1.2} />
          <line x1={w * 0.56} y1={h * 0.14} x2={w * 0.56} y2={h * 0.86} stroke={stroke} strokeWidth={sw * 1.2} />
          <line x1={w * 0.56} y1={cy} x2={w} y2={cy} stroke={stroke} strokeWidth={sw} />
        </>
      );
    }
    case 'elec_pol_capacitor': {
      const cy = h / 2;
      return (
        <>
          <line x1={0} y1={cy} x2={w * 0.42} y2={cy} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.42} y1={h * 0.12} x2={w * 0.42} y2={h * 0.88} stroke={stroke} strokeWidth={sw * 1.2} />
          <path d={`M ${w * 0.62} ${h * 0.14} Q ${w * 0.5} ${cy} ${w * 0.62} ${h * 0.86}`} fill="none" stroke={stroke} strokeWidth={sw * 1.2} />
          <line x1={w * 0.56} y1={cy} x2={w} y2={cy} stroke={stroke} strokeWidth={sw} />
          <text x={w * 0.24} y={h * 0.34} fontSize={12} fontWeight={700} fill={stroke}>+</text>
        </>
      );
    }
    case 'elec_inductor': {
      const cy = h * 0.62;
      return (
        <path
          d={`M 0 ${cy} H ${w * 0.18} A 8 10 0 0 1 ${w * 0.34} ${cy} A 8 10 0 0 1 ${w * 0.5} ${cy} A 8 10 0 0 1 ${w * 0.66} ${cy} A 8 10 0 0 1 ${w * 0.82} ${cy} H ${w}`}
          fill="none"
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    }
    case 'elec_transformer':
      return (
        <>
          <path d={`M 0 ${h * 0.2} H ${w * 0.32} A 7 8 0 0 1 ${w * 0.32} ${h * 0.4} A 7 8 0 0 1 ${w * 0.32} ${h * 0.6} A 7 8 0 0 1 ${w * 0.32} ${h * 0.8} H 0`} fill="none" stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.46} y1={h * 0.12} x2={w * 0.46} y2={h * 0.88} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.54} y1={h * 0.12} x2={w * 0.54} y2={h * 0.88} stroke={stroke} strokeWidth={sw} />
          <path d={`M ${w} ${h * 0.2} H ${w * 0.68} A 7 8 0 0 0 ${w * 0.68} ${h * 0.4} A 7 8 0 0 0 ${w * 0.68} ${h * 0.6} A 7 8 0 0 0 ${w * 0.68} ${h * 0.8} H ${w}`} fill="none" stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'elec_battery': {
      const cy = h / 2;
      return (
        <>
          <line x1={0} y1={cy} x2={w * 0.38} y2={cy} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.38} y1={h * 0.14} x2={w * 0.38} y2={h * 0.86} stroke={stroke} strokeWidth={sw * 1.1} />
          <line x1={w * 0.5} y1={h * 0.32} x2={w * 0.5} y2={h * 0.68} stroke={stroke} strokeWidth={sw * 1.8} />
          <line x1={w * 0.62} y1={h * 0.14} x2={w * 0.62} y2={h * 0.86} stroke={stroke} strokeWidth={sw * 1.1} />
          <line x1={w * 0.62} y1={cy} x2={w} y2={cy} stroke={stroke} strokeWidth={sw} />
          <text x={w * 0.22} y={h * 0.3} fontSize={12} fontWeight={700} fill={stroke}>+</text>
        </>
      );
    }
    case 'elec_dc_supply':
      return (
        <>
          <line x1={w / 2} y1={0} x2={w / 2} y2={h * 0.18} stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.34} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w / 2} y1={h * 0.82} x2={w / 2} y2={h} stroke={stroke} strokeWidth={sw} />
          <text x={w / 2} y={h * 0.43} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>+</text>
          <text x={w / 2} y={h * 0.67} textAnchor="middle" fontSize={14} fontWeight={700} fill={stroke}>−</text>
        </>
      );
    case 'elec_ac_source':
      return (
        <>
          <line x1={w / 2} y1={0} x2={w / 2} y2={h * 0.18} stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.34} fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d={`M ${w * 0.34} ${h / 2} Q ${w * 0.42} ${h * 0.36} ${w * 0.5} ${h / 2} T ${w * 0.66} ${h / 2}`} fill="none" stroke={stroke} strokeWidth={sw} />
          <line x1={w / 2} y1={h * 0.82} x2={w / 2} y2={h} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'elec_ground':
      return (
        <>
          <line x1={w / 2} y1={0} x2={w / 2} y2={h * 0.46} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.14} y1={h * 0.46} x2={w * 0.86} y2={h * 0.46} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.28} y1={h * 0.66} x2={w * 0.72} y2={h * 0.66} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.4} y1={h * 0.86} x2={w * 0.6} y2={h * 0.86} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'elec_switch': {
      const cy = h * 0.64;
      return (
        <>
          <line x1={0} y1={cy} x2={w * 0.32} y2={cy} stroke={stroke} strokeWidth={sw} />
          <circle cx={w * 0.32} cy={cy} r={3.5} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.34} y1={cy - 2} x2={w * 0.68} y2={h * 0.24} stroke={stroke} strokeWidth={sw} strokeLinecap="round" />
          <circle cx={w * 0.68} cy={cy} r={3.5} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.68} y1={cy} x2={w} y2={cy} stroke={stroke} strokeWidth={sw} />
        </>
      );
    }
    case 'elec_fuse':
      return (
        <>
          <line x1={0} y1={h / 2} x2={w * 0.25} y2={h / 2} stroke={stroke} strokeWidth={sw} />
          <rect x={w * 0.25} y={h * 0.22} width={w * 0.5} height={h * 0.56} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.25} y1={h / 2} x2={w * 0.75} y2={h / 2} stroke={stroke} strokeWidth={1.6} />
          <line x1={w * 0.75} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'elec_lamp':
      return (
        <>
          <line x1={0} y1={h / 2} x2={w * 0.22} y2={h / 2} stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.28} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.34} y1={h * 0.34} x2={w * 0.66} y2={h * 0.66} stroke={stroke} strokeWidth={1.8} />
          <line x1={w * 0.66} y1={h * 0.34} x2={w * 0.34} y2={h * 0.66} stroke={stroke} strokeWidth={1.8} />
          <line x1={w * 0.78} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'elec_motor':
    case 'elec_generator':
      return (
        <>
          <line x1={0} y1={h / 2} x2={w * 0.22} y2={h / 2} stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.3} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.8} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} />
          <text x={w / 2} y={h / 2 + 5} textAnchor="middle" fontSize={16} fontWeight={700} fill={stroke}>
            {symbolId === 'elec_motor' ? 'M' : 'G'}
          </text>
        </>
      );
    case 'elec_junction':
      return <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.38} fill={fill} stroke={stroke} strokeWidth={sw} />;

    // ================= ELECTRONICS & LOGIC =================
    case 'semi_diode':
    case 'semi_led':
    case 'semi_zener': {
      const cy = h / 2;
      return (
        <>
          <line x1={0} y1={cy} x2={w * 0.34} y2={cy} stroke={stroke} strokeWidth={sw} />
          <polygon points={`${w * 0.34},${h * 0.22} ${w * 0.66},${cy} ${w * 0.34},${h * 0.78}`} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.66} y1={h * 0.22} x2={w * 0.66} y2={h * 0.78} stroke={stroke} strokeWidth={sw * 1.2} />
          {symbolId === 'semi_zener' && (
            <>
              <line x1={w * 0.58} y1={h * 0.22} x2={w * 0.66} y2={h * 0.22} stroke={stroke} strokeWidth={sw} />
              <line x1={w * 0.66} y1={h * 0.78} x2={w * 0.74} y2={h * 0.78} stroke={stroke} strokeWidth={sw} />
            </>
          )}
          {symbolId === 'semi_led' && (
            <>
              <line x1={w * 0.58} y1={h * 0.2} x2={w * 0.74} y2={h * 0.04} stroke={stroke} strokeWidth={1.6} />
              <line x1={w * 0.68} y1={h * 0.28} x2={w * 0.84} y2={h * 0.12} stroke={stroke} strokeWidth={1.6} />
            </>
          )}
          <line x1={w * 0.66} y1={cy} x2={w} y2={cy} stroke={stroke} strokeWidth={sw} />
        </>
      );
    }
    case 'semi_transistor_npn':
      return (
        <>
          <circle cx={w * 0.55} cy={h / 2} r={Math.min(w, h) * 0.38} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={0} y1={h / 2} x2={w * 0.42} y2={h / 2} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.42} y1={h * 0.26} x2={w * 0.42} y2={h * 0.74} stroke={stroke} strokeWidth={sw * 1.4} />
          <line x1={w * 0.42} y1={h * 0.38} x2={w * 0.72} y2={0} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.42} y1={h * 0.62} x2={w * 0.72} y2={h} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'semi_mosfet':
      return (
        <>
          <circle cx={w * 0.55} cy={h / 2} r={Math.min(w, h) * 0.38} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={0} y1={h * 0.6} x2={w * 0.36} y2={h * 0.6} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.36} y1={h * 0.28} x2={w * 0.36} y2={h * 0.72} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.46} y1={h * 0.24} x2={w * 0.46} y2={h * 0.38} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.46} y1={h * 0.44} x2={w * 0.46} y2={h * 0.58} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.46} y1={h * 0.64} x2={w * 0.46} y2={h * 0.78} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.46} y1={h * 0.3} x2={w * 0.75} y2={h * 0.3} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.75} y1={h * 0.3} x2={w * 0.75} y2={0} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.46} y1={h * 0.7} x2={w * 0.75} y2={h * 0.7} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.75} y1={h * 0.7} x2={w * 0.75} y2={h} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'ic_opamp':
      return (
        <>
          <line x1={0} y1={h * 0.3} x2={w * 0.2} y2={h * 0.3} stroke={stroke} strokeWidth={sw} />
          <line x1={0} y1={h * 0.7} x2={w * 0.2} y2={h * 0.7} stroke={stroke} strokeWidth={sw} />
          <polygon points={`${w * 0.2},${h * 0.08} ${w * 0.84},${h / 2} ${w * 0.2},${h * 0.92}`} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.84} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} />
          <text x={w * 0.28} y={h * 0.35} fontSize={13} fontWeight={700} fill={stroke}>+</text>
          <text x={w * 0.28} y={h * 0.74} fontSize={14} fontWeight={700} fill={stroke}>−</text>
        </>
      );
    case 'ic_dip':
      return (
        <>
          <rect x={w * 0.16} y={4} width={w * 0.68} height={h - 8} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d={`M ${w * 0.42} 4 A 8 8 0 0 0 ${w * 0.58} 4`} fill="none" stroke="#94a3b8" strokeWidth={1.6} />
          {[0.2, 0.4, 0.6, 0.8].map((ry, i) => (
            <React.Fragment key={i}>
              <line x1={0} y1={h * ry} x2={w * 0.16} y2={h * ry} stroke={stroke} strokeWidth={2.4} />
              <line x1={w * 0.84} y1={h * ry} x2={w} y2={h * ry} stroke={stroke} strokeWidth={2.4} />
            </React.Fragment>
          ))}
        </>
      );
    case 'gate_and':
    case 'gate_nand':
      return (
        <>
          <line x1={0} y1={h * 0.3} x2={w * 0.22} y2={h * 0.3} stroke={stroke} strokeWidth={sw} />
          <line x1={0} y1={h * 0.7} x2={w * 0.22} y2={h * 0.7} stroke={stroke} strokeWidth={sw} />
          <path
            d={`M ${w * 0.22} ${h * 0.12} H ${w * 0.48} A ${w * 0.28} ${h * 0.38} 0 0 1 ${w * 0.48} ${h * 0.88} H ${w * 0.22} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {symbolId === 'gate_nand' && (
            <circle cx={w * 0.81} cy={h / 2} r={4.5} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
          )}
          <line x1={symbolId === 'gate_nand' ? w * 0.86 : w * 0.76} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'gate_or':
    case 'gate_nor':
    case 'gate_xor':
      return (
        <>
          <line x1={0} y1={h * 0.3} x2={w * 0.24} y2={h * 0.3} stroke={stroke} strokeWidth={sw} />
          <line x1={0} y1={h * 0.7} x2={w * 0.24} y2={h * 0.7} stroke={stroke} strokeWidth={sw} />
          {symbolId === 'gate_xor' && (
            <path d={`M ${w * 0.14} ${h * 0.12} Q ${w * 0.26} ${h / 2} ${w * 0.14} ${h * 0.88}`} fill="none" stroke={stroke} strokeWidth={sw} />
          )}
          <path
            d={`M ${w * 0.22} ${h * 0.12} Q ${w * 0.34} ${h / 2} ${w * 0.22} ${h * 0.88} Q ${w * 0.62} ${h * 0.88} ${w * 0.78} ${h / 2} Q ${w * 0.62} ${h * 0.12} ${w * 0.22} ${h * 0.12} Z`}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
          {symbolId === 'gate_nor' && (
            <circle cx={w * 0.83} cy={h / 2} r={4.5} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
          )}
          <line x1={symbolId === 'gate_nor' ? w * 0.88 : w * 0.78} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'gate_not':
      return (
        <>
          <line x1={0} y1={h / 2} x2={w * 0.2} y2={h / 2} stroke={stroke} strokeWidth={sw} />
          <polygon points={`${w * 0.2},${h * 0.14} ${w * 0.7},${h / 2} ${w * 0.2},${h * 0.86}`} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx={w * 0.76} cy={h / 2} r={4.5} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.82} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'ic_mcu_arduino':
      return (
        <>
          <rect x={8} y={4} width={w - 16} height={h - 8} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} />
          <rect x={0} y={h * 0.25} width={16} height={h * 0.25} rx={2} fill="#cbd5e1" stroke={stroke} strokeWidth={1.5} />
          <rect x={w * 0.34} y={h * 0.34} width={w * 0.32} height={h * 0.32} rx={2} fill="#0f172a" />
          <text x={w / 2} y={h * 0.54} textAnchor="middle" fill="#e2e8f0" fontSize={9.5} fontFamily="JetBrains Mono">
            MCU
          </text>
        </>
      );
    case 'elec_connector':
      return (
        <>
          <rect x={w * 0.25} y={4} width={w * 0.7} height={h - 8} rx={4} fill={fill} stroke={stroke} strokeWidth={sw} />
          {[0.2, 0.4, 0.6, 0.8].map((ry, i) => (
            <React.Fragment key={i}>
              <line x1={0} y1={h * ry} x2={w * 0.25} y2={h * ry} stroke={stroke} strokeWidth={sw} />
              <circle cx={w * 0.56} cy={h * ry} r={3.5} fill={stroke} />
            </React.Fragment>
          ))}
        </>
      );
    case 'elec_sensor':
      return (
        <>
          <rect x={0} y={0} width={w} height={h} rx={8} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx={w * 0.24} cy={h * 0.32} r={7} fill="#ffffff" stroke={stroke} strokeWidth={1.6} />
        </>
      );

    // ================= CLOUD & ARCHITECTURE =================
    case 'arch_api_gateway':
    case 'arch_load_balancer':
    case 'arch_microservice':
    case 'arch_cdn':
      return <rect x={0} y={0} width={w} height={h} rx={10} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'arch_queue':
      return (
        <>
          <rect x={0} y={0} width={w} height={h} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.2} y1={0} x2={w * 0.2} y2={h} stroke={stroke} strokeWidth={1.4} />
          <line x1={w * 0.8} y1={0} x2={w * 0.8} y2={h} stroke={stroke} strokeWidth={1.4} />
        </>
      );

    // ================= MIND MAP, ORG & BPMN =================
    case 'mind_central':
    case 'mind_branch':
      return <rect x={0} y={0} width={w} height={h} rx={h / 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'org_role':
    case 'bpmn_task':
      return <rect x={0} y={0} width={w} height={h} rx={8} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'bpmn_gateway':
      return (
        <>
          <polygon points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`} fill={fill} stroke={stroke} strokeWidth={sw} />
          <path d={`M ${w * 0.36} ${h * 0.36} L ${w * 0.64} ${h * 0.64} M ${w * 0.64} ${h * 0.36} L ${w * 0.36} ${h * 0.64}`} stroke={stroke} strokeWidth={2.4} />
        </>
      );
    case 'edu_callout':
      return (
        <path
          d={`M 8 0 H ${w - 8} Q ${w} 0 ${w} 8 V ${h - 18} Q ${w} ${h - 10} ${w - 8} ${h - 10} H ${w * 0.42} L ${w * 0.26} ${h} L ${w * 0.3} ${h - 10} H 8 Q 0 ${h - 10} 0 ${h - 18} V 8 Q 0 0 8 0 Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );

    // ================= STEM =================
    case 'math_axes':
      return (
        <>
          <line x1={w * 0.12} y1={h * 0.88} x2={w * 0.94} y2={h * 0.88} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.12} y1={h * 0.88} x2={w * 0.12} y2={h * 0.06} stroke={stroke} strokeWidth={sw} />
          <path d={`M ${w * 0.14} ${h * 0.82} Q ${w * 0.45} ${h * 0.65} ${w * 0.85} ${h * 0.18}`} fill="none" stroke="#2563eb" strokeWidth={2.2} />
        </>
      );
    case 'math_venn':
    case 'block_summing':
      return <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) / 2 - 2} fill={fill} stroke={stroke} strokeWidth={sw} />;
    case 'phys_spring': {
      const cy = h / 2;
      return (
        <path
          d={`M 0 ${cy} H ${w * 0.14} L ${w * 0.22} ${cy - 14} L ${w * 0.32} ${cy + 14} L ${w * 0.42} ${cy - 14} L ${w * 0.52} ${cy + 14} L ${w * 0.62} ${cy - 14} L ${w * 0.72} ${cy + 14} L ${w * 0.82} ${cy} H ${w}`}
          fill="none"
          stroke={stroke}
          strokeWidth={sw}
          strokeLinejoin="round"
        />
      );
    }
    case 'phys_pulley':
      return (
        <>
          <line x1={w / 2} y1={0} x2={w / 2} y2={h * 0.34} stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h * 0.44} r={w * 0.26} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.24} y1={h * 0.44} x2={w * 0.24} y2={h} stroke={stroke} strokeWidth={1.8} />
          <line x1={w * 0.76} y1={h * 0.44} x2={w * 0.76} y2={h} stroke={stroke} strokeWidth={1.8} />
        </>
      );
    case 'phys_lens':
      return (
        <path
          d={`M ${w / 2} 0 Q ${w} ${h / 2} ${w / 2} ${h} Q 0 ${h / 2} ${w / 2} 0 Z`}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
        />
      );
    case 'chem_benzene':
      return (
        <>
          <polygon points={buildPolygonPoints(w, h, 6)} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.26} fill="none" stroke={stroke} strokeWidth={sw * 0.9} />
        </>
      );
    case 'chem_beaker':
      return (
        <>
          <path d={`M ${w * 0.16} ${h * 0.12} L ${w * 0.22} ${h * 0.9} H ${w * 0.78} L ${w * 0.84} ${h * 0.12}`} fill={fill} stroke={stroke} strokeWidth={sw} />
          <line x1={w * 0.12} y1={h * 0.12} x2={w * 0.88} y2={h * 0.12} stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'chem_atom':
      return (
        <>
          <ellipse cx={w / 2} cy={h / 2} rx={w * 0.44} ry={h * 0.18} transform={`rotate(30 ${w / 2} ${h / 2})`} fill="none" stroke={stroke} strokeWidth={sw} />
          <ellipse cx={w / 2} cy={h / 2} rx={w * 0.44} ry={h * 0.18} transform={`rotate(-30 ${w / 2} ${h / 2})`} fill="none" stroke={stroke} strokeWidth={sw} />
          <ellipse cx={w / 2} cy={h / 2} rx={w * 0.44} ry={h * 0.18} transform={`rotate(90 ${w / 2} ${h / 2})`} fill="none" stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={8} fill={stroke} />
        </>
      );
    case 'mech_gear':
      return (
        <>
          <polygon points={buildStarPoints(w, h, 10, 0.76)} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={Math.min(w, h) * 0.18} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
        </>
      );
    case 'mech_bearing':
      return (
        <>
          <circle cx={w / 2} cy={h / 2} r={w * 0.46} fill={fill} stroke={stroke} strokeWidth={sw} />
          <circle cx={w / 2} cy={h / 2} r={w * 0.24} fill="#ffffff" stroke={stroke} strokeWidth={sw} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const cx = w / 2 + Math.cos(rad) * w * 0.35;
            const cy = h / 2 + Math.sin(rad) * h * 0.35;
            return <circle key={deg} cx={cx} cy={cy} r={w * 0.06} fill="#94a3b8" stroke={stroke} strokeWidth={1.2} />;
          })}
        </>
      );

    default:
      return <rect x={0} y={0} width={w} height={h} rx={6} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
  }
}

export interface ObjectRenderProps {
  obj: CanvasObject;
  allObjects: CanvasObject[];
  isSelected?: boolean;
  wireframeOutline?: boolean;
  onPointerDown?: (e: React.PointerEvent<SVGGElement>, obj: CanvasObject) => void;
  onDoubleClick?: (e: React.MouseEvent<SVGGElement>, obj: CanvasObject) => void;
}

export const CanvasObjectSvg: React.FC<ObjectRenderProps> = ({
  obj,
  allObjects,
  wireframeOutline = false,
  onPointerDown,
  onDoubleClick,
}) => {
  if (!obj.visible) return null;

  const blendStyle =
    obj.blendMode && obj.blendMode !== 'normal' ? obj.blendMode : undefined;

  const dash = getDashArray(obj.strokeStyle, obj.strokeWidth);
  const gradId = `grad_${obj.id}`;
  const patId = `pat_${obj.id}`;
  const shadowId = `shadow_${obj.id}`;
  const glowId = `glow_${obj.id}`;
  const fillPaint = obj.gradient?.enabled
    ? `url(#${gradId})`
    : obj.patternFill?.enabled
    ? `url(#${patId})`
    : obj.fill;
  const filterAttr = obj.shadow?.enabled
    ? `url(#${shadowId})`
    : obj.outerGlow?.enabled
    ? `url(#${glowId})`
    : undefined;

  if (
    obj.cad &&
    (obj.cad.kind === 'dimension' ||
      obj.cad.kind === 'angle' ||
      obj.cad.kind === 'centerMark' ||
      obj.cad.kind === 'leader' ||
      obj.cad.kind === 'multileader' ||
      Boolean(obj.cad.dimensionType))
  ) {
    const fallbackPts =
      obj.points && obj.points.length >= 2
        ? obj.points.map((p) => ({ x: obj.x + p.x, y: obj.y + p.y }))
        : [
            { x: obj.x, y: obj.y },
            { x: obj.x + obj.width, y: obj.y + obj.height },
          ];
    const geom = computeCadDimensionGeometry(obj.cad, fallbackPts);
    const dimStyle = obj.cad.style;
    const lineColor = obj.cad.detached
      ? '#d97706'
      : dimStyle?.lineColor || obj.stroke || '#0284c7';
    const textColor = obj.cad.detached
      ? '#b45309'
      : dimStyle?.textColor || '#0f172a';
    const lineWidth = Math.max(1, dimStyle?.lineWidth ?? obj.strokeWidth ?? 1.4);
    const dimDash = getDashArray(dimStyle?.lineStyle ?? obj.strokeStyle ?? 'solid', lineWidth);
    const labelText =
      obj.cad.isOverridden && obj.cad.overriddenText
        ? obj.cad.overriddenText
        : geom.label;
    const textHeight = Math.max(9, dimStyle?.textHeight ?? 11);
    const pillW = Math.max(36, labelText.length * (textHeight * 0.6) + 12);
    const pillH = textHeight + 6;
    const offsetLabelX = geom.labelPos.x + (obj.cad.textOffset?.x ?? 0);
    const offsetLabelY = geom.labelPos.y + (obj.cad.textOffset?.y ?? 0);

    return (
      <g
        data-object-id={obj.id}
        opacity={obj.opacity}
        onPointerDown={(e) => onPointerDown?.(e, obj)}
        onDoubleClick={(e) => onDoubleClick?.(e, obj)}
        style={{
          cursor: obj.locked ? 'not-allowed' : 'pointer',
          mixBlendMode: blendStyle,
        }}
      >
        <rect
          x={geom.bounds.x - 6}
          y={geom.bounds.y - 6}
          width={Math.max(24, geom.bounds.width + 12)}
          height={Math.max(24, geom.bounds.height + 12)}
          fill="transparent"
        />
        {geom.extLines.map((l, idx) => (
          <line
            key={`ext_${idx}`}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke={lineColor}
            strokeWidth={Math.max(0.8, lineWidth * 0.8)}
            strokeDasharray={dimDash}
            opacity={0.78}
          />
        ))}
        {geom.dimLines.map((l, idx) => (
          <line
            key={`dim_${idx}`}
            x1={l.x1}
            y1={l.y1}
            x2={l.x2}
            y2={l.y2}
            stroke={lineColor}
            strokeWidth={lineWidth}
            strokeDasharray={dimDash}
          />
        ))}
        {geom.arcPath && (
          <path
            d={geom.arcPath}
            fill="none"
            stroke={lineColor}
            strokeWidth={lineWidth}
            strokeDasharray={dimDash}
          />
        )}
        {geom.arrows.map((ar, idx) =>
          renderCadArrowShape(ar.x, ar.y, ar.angleRad, ar.style, lineColor, dimStyle?.arrowSize ?? 9, `ar_${idx}`)
        )}
        {labelText && (
          <g
            transform={`translate(${offsetLabelX}, ${offsetLabelY}) rotate(${geom.labelAngleDeg})`}
          >
            <rect
              x={-pillW / 2}
              y={-pillH / 2}
              width={pillW}
              height={pillH}
              rx={3}
              fill="#ffffff"
              fillOpacity={0.92}
              stroke={obj.cad.detached ? '#f59e0b' : '#cbd5e1'}
              strokeWidth={0.8}
            />
            <text
              x={0}
              y={textHeight * 0.34}
              textAnchor="middle"
              fontSize={textHeight}
              fontWeight={600}
              fill={textColor}
              fontFamily={dimStyle?.fontFamily || 'JetBrains Mono, monospace'}
            >
              {labelText}
            </text>
            {obj.cad.detached && (
              <text
                x={0}
                y={pillH / 2 + 9}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={700}
                fill="#d97706"
                fontFamily="JetBrains Mono, monospace"
              >
                DETACHED
              </text>
            )}
          </g>
        )}
      </g>
    );
  }

  if (obj.kind === 'connector') {
    const { start, end } = resolveConnectorEndpoints(obj, allObjects);
    const pts = computeConnectorPoints(obj, allObjects);
    const d = connectorPathD(obj, allObjects);

    let startAngle = Math.atan2(start.y - end.y, start.x - end.x);
    let endAngle = Math.atan2(end.y - start.y, end.x - start.x);
    if (pts.length >= 2) {
      // Find first non-zero segment for startAngle
      for (let i = 1; i < pts.length; i++) {
        const sdx = pts[i].x - pts[0].x;
        const sdy = pts[i].y - pts[0].y;
        if (Math.hypot(sdx, sdy) > 0.5) {
          startAngle = Math.atan2(-sdy, -sdx);
          break;
        }
      }
      // Find last non-zero segment for endAngle
      for (let i = pts.length - 2; i >= 0; i--) {
        const edx = pts[pts.length - 1].x - pts[i].x;
        const edy = pts[pts.length - 1].y - pts[i].y;
        if (Math.hypot(edx, edy) > 0.5) {
          endAngle = Math.atan2(edy, edx);
          break;
        }
      }
    }
    const midX = (start.x + end.x) / 2;
    const midY = (start.y + end.y) / 2;

    return (
      <g
        data-object-id={obj.id}
        opacity={obj.opacity}
        onPointerDown={(e) => onPointerDown?.(e, obj)}
        onDoubleClick={(e) => onDoubleClick?.(e, obj)}
        style={{
          cursor: obj.locked ? 'not-allowed' : 'pointer',
          mixBlendMode: blendStyle,
        }}
      >
        <path d={d} fill="none" stroke="transparent" strokeWidth={Math.max(14, obj.strokeWidth + 10)} />
        <path
          d={d}
          fill="none"
          stroke={obj.stroke}
          strokeWidth={obj.strokeWidth}
          strokeDasharray={dash}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {renderArrowMarker(obj.startHead, start.x, start.y, startAngle, obj.stroke, obj.strokeWidth)}
        {renderArrowMarker(obj.endHead, end.x, end.y, endAngle, obj.stroke, obj.strokeWidth)}
        {obj.connectorLabel && (
          <g transform={`translate(${midX}, ${midY - 8})`}>
            <rect
              x={-obj.connectorLabel.length * 3.4 - 6}
              y={-10}
              width={obj.connectorLabel.length * 6.8 + 12}
              height={18}
              rx={4}
              fill="#ffffff"
              stroke="#cbd5e1"
              strokeWidth={1}
            />
            <text
              x={0}
              y={3}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={600}
              fill="#0f172a"
              fontFamily="DM Sans"
            >
              {obj.connectorLabel}
            </text>
          </g>
        )}
      </g>
    );
  }

  const cv = obj.cropView;
  const baseObj: CanvasObject = cv
    ? { ...obj, width: cv.sourceWidth, height: cv.sourceHeight }
    : obj;
  const cropScaleX = cv ? obj.width / Math.max(1, cv.viewWidth) : 1;
  const cropScaleY = cv ? obj.height / Math.max(1, cv.viewHeight) : 1;
  const cropClipId = cv ? `clip_${obj.id}` : undefined;
  const cropInnerTransform = cv
    ? `translate(${-cv.offsetX * cropScaleX}, ${-cv.offsetY * cropScaleY}) scale(${cropScaleX}, ${cropScaleY})`
    : undefined;

  const cx = obj.width / 2;
  const cy = obj.height / 2;
  const flipTransform =
    baseObj.flipX || baseObj.flipY
      ? `translate(${baseObj.flipX ? baseObj.width : 0}, ${baseObj.flipY ? baseObj.height : 0}) scale(${baseObj.flipX ? -1 : 1}, ${baseObj.flipY ? -1 : 1})`
      : undefined;

  const skewTransform =
    (obj.skewX ?? 0) !== 0 || (obj.skewY ?? 0) !== 0
      ? ` skewX(${obj.skewX ?? 0}) skewY(${obj.skewY ?? 0})`
      : '';
  const transform = `translate(${obj.x}, ${obj.y}) rotate(${obj.rotation}, ${cx}, ${cy})${skewTransform}`;

  const renderShapeBody = (target: CanvasObject = baseObj) => {
    const { width: w, height: h, stroke, strokeWidth: sw } = target;
    if (target.svgPathD) {
      return (
        <path
          d={target.svgPathD}
          fill={fillPaint}
          fillRule={target.compoundPathRule || 'evenodd'}
          stroke={stroke}
          strokeWidth={sw}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      );
    }
    switch (obj.shapeVariant) {
      case 'rect':
      case 'square':
        return <rect x={0} y={0} width={w} height={h} fill={fillPaint} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
      case 'roundedRect':
        return <rect x={0} y={0} width={w} height={h} rx={obj.cornerRadius ?? 14} fill={fillPaint} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
      case 'circle':
      case 'ellipse':
        return <ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={fillPaint} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
      case 'triangle':
        return <polygon points={`${w / 2},0 ${w},${h} 0,${h}`} fill={fillPaint} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinejoin="round" />;
      case 'polygon':
        return <polygon points={buildPolygonPoints(w, h, obj.polygonSides ?? 6)} fill={fillPaint} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinejoin="round" />;
      case 'star':
        return <polygon points={buildStarPoints(w, h, obj.starPoints ?? 5)} fill={fillPaint} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinejoin="round" />;
      case 'line':
        return <line x1={0} y1={h / 2} x2={w} y2={h / 2} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" />;
      case 'arrow':
        return (
          <>
            <line x1={0} y1={h / 2} x2={w - 8} y2={h / 2} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" />
            {renderArrowMarker('triangle', w, h / 2, 0, stroke, sw)}
          </>
        );
      case 'doubleArrow':
        return (
          <>
            <line x1={8} y1={h / 2} x2={w - 8} y2={h / 2} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" />
            {renderArrowMarker('triangle', 0, h / 2, Math.PI, stroke, sw)}
            {renderArrowMarker('triangle', w, h / 2, 0, stroke, sw)}
          </>
        );
      case 'curvedLine':
        return (
          <path
            d={`M 0 ${h} Q ${w * 0.5} ${-h * 0.4} ${w} ${h * 0.3}`}
            fill="none"
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinecap="round"
          />
        );
      case 'arc':
        return (
          <path
            d={`M 0 ${h} A ${w / 2} ${h} 0 0 1 ${w} ${h}`}
            fill={fillPaint === 'none' ? 'none' : fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinecap="round"
          />
        );
      case 'diamond':
        return (
          <polygon
            points={`${w / 2},0 ${w},${h / 2} ${w / 2},${h} 0,${h / 2}`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'pentagon':
        return (
          <polygon
            points={buildPolygonPoints(w, h, 5)}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'hexagon':
        return (
          <polygon
            points={buildPolygonPoints(w, h, 6)}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'octagon':
        return (
          <polygon
            points={buildPolygonPoints(w, h, 8)}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'parallelogram':
        return (
          <polygon
            points={`${w * 0.18},0 ${w},0 ${w * 0.82},${h} 0,${h}`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'trapezoid':
        return (
          <polygon
            points={`${w * 0.2},0 ${w * 0.8},0 ${w},${h} 0,${h}`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'cross':
        return (
          <polygon
            points={`${w * 0.34},0 ${w * 0.66},0 ${w * 0.66},${h * 0.34} ${w},${h * 0.34} ${w},${h * 0.66} ${w * 0.66},${h * 0.66} ${w * 0.66},${h} ${w * 0.34},${h} ${w * 0.34},${h * 0.66} 0,${h * 0.66} 0,${h * 0.34} ${w * 0.34},${h * 0.34}`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'heart':
        return (
          <path
            d={`M ${w / 2} ${h * 0.88} C ${w * 0.12} ${h * 0.64} 0 ${h * 0.38} 0 ${h * 0.25} A ${w * 0.25} ${h * 0.25} 0 0 1 ${w / 2} ${h * 0.24} A ${w * 0.25} ${h * 0.25} 0 0 1 ${w} ${h * 0.25} C ${w} ${h * 0.38} ${w * 0.88} ${h * 0.64} ${w / 2} ${h * 0.88} Z`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'cloudShape':
        return (
          <path
            d={`M ${w * 0.24} ${h * 0.82} H ${w * 0.78} C ${w * 0.92} ${h * 0.82} ${w * 0.96} ${h * 0.56} ${w * 0.84} ${h * 0.45} C ${w * 0.86} ${h * 0.2} ${w * 0.64} ${h * 0.1} ${w * 0.48} ${h * 0.23} C ${w * 0.34} ${h * 0.1} ${w * 0.14} ${h * 0.22} ${w * 0.16} ${h * 0.46} C ${w * 0.04} ${h * 0.54} ${w * 0.08} ${h * 0.82} ${w * 0.24} ${h * 0.82} Z`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'speechBubble':
        return (
          <path
            d={`M 12 0 H ${w - 12} Q ${w} 0 ${w} 12 V ${h * 0.72} Q ${w} ${h * 0.72 + 12} ${w - 12} ${h * 0.72 + 12} H ${w * 0.38} L ${w * 0.22} ${h} L ${w * 0.25} ${h * 0.72 + 12} H 12 Q 0 ${h * 0.72 + 12} 0 ${h * 0.72} V 12 Q 0 0 12 0 Z`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'badge':
        return (
          <polygon
            points={`0,0 ${w},0 ${w * 0.92},${h / 2} ${w},${h} 0,${h} ${w * 0.08},${h / 2}`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'pill':
        return (
          <rect
            x={0}
            y={0}
            width={w}
            height={h}
            rx={Math.min(w, h) / 2}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
          />
        );
      case 'burst':
        return (
          <polygon
            points={buildStarPoints(w, h, 12, 0.72)}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'blockArrowRight':
        return (
          <polygon
            points={`0,${h * 0.26} ${w * 0.62},${h * 0.26} ${w * 0.62},0 ${w},${h * 0.5} ${w * 0.62},${h} ${w * 0.62},${h * 0.74} 0,${h * 0.74}`}
            fill={fillPaint}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            strokeLinejoin="round"
          />
        );
      case 'frame':
        return (
          <>
            <rect
              x={0}
              y={0}
              width={w}
              height={h}
              rx={10}
              fill={fillPaint}
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
            <rect
              x={10}
              y={10}
              width={Math.max(8, w - 20)}
              height={Math.max(8, h - 20)}
              rx={6}
              fill="none"
              stroke={stroke}
              strokeWidth={Math.max(1, sw * 0.75)}
              strokeDasharray="4 3"
            />
          </>
        );
      default:
        return <rect x={0} y={0} width={w} height={h} fill={fillPaint} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />;
    }
  };

  const renderFreehandOrPath = () => {
    if (obj.svgPathD) {
      return (
        <path
          d={obj.svgPathD}
          fill={fillPaint}
          fillRule={obj.compoundPathRule || 'evenodd'}
          stroke={obj.stroke}
          strokeWidth={obj.strokeWidth}
          strokeDasharray={dash}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    }

    const pts = obj.points ?? [];
    if (pts.length === 0) return null;

    if (obj.brushKind === 'pixelBrush') {
      const pxSize = Math.max(4, Math.round(obj.strokeWidth));
      return (
        <g>
          {pts.map((p, i) => {
            const gx = Math.round(p.x / pxSize) * pxSize;
            const gy = Math.round(p.y / pxSize) * pxSize;
            return (
              <rect
                key={i}
                x={gx - pxSize / 2}
                y={gy - pxSize / 2}
                width={pxSize}
                height={pxSize}
                fill={obj.stroke}
              />
            );
          })}
        </g>
      );
    }

    if (obj.brushKind === 'airbrush') {
      return (
        <g>
          {pts.map((p, i) => (
            <React.Fragment key={i}>
              <circle cx={p.x} cy={p.y} r={obj.strokeWidth * 0.75} fill={obj.stroke} opacity={0.28} />
              <circle cx={p.x + ((i % 3) - 1) * obj.strokeWidth * 0.4} cy={p.y + (((i + 1) % 3) - 1) * obj.strokeWidth * 0.4} r={obj.strokeWidth * 0.35} fill={obj.stroke} opacity={0.4} />
            </React.Fragment>
          ))}
        </g>
      );
    }

    if (obj.brushKind === 'calligraphy') {
      const nib = Math.max(4, obj.strokeWidth * 1.4);
      const d = buildSmoothSvgPath(pts, false);
      return (
        <g>
          <path
            d={d}
            fill="none"
            stroke={obj.stroke}
            strokeWidth={nib}
            strokeLinecap="butt"
            strokeLinejoin="round"
          />
          <path
            d={buildSmoothSvgPath(pts.map((p) => ({ x: p.x + 2, y: p.y - 2 })), false)}
            fill="none"
            stroke={obj.stroke}
            strokeWidth={Math.max(1.5, nib * 0.45)}
            strokeLinecap="round"
          />
        </g>
      );
    }

    const d = pointsToSvgPathD(pts, Boolean(obj.closed), Boolean(obj.smoothBezier));
    if (obj.brushKind === 'smudge' || obj.brushKind === 'blurBrush') {
      return (
        <path
          d={d}
          fill="none"
          stroke={obj.stroke}
          strokeWidth={Math.max(8, obj.strokeWidth * 2)}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={obj.brushKind === 'smudge' ? 0.38 : 0.25}
          style={{ filter: obj.brushKind === 'blurBrush' ? 'blur(4px)' : 'blur(2px)' }}
        />
      );
    }

    if (obj.brushKind === 'gradientBrush') {
      return (
        <g>
          <defs>
            <linearGradient id={`gbrush_${obj.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={obj.stroke} />
              <stop offset="100%" stopColor={obj.gradient?.endColor || '#7c3aed'} />
            </linearGradient>
          </defs>
          <path
            d={d}
            fill="none"
            stroke={`url(#gbrush_${obj.id})`}
            strokeWidth={Math.max(4, obj.strokeWidth * 1.3)}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      );
    }

    const sw =
      obj.brushKind === 'highlighter'
        ? Math.max(12, obj.strokeWidth * 2.5)
        : obj.brushKind === 'marker'
        ? Math.max(6, obj.strokeWidth * 1.6)
        : obj.strokeWidth;
    const lineCap = obj.strokeCap ?? (obj.brushKind === 'marker' ? 'square' : 'round');
    const lineJoin = obj.strokeJoin ?? 'round';

    return (
      <g>
        {obj.extraFills?.map((ef, idx) =>
          obj.closed ? (
            <path key={`ef_${idx}`} d={d} fill={ef} stroke="none" opacity={0.85} />
          ) : null
        )}
        <path
          d={d}
          fill={obj.closed ? fillPaint : 'none'}
          stroke={obj.stroke}
          strokeWidth={sw}
          strokeDasharray={dash}
          strokeLinecap={lineCap}
          strokeLinejoin={lineJoin}
          opacity={obj.brushKind === 'highlighter' ? 0.38 : 1}
        />
        {obj.extraStrokes?.map((es, idx) => (
          <path
            key={`es_${idx}`}
            d={d}
            fill="none"
            stroke={es.color}
            strokeWidth={es.width}
            strokeDasharray={getDashArray(es.style, es.width)}
            strokeLinecap={lineCap}
            strokeLinejoin={lineJoin}
          />
        ))}
      </g>
    );
  };

  const renderTextBlock = (target: CanvasObject = baseObj) => {
    const t = target.text;
    if (!t) return null;
    const transformedContent =
      t.textTransform === 'uppercase'
        ? t.content.toUpperCase()
        : t.textTransform === 'lowercase'
        ? t.content.toLowerCase()
        : t.textTransform === 'capitalize'
        ? t.content.replace(/\b\w/g, (ch) => ch.toUpperCase())
        : t.content;
    const rawLines = transformedContent.split('\n');
    const lines = t.bulleted ? rawLines.map((l) => (l.startsWith('• ') ? l : `• ${l}`)) : rawLines;
    const anchor = t.align === 'left' ? 'start' : t.align === 'right' ? 'end' : 'middle';
    const xPos = t.align === 'left' ? 10 : t.align === 'right' ? target.width - 10 : target.width / 2;
    const textDeco = [
      t.underline || target.symbolId === 'er_pk_attribute' ? 'underline' : '',
      t.strikethrough ? 'line-through' : '',
    ]
      .filter(Boolean)
      .join(' ');

    // For UML/ER structured tables, header handles title
    if (
      target.symbolId === 'er_table_crowsfoot' ||
      target.symbolId === 'uml_class' ||
      target.symbolId === 'uml_interface' ||
      target.symbolId === 'algo_pseudocode'
    ) {
      return null;
    }

    // Place symbol label cleanly at bottom if electrical or icon
    const isBottomLabel =
      target.kind === 'symbol' &&
      (target.symbolId?.startsWith('net_') ||
        target.symbolId === 'uml_actor' ||
        target.symbolId === 'uml_lifeline');

    const lineMult = t.lineHeight ?? 1.3;
    const startY = isBottomLabel
      ? target.symbolId === 'uml_lifeline'
        ? 23
        : target.height - 6
      : target.height / 2 - ((lines.length - 1) * t.fontSize * lineMult) / 2 + t.fontSize * 0.35;

    const textPathId = `txtpath_${target.id}`;
    const textGradId = `txtgrad_${target.id}`;
    const textShadowId = `txtshadow_${target.id}`;
    const textFill = t.gradientText?.enabled ? `url(#${textGradId})` : t.color;
    const pathMode = t.textOnPath ?? 'none';
    const curveD =
      pathMode === 'arcUp'
        ? `M 4 ${target.height * 0.72} Q ${target.width / 2} ${-target.height * 0.25} ${target.width - 4} ${target.height * 0.72}`
        : pathMode === 'arcDown'
        ? `M 4 ${target.height * 0.28} Q ${target.width / 2} ${target.height * 1.25} ${target.width - 4} ${target.height * 0.28}`
        : pathMode === 'wave'
        ? `M 4 ${target.height / 2} Q ${target.width * 0.25} ${target.height * 0.1} ${target.width / 2} ${target.height / 2} T ${target.width - 4} ${target.height / 2}`
        : '';

    return (
      <g>
        <defs>
          {t.gradientText?.enabled && (
            <linearGradient
              id={textGradId}
              gradientTransform={`rotate(${t.gradientText.angle ?? 45})`}
            >
              <stop offset="0%" stopColor={t.gradientText.startColor} />
              <stop offset="100%" stopColor={t.gradientText.endColor} />
            </linearGradient>
          )}
          {t.textShadow?.enabled && (
            <filter id={textShadowId} x="-25%" y="-25%" width="150%" height="150%">
              <feDropShadow
                dx={t.textShadow.offsetX ?? 1}
                dy={t.textShadow.offsetY ?? 2}
                stdDeviation={t.textShadow.blur ?? 3}
                floodColor={t.textShadow.color ?? 'rgba(15, 23, 42, 0.35)'}
              />
            </filter>
          )}
          {pathMode !== 'none' && <path id={textPathId} d={curveD} fill="none" />}
        </defs>
        {target.kind === 'text' && (t.boxBorder || t.backgroundColor !== 'transparent') && (
          <rect
            x={0}
            y={0}
            width={target.width}
            height={target.height}
            rx={6}
            fill={t.backgroundColor === 'transparent' ? 'none' : t.backgroundColor}
            stroke={t.boxBorder ? target.stroke : 'none'}
            strokeWidth={t.boxBorder ? target.strokeWidth : 0}
          />
        )}
        {pathMode !== 'none' ? (
          <text
            fill={textFill}
            fontFamily={
              t.fontFamily.includes(',')
                ? t.fontFamily
                : `'${t.fontFamily}', system-ui, -apple-system, sans-serif`
            }
            fontSize={t.fontSize}
            fontWeight={t.fontWeight ?? (t.bold ? 700 : 400)}
            fontStyle={t.italic ? 'italic' : 'normal'}
            letterSpacing={t.letterSpacing ? `${t.letterSpacing}px` : undefined}
            stroke={t.outlineWidth && t.outlineWidth > 0 ? t.outlineColor || '#ffffff' : undefined}
            strokeWidth={t.outlineWidth && t.outlineWidth > 0 ? t.outlineWidth : undefined}
            paintOrder="stroke"
            filter={t.textShadow?.enabled ? `url(#${textShadowId})` : undefined}
          >
            <textPath href={`#${textPathId}`} startOffset="50%" textAnchor="middle">
              {lines.join(' ')}
            </textPath>
          </text>
        ) : (
          <text
            x={xPos}
            y={t.verticalText ? 14 : startY}
            textAnchor={t.verticalText ? 'start' : anchor}
            fill={textFill}
            fontFamily={
              t.fontFamily.includes(',')
                ? t.fontFamily
                : `'${t.fontFamily}', system-ui, -apple-system, sans-serif`
            }
            fontSize={t.fontSize}
            fontWeight={t.fontWeight ?? (t.bold ? 700 : 400)}
            fontStyle={t.italic ? 'italic' : 'normal'}
            letterSpacing={t.letterSpacing ? `${t.letterSpacing}px` : undefined}
            stroke={t.outlineWidth && t.outlineWidth > 0 ? t.outlineColor || '#ffffff' : undefined}
            strokeWidth={t.outlineWidth && t.outlineWidth > 0 ? t.outlineWidth : undefined}
            paintOrder="stroke"
            filter={t.textShadow?.enabled ? `url(#${textShadowId})` : undefined}
            style={t.verticalText ? { writingMode: 'vertical-rl' } : undefined}
            textDecoration={textDeco || undefined}
          >
            {lines.map((line, idx) => (
              <tspan
                key={idx}
                x={t.verticalText ? undefined : xPos}
                dy={
                  idx === 0 || t.verticalText
                    ? 0
                    : t.fontSize * lineMult + (t.paragraphSpacing ?? 0)
                }
              >
                {line}
              </tspan>
            ))}
          </text>
        )}
        {target.diagram?.subtitle && (
          <text
            x={target.width / 2}
            y={startY + lines.length * t.fontSize * 1.2 + 2}
            textAnchor="middle"
            fontSize={10.5}
            fill="#64748b"
            fontFamily="'DM Sans', system-ui, -apple-system, sans-serif"
          >
            {target.diagram.subtitle}
          </text>
        )}
      </g>
    );
  };

  const renderElectricalLabels = (target: CanvasObject = baseObj) => {
    if (!target.electrical) return null;
    const { refDes, value, voltage, current } = target.electrical;
    const showVolt = voltage && (!value || !value.includes(voltage));
    const meta = [value, showVolt ? voltage : '', current].filter(Boolean).join(' · ');
    const isVertPort = target.symbolId === 'elec_ground' || target.symbolId === 'elec_dc_supply' || target.symbolId === 'elec_ac_source';
    return (
      <g pointerEvents="none">
        {refDes && (
          <text
            x={isVertPort ? target.width + 6 : target.width / 2}
            y={isVertPort ? target.height * 0.42 : -6}
            textAnchor={isVertPort ? 'start' : 'middle'}
            fontSize={11}
            fontWeight={700}
            fill="#1d4ed8"
            fontFamily="JetBrains Mono"
          >
            {refDes}
          </text>
        )}
        {meta && (
          <text
            x={isVertPort ? target.width + 6 : target.width / 2}
            y={isVertPort ? target.height * 0.64 : target.height + 14}
            textAnchor={isVertPort ? 'start' : 'middle'}
            fontSize={10.5}
            fontWeight={500}
            fill="#334155"
            fontFamily="JetBrains Mono"
          >
            {meta}
          </text>
        )}
      </g>
    );
  };

  return (
    <g
      data-object-id={obj.id}
      transform={transform}
      opacity={obj.opacity}
      filter={filterAttr}
      onPointerDown={(e) => onPointerDown?.(e, obj)}
      onDoubleClick={(e) => onDoubleClick?.(e, obj)}
      style={{
        cursor: obj.locked ? 'not-allowed' : 'move',
        mixBlendMode: blendStyle,
      }}
    >
      <defs>
        {cropClipId && (
          <clipPath id={cropClipId}>
            <rect x={0} y={0} width={obj.width} height={obj.height} />
          </clipPath>
        )}
        {obj.gradient?.enabled && (
          obj.gradient.type === 'radial' ? (
            <radialGradient id={gradId} cx="50%" cy="50%" r="65%">
              <stop offset="0%" stopColor={obj.gradient.startColor} />
              <stop offset="100%" stopColor={obj.gradient.endColor} />
            </radialGradient>
          ) : (
            <linearGradient
              id={gradId}
              gradientTransform={`rotate(${obj.gradient.angle ?? 45})`}
            >
              <stop offset="0%" stopColor={obj.gradient.startColor} />
              <stop offset="100%" stopColor={obj.gradient.endColor} />
            </linearGradient>
          )
        )}
        {obj.patternFill?.enabled && (() => {
          const sp = Math.max(4, obj.patternFill.spacing ?? 10);
          const pColor = obj.patternFill.color || '#334155';
          const bgColor = obj.patternFill.backgroundColor || 'transparent';
          return (
            <pattern id={patId} width={sp} height={sp} patternUnits="userSpaceOnUse">
              {bgColor !== 'transparent' && <rect width={sp} height={sp} fill={bgColor} />}
              {obj.patternFill.pattern === 'stripes' && (
                <path d={`M 0 ${sp} L ${sp} 0`} stroke={pColor} strokeWidth={1.5} opacity={obj.patternFill.opacity ?? 0.75} />
              )}
              {obj.patternFill.pattern === 'dots' && (
                <circle cx={sp / 2} cy={sp / 2} r={Math.max(1.2, sp * 0.18)} fill={pColor} opacity={obj.patternFill.opacity ?? 0.75} />
              )}
              {obj.patternFill.pattern === 'grid' && (
                <path d={`M ${sp} 0 L 0 0 0 ${sp}`} fill="none" stroke={pColor} strokeWidth={1} opacity={obj.patternFill.opacity ?? 0.75} />
              )}
              {obj.patternFill.pattern === 'crosshatch' && (
                <path d={`M 0 ${sp} L ${sp} 0 M 0 0 L ${sp} ${sp}`} stroke={pColor} strokeWidth={1.1} opacity={obj.patternFill.opacity ?? 0.75} />
              )}
            </pattern>
          );
        })()}
        {obj.shadow?.enabled && (
          <filter id={shadowId} x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow
              dx={obj.shadow.offsetX ?? 0}
              dy={obj.shadow.offsetY ?? 4}
              stdDeviation={obj.shadow.blur ?? 6}
              floodColor={obj.shadow.color ?? 'rgba(15, 23, 42, 0.22)'}
            />
          </filter>
        )}
        {obj.outerGlow?.enabled && (
          <filter id={glowId} x="-35%" y="-35%" width="170%" height="170%">
            <feDropShadow
              dx={0}
              dy={0}
              stdDeviation={obj.outerGlow.blur ?? 8}
              floodColor={obj.outerGlow.color ?? '#38bdf8'}
            />
          </filter>
        )}
      </defs>

      <g clipPath={cropClipId ? `url(#${cropClipId})` : undefined}>
        <g transform={cropInnerTransform}>
          <g transform={flipTransform}>
            {baseObj.kind === 'shape' && renderShapeBody(baseObj)}
            {(baseObj.kind === 'freehand' || baseObj.kind === 'path') && renderFreehandOrPath()}
            {baseObj.kind === 'symbol' && renderSymbolGraphic(baseObj)}
            {baseObj.kind === 'blur' && (
              <g>
                <defs>
                  <pattern id={`blurpat_${obj.id}`} width="12" height="12" patternUnits="userSpaceOnUse">
                    <rect width="6" height="6" fill="rgba(148,163,184,0.65)" />
                    <rect x="6" width="6" height="6" fill="rgba(203,213,225,0.75)" />
                    <rect y="6" width="6" height="6" fill="rgba(226,232,240,0.75)" />
                    <rect x="6" y="6" width="6" height="6" fill="rgba(100,116,139,0.6)" />
                  </pattern>
                </defs>
                <rect
                  x={0}
                  y={0}
                  width={baseObj.width}
                  height={baseObj.height}
                  rx={4}
                  fill={`url(#blurpat_${obj.id})`}
                  stroke={baseObj.stroke || '#94a3b8'}
                  strokeWidth={baseObj.strokeWidth || 1}
                  style={{ backdropFilter: 'blur(10px)' }}
                />
              </g>
            )}
            {baseObj.kind === 'image' && baseObj.imageDataUrl && (() => {
              const adj = baseObj.imageAdjustments;
              const maskPath =
                adj?.maskShape && adj.maskShape !== 'none'
                  ? getMaskClipPathD(adj.maskShape, baseObj.width, baseObj.height)
                  : null;
              const roundedR = adj?.roundedCorners ?? 0;
              const maskId = maskPath || roundedR > 0 ? `imgmask_${obj.id}` : undefined;
              const cssFilter = buildCssFilterFromAdjustments(adj);
              const vig = adj?.vignette ?? 0;
              const gOverlay = adj?.gradientOverlay;
              const cOverlay = adj?.colorOverlay;
              const straighten = adj?.straightenAngle ?? 0;
              const imgBlend = adj?.blendMode && adj.blendMode !== 'normal' ? adj.blendMode : undefined;

              return (
                <g
                  style={imgBlend ? { mixBlendMode: imgBlend } : undefined}
                  filter={adj?.outerGlow?.enabled ? `url(#imgglow_${obj.id})` : undefined}
                >
                  <defs>
                    {maskId && (
                      <clipPath id={maskId}>
                        {maskPath ? (
                          <path d={maskPath} />
                        ) : (
                          <rect x={0} y={0} width={baseObj.width} height={baseObj.height} rx={roundedR} />
                        )}
                      </clipPath>
                    )}
                    {adj?.outerGlow?.enabled && (
                      <filter id={`imgglow_${obj.id}`} x="-30%" y="-30%" width="160%" height="160%">
                        <feDropShadow
                          dx={0}
                          dy={0}
                          stdDeviation={adj.outerGlow.blur ?? 10}
                          floodColor={adj.outerGlow.color ?? '#38bdf8'}
                        />
                      </filter>
                    )}
                    {gOverlay?.enabled && (
                      <linearGradient
                        id={`imggrad_${obj.id}`}
                        gradientTransform={`rotate(${gOverlay.angle ?? 45})`}
                      >
                        <stop offset="0%" stopColor={gOverlay.startColor} />
                        <stop offset="100%" stopColor={gOverlay.endColor} />
                      </linearGradient>
                    )}
                    {vig > 0 && (
                      <radialGradient id={`imgvig_${obj.id}`} cx="50%" cy="50%" r="65%">
                        <stop offset="45%" stopColor="rgba(0,0,0,0)" />
                        <stop offset="100%" stopColor={`rgba(0,0,0,${Math.min(0.85, vig / 110)})`} />
                      </radialGradient>
                    )}
                  </defs>
                  <g clipPath={maskId ? `url(#${maskId})` : undefined}>
                    <image
                      href={baseObj.imageDataUrl}
                      x={0}
                      y={0}
                      width={baseObj.width}
                      height={baseObj.height}
                      preserveAspectRatio="none"
                      transform={
                        straighten
                          ? `rotate(${straighten}, ${baseObj.width / 2}, ${baseObj.height / 2})`
                          : undefined
                      }
                      style={cssFilter ? { filter: cssFilter } : undefined}
                    />
                    {cOverlay?.enabled && (
                      <rect
                        x={0}
                        y={0}
                        width={baseObj.width}
                        height={baseObj.height}
                        fill={cOverlay.color}
                        opacity={cOverlay.opacity ?? 0.35}
                        pointerEvents="none"
                      />
                    )}
                    {gOverlay?.enabled && (
                      <rect
                        x={0}
                        y={0}
                        width={baseObj.width}
                        height={baseObj.height}
                        fill={`url(#imggrad_${obj.id})`}
                        opacity={gOverlay.opacity ?? 0.35}
                        pointerEvents="none"
                      />
                    )}
                    {vig > 0 && (
                      <rect
                        x={0}
                        y={0}
                        width={baseObj.width}
                        height={baseObj.height}
                        fill={`url(#imgvig_${obj.id})`}
                        pointerEvents="none"
                      />
                    )}
                    {adj?.innerShadow?.enabled && (
                      <rect
                        x={0}
                        y={0}
                        width={baseObj.width}
                        height={baseObj.height}
                        rx={roundedR}
                        fill="none"
                        stroke={adj.innerShadow.color}
                        strokeWidth={Math.max(4, adj.innerShadow.blur)}
                        opacity={0.45}
                        pointerEvents="none"
                      />
                    )}
                  </g>
                </g>
              );
            })()}
            {baseObj.kind === 'group' && baseObj.children?.map((child) => (
              <CanvasObjectSvg
                key={child.id}
                obj={child}
                allObjects={allObjects}
                wireframeOutline={wireframeOutline}
              />
            ))}
          </g>

          {renderTextBlock(baseObj)}
          {renderElectricalLabels(baseObj)}
          {baseObj.cad?.annotation && (
            <g pointerEvents="none">
              <rect
                x={Math.max(4, baseObj.width / 2 - 42)}
                y={-22}
                width={84}
                height={18}
                rx={4}
                fill="#0f172a"
                opacity={0.86}
              />
              <text
                x={baseObj.width / 2}
                y={-10}
                textAnchor="middle"
                fontSize={10}
                fontWeight={600}
                fill="#f8fafc"
                fontFamily="JetBrains Mono"
              >
                {baseObj.cad.annotation}
              </text>
            </g>
          )}
        </g>
      </g>
      {wireframeOutline && (
        <rect
          data-ui-overlay="true"
          data-outline-overlay="true"
          x={0}
          y={0}
          width={obj.width}
          height={obj.height}
          fill="none"
          stroke="#38bdf8"
          strokeWidth={1.2}
          strokeDasharray="3 2"
          pointerEvents="none"
        />
      )}
    </g>
  );
};

export const SymbolPreviewThumb: React.FC<{ def: SymbolDefinition }> = ({ def }) => {
  const previewObj = React.useMemo(() => {
    const inst = instantiateSymbol(def, def.defaultWidth / 2, def.defaultHeight / 2, 'preview');
    inst.x = 0;
    inst.y = 0;
    return inst;
  }, [def]);

  const pad = 12;
  const vbW = Math.max(40, def.defaultWidth + pad * 2);
  const vbH = Math.max(40, def.defaultHeight + pad * 2);

  return (
    <svg
      viewBox={`${-pad} ${-pad} ${vbW} ${vbH}`}
      className="w-10 h-10 shrink-0 pointer-events-none"
    >
      <CanvasObjectSvg obj={previewObj} allObjects={[]} />
    </svg>
  );
};
