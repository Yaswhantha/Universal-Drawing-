export type ThemeMode = 'light' | 'dark';

export type AccentTheme = 'cobalt' | 'blueprint' | 'emerald' | 'amber';

export type StudioModuleId =
  | 'drawing'
  | 'vector'
  | 'design'
  | 'image_edit'
  | 'custom_shape'
  | 'cad'
  | 'diagrams'
  | 'ai_assistant'
  | 'document_layout'
  | 'templates'
  | 'projects'
  | 'export';

export type ToolType =
  | 'select'
  | 'rectSelect'
  | 'ellipseSelect'
  | 'lasso'
  | 'magicSelect'
  | 'hand'
  | 'crop'
  // Vector Anchor & Path Editing
  | 'editPath'
  | 'addAnchor'
  | 'removeAnchor'
  | 'convertAnchor'
  | 'knife'
  | 'scissors'
  | 'pathEraser'
  | 'eyedropper'
  | 'shapeBuilder'
  | 'widthTool'
  // Basic Shapes
  | 'rect'
  | 'roundedRect'
  | 'square'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'polygon'
  | 'star'
  | 'line'
  | 'arrow'
  | 'doubleArrow'
  | 'curvedLine'
  | 'arc'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'parallelogram'
  | 'trapezoid'
  | 'cross'
  | 'heart'
  | 'cloudShape'
  | 'speechBubble'
  | 'badge'
  | 'pill'
  | 'burst'
  | 'blockArrowRight'
  | 'frame'
  | 'freeformPolygon'
  | 'bezier'
  // Brushes & Freehand & Image Painting / Retouching
  | 'pencil'
  | 'pen'
  | 'brush'
  | 'marker'
  | 'highlighter'
  | 'calligraphy'
  | 'airbrush'
  | 'pixelBrush'
  | 'smudge'
  | 'blurBrush'
  | 'gradientBrush'
  | 'eraser'
  | 'retouchClone'
  | 'retouchHeal'
  | 'retouchDodge'
  | 'retouchBurn'
  // Text & Wiring & Redaction
  | 'text'
  | 'connector'
  | 'wire'
  | 'blur'
  // CAD Tools
  | 'cadLine'
  | 'cadConstruction'
  | 'cadCenterLine'
  | 'cadParallel'
  | 'cadPerpendicular'
  | 'cadDimension'
  | 'cadLinear'
  | 'cadHorizontal'
  | 'cadVertical'
  | 'cadAligned'
  | 'cadAngular'
  | 'cadRadius'
  | 'cadDiameter'
  | 'cadArcLength'
  | 'cadOrdinate'
  | 'cadBaseline'
  | 'cadContinuous'
  | 'cadLeader'
  | 'cadMultileader'
  | 'cadCenterMark'
  | 'cadAngle'
  | 'cadCircle'
  | 'cadArc'
  | 'cadEllipse'
  | 'cadPolygon'
  | 'cadSpline'
  | 'cadRay'
  | 'cadPoint'
  | 'cadOffset'
  | 'cadTrim'
  | 'cadExtend'
  | 'cadFillet'
  | 'cadChamfer'
  | 'cadMirror'
  | 'cadHatch'
  // Symbol placement mode
  | 'symbol';

export type StrokeStyle = 'solid' | 'dashed' | 'dotted';
export type StrokeCap = 'butt' | 'round' | 'square';
export type StrokeJoin = 'miter' | 'round' | 'bevel';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion';

export type ReferenceAnchor = 'nw' | 'n' | 'ne' | 'w' | 'c' | 'e' | 'sw' | 's' | 'se';

export type BrushKind =
  | 'pencil'
  | 'pen'
  | 'brush'
  | 'marker'
  | 'highlighter'
  | 'calligraphy'
  | 'airbrush'
  | 'pixelBrush'
  | 'smudge'
  | 'blurBrush'
  | 'gradientBrush';

export interface CustomBrushPreset {
  id: string;
  name: string;
  baseKind: BrushKind;
  size: number;
  opacity: number;
  color: string;
  hardness: number;
  spacing: number;
}

export type ArrowHeadType =
  | 'none'
  | 'triangle'
  | 'open'
  | 'diamond'
  | 'circle'
  | 'crow_one'
  | 'crow_many'
  | 'crow_zero_many'
  | 'crow_one_many';

export type ConnectorRouting = 'straight' | 'orthogonal' | 'curved';

export type ObjectKind =
  | 'shape'
  | 'path'
  | 'freehand'
  | 'text'
  | 'connector'
  | 'symbol'
  | 'image'
  | 'blur'
  | 'group';

export type ShapeVariant =
  | 'rect'
  | 'roundedRect'
  | 'square'
  | 'circle'
  | 'ellipse'
  | 'triangle'
  | 'polygon'
  | 'star'
  | 'line'
  | 'arrow'
  | 'doubleArrow'
  | 'curvedLine'
  | 'arc'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'octagon'
  | 'parallelogram'
  | 'trapezoid'
  | 'cross'
  | 'heart'
  | 'cloudShape'
  | 'speechBubble'
  | 'badge'
  | 'pill'
  | 'burst'
  | 'blockArrowRight'
  | 'frame';

export type AnchorNodeType = 'corner' | 'smooth' | 'symmetric';

export interface Point2D {
  x: number;
  y: number;
  pressure?: number;
  smooth?: boolean;
  nodeType?: AnchorNodeType;
  handleIn?: { x: number; y: number };
  handleOut?: { x: number; y: number };
}

export interface GradientFill {
  enabled: boolean;
  type?: 'linear' | 'radial';
  startColor: string;
  endColor: string;
  midColor?: string;
  angle: number;
}

export interface PatternFill {
  enabled: boolean;
  pattern: 'stripes' | 'dots' | 'grid' | 'crosshatch';
  color: string;
  backgroundColor?: string;
  spacing?: number;
  opacity?: number;
}

export interface ShadowStyle {
  enabled: boolean;
  color: string;
  blur: number;
  offsetX: number;
  offsetY: number;
}

export type TextPathMode = 'none' | 'arcUp' | 'arcDown' | 'wave';

export type TextTransformMode = 'none' | 'uppercase' | 'lowercase' | 'capitalize';

export interface TextProperties {
  content: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough?: boolean;
  align: 'left' | 'center' | 'right';
  color: string;
  backgroundColor: string;
  bulleted: boolean;
  boxBorder: boolean;
  letterSpacing?: number;
  lineHeight?: number;
  paragraphSpacing?: number;
  textTransform?: TextTransformMode;
  verticalText?: boolean;
  textOnPath?: TextPathMode;
  outlineColor?: string;
  outlineWidth?: number;
  textShadow?: ShadowStyle;
  gradientText?: GradientFill;
}

export interface ElectricalMetadata {
  refDes?: string;
  value?: string;
  voltage?: string;
  current?: string;
  pinCount?: number;
}

export interface DiagramMetadata {
  subtitle?: string;
  attributes?: string[];
  methods?: string[];
  primaryKey?: string;
  foreignKey?: string;
  cardinality?: string;
}

export type CadKind =
  | 'line'
  | 'dimension'
  | 'angle'
  | 'circle'
  | 'arc'
  | 'ellipse'
  | 'polygon'
  | 'spline'
  | 'ray'
  | 'point'
  | 'construction'
  | 'centerLine'
  | 'centerMark'
  | 'leader'
  | 'multileader'
  | 'hatch'
  | 'parallel'
  | 'perpendicular'
  | 'block';

export type CadDimensionType =
  | 'linear'
  | 'horizontal'
  | 'vertical'
  | 'aligned'
  | 'angular'
  | 'radius'
  | 'diameter'
  | 'arcLength'
  | 'ordinate'
  | 'baseline'
  | 'continuous'
  | 'leader'
  | 'multileader'
  | 'centerline'
  | 'centerMark';

export type CadArrowStyle = 'filled' | 'open' | 'tick' | 'dot' | 'none';

export type CadNumberFormat =
  | 'decimal'
  | 'fractional'
  | 'architectural'
  | 'engineering'
  | 'angular'
  | 'feetInches';

export type CadSnapMode =
  | 'endpoint'
  | 'midpoint'
  | 'center'
  | 'intersection'
  | 'perpendicular'
  | 'tangent'
  | 'nearest'
  | 'quadrant'
  | 'extension'
  | 'parallel'
  | 'insertion'
  | 'grid';

export type GeometricConstraintType =
  | 'horizontal'
  | 'vertical'
  | 'parallel'
  | 'perpendicular'
  | 'tangent'
  | 'coincident'
  | 'concentric'
  | 'equalLength'
  | 'equalRadius'
  | 'symmetric'
  | 'fixed';

export type DimensionalConstraintType =
  | 'distance'
  | 'horizontalDistance'
  | 'verticalDistance'
  | 'radius'
  | 'diameter'
  | 'angle';

export type CadConstraintType = GeometricConstraintType | DimensionalConstraintType;

export type ConstraintSolveStatus =
  | 'fullyConstrained'
  | 'underConstrained'
  | 'conflicting'
  | 'unverified';

export interface CadConstraint {
  id: string;
  type: CadConstraintType;
  objectIds: string[];
  targetValue?: number;
  unit?: MeasurementUnit;
  axis?: 'x' | 'y';
  enabled: boolean;
  label?: string;
}

export interface ConstraintSolveResult {
  status: ConstraintSolveStatus;
  solvedCount: number;
  totalActive: number;
  maxResidual: number;
  degreesOfFreedom: number;
  conflictingIds: string[];
  message: string;
  verifiedAt: string;
}

export interface CadBlockDefinition {
  id: string;
  name: string;
  description?: string;
  baseX: number;
  baseY: number;
  objects: CanvasObject[];
  createdAt: string;
  updatedAt: string;
}

export interface CadExternalReference {
  id: string;
  name: string;
  sourceType: 'svg' | 'dxf' | 'image';
  x: number;
  y: number;
  scale: number;
  visible: boolean;
  opacity: number;
  status: 'loaded' | 'unloaded';
  dataUrl?: string;
}

export type DocumentPagePreset = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal' | 'Custom';
export type ColorProfileMode = 'sRGB' | 'CMYK Coated' | 'Grayscale';

export interface DocumentPage {
  id: string;
  name: string;
  preset: DocumentPagePreset;
  orientation: 'portrait' | 'landscape';
  widthPx: number;
  heightPx: number;
  marginTopPx: number;
  marginRightPx: number;
  marginBottomPx: number;
  marginLeftPx: number;
  bleedPx: number;
  columns: number;
  columnGapPx: number;
  headerText?: string;
  footerText?: string;
  showPageNumber: boolean;
}

export interface CadDimensionStyle {
  fontFamily: string;
  textHeight: number;
  textColor: string;
  textPosition: 'above' | 'centered' | 'below' | 'outside';
  textOrientation: 'horizontal' | 'aligned';
  lineColor: string;
  lineWidth: number;
  lineStyle: StrokeStyle;
  extLength: number;
  extOffset: number;
  dimOffset: number;
  dimSpacing: number;
  arrowStyle: CadArrowStyle;
  arrowSize: number;
  numberFormat: CadNumberFormat;
  precision: number;
  rounding?: number;
}

export type CadRefAnchor =
  | ReferenceAnchor
  | 'center'
  | 'edge_top'
  | 'edge_bottom'
  | 'edge_left'
  | 'edge_right'
  | 'width'
  | 'height'
  | 'radius'
  | 'diameter'
  | 'arc'
  | 'point';

export interface CadMetadata {
  kind: CadKind;
  dimensionType?: CadDimensionType;
  unit?: MeasurementUnit;
  scaleRatio?: number;
  measuredValue?: number;
  angleDeg?: number;
  vertexPoint?: Point2D;
  points?: Point2D[];
  dimLineOffset?: number;
  textOffset?: Point2D;
  annotation?: string;
  overriddenText?: string;
  isOverridden?: boolean;
  lockedPosition?: boolean;
  detached?: boolean;
  refObjectId?: string;
  refObjectId2?: string;
  refAnchor?: CadRefAnchor;
  refAnchor2?: CadRefAnchor;
  baselineRefId?: string;
  style?: CadDimensionStyle;
  hatchPattern?: 'diagonal' | 'cross' | 'dots' | 'brick';
  hatchSpacing?: number;
}

export interface ConnectionPort {
  id: string;
  rx: number;
  ry: number;
  label?: string;
}

export type ImageMaskShape = 'none' | 'circle' | 'rounded' | 'star' | 'diamond' | 'hexagon';

export type ImageFilterPreset =
  | 'none'
  | 'grayscale'
  | 'sepia'
  | 'vivid'
  | 'cool'
  | 'warm'
  | 'noir'
  | 'invert';

export interface ImageAdjustments {
  brightness: number;    // -100 .. 100
  contrast: number;      // -100 .. 100
  saturation: number;    // -100 .. 100
  hue: number;           // -180 .. 180
  exposure: number;      // -100 .. 100
  temperature: number;   // -100 .. 100
  tint?: number;         // -100 .. 100 (green/magenta)
  gamma?: number;        // 0.2 .. 3.0 (default 1.0)
  shadows: number;       // -100 .. 100
  highlights: number;    // -100 .. 100
  levelsBlack?: number;  // 0 .. 120
  levelsGamma?: number;  // 0.2 .. 3.0
  levelsWhite?: number;  // 135 .. 255
  curvesGamma?: number;  // -50 .. 50 S-curve lift
  colorBalanceR?: number; // -50 .. 50
  colorBalanceG?: number; // -50 .. 50
  colorBalanceB?: number; // -50 .. 50
  sharpen: number;       // 0 .. 100
  blur: number;          // 0 .. 24
  motionBlur?: number;   // 0 .. 24
  motionBlurAngle?: number; // 0 .. 360
  pixelate: number;      // 0 .. 32
  vignette: number;      // 0 .. 100
  straightenAngle?: number; // -45 .. 45
  roundedCorners?: number; // 0 .. 80
  blendMode?: BlendMode;
  innerShadow?: { enabled: boolean; color: string; blur: number };
  outerGlow?: { enabled: boolean; color: string; blur: number };
  colorOverlay?: { enabled: boolean; color: string; opacity: number };
  presetFilter: ImageFilterPreset;
  maskShape: ImageMaskShape;
  gradientOverlay?: {
    enabled: boolean;
    startColor: string;
    endColor: string;
    opacity: number;
    angle: number;
  };
}

export interface CropViewClip {
  sourceWidth: number;
  sourceHeight: number;
  offsetX: number;
  offsetY: number;
  viewWidth: number;
  viewHeight: number;
}

export interface CanvasObject {
  id: string;
  name: string;
  kind: ObjectKind;
  layerId: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  skewX?: number;
  skewY?: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  flipX?: boolean;
  flipY?: boolean;
  blendMode?: BlendMode;

  // Visual styles
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  strokeCap?: StrokeCap;
  strokeJoin?: StrokeJoin;
  strokeAlign?: 'center' | 'inside' | 'outside';
  extraFills?: string[];
  extraStrokes?: Array<{ color: string; width: number; style: StrokeStyle }>;
  cornerRadius?: number;
  gradient?: GradientFill;
  patternFill?: PatternFill;
  shadow?: ShadowStyle;
  innerShadow?: ShadowStyle;
  outerGlow?: ShadowStyle;

  // Shape specifics
  shapeVariant?: ShapeVariant;
  polygonSides?: number;
  starPoints?: number;

  // Vector SVG Path (Boolean operations, converted text, combined/compound paths)
  svgPathD?: string;
  compoundPathRule?: 'evenodd' | 'nonzero';

  // Freehand / Polygon / Bezier points (relative to x, y)
  points?: Point2D[];
  smoothPoints?: boolean[];
  closed?: boolean;
  brushKind?: BrushKind;
  smoothBezier?: boolean;

  // Text
  text?: TextProperties;

  // Connector / Wire specifics
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
  startObjectId?: string;
  endObjectId?: string;
  startPortId?: string;
  endPortId?: string;
  routing?: ConnectorRouting;
  startHead?: ArrowHeadType;
  endHead?: ArrowHeadType;
  isWire?: boolean;
  connectorLabel?: string;

  // Library Symbol & CAD specifics
  symbolId?: string;
  symbolCategory?: LibraryCategoryId;
  electrical?: ElectricalMetadata;
  diagram?: DiagramMetadata;
  cad?: CadMetadata;
  ports?: ConnectionPort[];
  blockId?: string;
  blockInstanceScale?: number;
  xrefId?: string;

  // Imported Raster / SVG image & Image Editing state
  imageDataUrl?: string;
  imageAdjustments?: ImageAdjustments;
  clipMaskObjectId?: string;

  // Non-destructive view clipping for vector shapes, symbols, paths, and cropped groups
  cropView?: CropViewClip;

  // Group children IDs or embedded children
  groupId?: string;
  children?: CanvasObject[];
}

export interface Layer {
  id: string;
  name: string;
  visible: boolean;
  locked: boolean;
  frozen?: boolean;
  opacity: number;
  groupName?: string;
  colorLabel?: string;
  colorTag?: string;
  cadColor?: string;
  cadLineType?: StrokeStyle;
  collapsed?: boolean;
}

export interface Artboard {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  backgroundColor?: string;
}

export type CanvasBackgroundPreset = 'white' | 'paper' | 'blueprint' | 'slate' | 'transparent' | 'custom';

export type MeasurementUnit = 'in' | 'ft' | 'm' | 'px' | 'pt' | 'mm' | 'cm';

export type GridStyle = 'line' | 'dot' | 'cross';

export interface GuideLine {
  id: string;
  axis: 'x' | 'y';
  position: number;
}

export interface CanvasSettings {
  width: number;
  height: number;
  dpi?: number;
  infiniteMode: boolean;
  backgroundPreset: CanvasBackgroundPreset;
  backgroundColor: string;
  unit: MeasurementUnit;
  gridEnabled: boolean;
  gridStyle: GridStyle;
  gridColor: string;
  gridOpacity?: number;
  gridSize: number;
  gridMajorInterval?: number;
  gridMinorInterval?: number;
  gridLineThickness?: number;
  gridMajorLineThickness?: number;
  snapToGrid: boolean;
  smartSnap: boolean;
  snapToObjects?: boolean;
  rulersEnabled: boolean;
  rulerOriginX?: number;
  rulerOriginY?: number;
  guidesEnabled?: boolean;
  showSmartGuides?: boolean;
  showSelectionBoundaries?: boolean;
  showObjectOutlines?: boolean;
  showLayerBoundaries?: boolean;
  showCanvasBackground?: boolean;
  guides: GuideLine[];
  canvasRotation?: number;
  cadScaleRatio?: number;
  cadDecimalPrecision?: number;
  cadAnglePrecision?: number;
  cadSnapTolerance?: number;
  cadDimStyle?: CadDimensionStyle;
  cadSnapModes?: Record<CadSnapMode, boolean>;
  orthoMode?: boolean;
  polarTracking?: boolean;
  polarAngleStep?: number;
  dynamicInput?: boolean;
  showPrintPreview?: boolean;
  colorProfile?: ColorProfileMode;
}

export type LibraryCategoryId =
  | 'er_diagrams'
  | 'uml_software'
  | 'networks'
  | 'algorithms_flow'
  | 'electrical_basic'
  | 'electronics_ic'
  | 'cloud_arch'
  | 'mind_org_biz'
  | 'stem_engineering'
  | 'custom';

export interface SymbolDefinition {
  id: string;
  name: string;
  category: LibraryCategoryId;
  subCategory?: string;
  favorite?: boolean;
  tags?: string[];
  updatedAt?: string;
  defaultWidth: number;
  defaultHeight: number;
  defaultFill: string;
  defaultStroke: string;
  defaultStrokeWidth?: number;
  defaultText?: string;
  electrical?: ElectricalMetadata;
  diagram?: DiagramMetadata;
  ports: ConnectionPort[];
  keywords: string[];
  customTemplate?: Omit<CanvasObject, 'id' | 'layerId' | 'x' | 'y'>;
}

export interface DriveBackupMetadata {
  fileId: string;
  webViewLink: string;
  fileName: string;
  lastBackedUpAt: string;
  sharedPublicly?: boolean;
}

export interface ProjectVersionSnapshot {
  id: string;
  createdAt: string;
  label: string;
  objectCount: number;
  layers: Layer[];
  objects: CanvasObject[];
  canvasSettings: CanvasSettings;
}

export interface UDSProject {
  version: string;
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  folder?: string;
  favorite?: boolean;
  archived?: boolean;
  thumbnailDataUrl?: string;
  colorProfile?: ColorProfileMode;
  driveBackup?: DriveBackupMetadata;
  layers: Layer[];
  objects: CanvasObject[];
  canvasSettings: CanvasSettings;
  artboards?: Artboard[];
  activeArtboardId?: string;
  pages?: DocumentPage[];
  activePageId?: string;
  cadBlocks?: CadBlockDefinition[];
  cadXrefs?: CadExternalReference[];
  cadConstraints?: CadConstraint[];
  lastConstraintSolve?: ConstraintSolveResult;
  versionHistory?: ProjectVersionSnapshot[];
}

export interface BrushSettings {
  size: number;
  opacity: number;
  color: string;
  secondaryColor?: string;
  hardness?: number;
  spacing?: number;
  smoothing: boolean;
}

export interface SnapGuideMatch {
  axis: 'x' | 'y';
  position: number;
}

export interface ViewPrefs {
  gridEnabled: boolean;
  rulersEnabled: boolean;
  guidesEnabled: boolean;
  showSmartGuides: boolean;
  showSelectionBoundaries: boolean;
  showObjectOutlines: boolean;
  showLayerBoundaries: boolean;
  showCanvasBackground: boolean;
}

export interface CustomColorPalette {
  id: string;
  name: string;
  colors: string[];
}

export type ShortcutActionId =
  | 'tool_select'
  | 'tool_editPath'
  | 'tool_lasso'
  | 'tool_brush'
  | 'tool_pen'
  | 'tool_text'
  | 'tool_rect'
  | 'tool_circle'
  | 'tool_crop'
  | 'toggle_grid'
  | 'toggle_rulers'
  | 'toggle_snap'
  | 'zoom_fit'
  | 'zoom_100'
  | 'open_command_palette';

export type ShortcutMap = Partial<Record<ShortcutActionId, string>>;

export interface UserPrefs {
  theme: ThemeMode;
  accent: AccentTheme;
  density?: 'compact' | 'comfortable';
  unit?: MeasurementUnit;
  viewPrefs?: Partial<ViewPrefs>;
  savedSwatches?: string[];
  colorHistory?: string[];
  customPalettes?: CustomColorPalette[];
  customShortcuts?: ShortcutMap;
}
