export interface OutlineNode {
  id: string;
  title: string;
  page: number; // 1-indexed
  depth: number;
}

export interface SamplePage {
  pageNumber: number;
  kind: 'cover' | 'title' | 'preface' | 'toc' | 'chapter';
  chapterLabel?: string;
  heading?: string;
  subheading?: string;
  paragraphs?: string[];
  equation?: { formula: string; caption: string };
  diagram?: 'single-line' | 'power-triangle' | 'transmission-abcd' | 'swing-curve';
  tableRows?: { col1: string; col2: string; col3: string }[];
  footnote?: string;
}

export const SAMPLE_DOC_ID = 'sample:eps-cl-wadhwa.pdf';
export const SAMPLE_DOC_NAME = 'eps C L WADHWA.pdf';

export const COVER_WIND_IMAGE = '/src/assets/images/cover_wind_turbines_1798010842524.jpg';
export const COVER_TOWER_IMAGE = '/src/assets/images/cover_transmission_tower_1798010841067.jpg';

export const SAMPLE_OUTLINE: OutlineNode[] = [
  { id: 'cover', title: 'Cover Page', page: 1, depth: 0 },
  { id: 'title', title: 'Title Page', page: 2, depth: 0 },
  { id: 'preface', title: 'Preface to the Edition', page: 3, depth: 0 },
  { id: 'toc', title: 'Contents', page: 4, depth: 0 },
  { id: 'ch1', title: '1. Structure of Power Systems', page: 5, depth: 0 },
  { id: 'ch1-1', title: '1.1 Single-Line Representation', page: 6, depth: 1 },
  { id: 'ch2', title: '2. Line Parameters & Inductance', page: 7, depth: 0 },
  { id: 'ch3', title: '3. Performance of Transmission Lines', page: 8, depth: 0 },
  { id: 'ch3-1', title: '3.1 ABCD Four-Terminal Constants', page: 9, depth: 1 },
  { id: 'ch4', title: '4. Complex Power & Power Factor', page: 10, depth: 0 },
  { id: 'ch5', title: '5. Transient Stability Analysis', page: 11, depth: 0 },
  { id: 'app', title: 'Appendix: Per-Unit Summary', page: 12, depth: 0 },
];

export const SAMPLE_PAGES: SamplePage[] = [
  {
    pageNumber: 1,
    kind: 'cover',
  },
  {
    pageNumber: 2,
    kind: 'title',
    heading: 'Electrical Power Systems',
    subheading: 'Generation, Transmission, Distribution and Stability',
    footnote: 'C. L. Wadhwa · Sample Reference Preview (12 Pages)',
  },
  {
    pageNumber: 3,
    kind: 'preface',
    chapterLabel: 'Preface',
    heading: 'Design Notes on Modern Grid Analysis',
    paragraphs: [
      'This interactive preview lets you test scrolling, thumbnail jumping, zoom debouncing, dark mode, and the Blue Light Filter immediately before dropping in your own 500-page PDF file.',
      'In a production desktop viewer built with C++17, MuPDF, Dear ImGui, and DirectX 11, every page you scroll past is evicted from GPU memory once it leaves the active visible window (±1 page buffer), keeping total RAM under 150 MB.',
      'Use the C++ Source drawer in the top toolbar (or the Attachments paperclip icon in the sidebar rail) to inspect, copy, or download the complete compilable Windows project files.',
    ],
    footnote: 'Press Ctrl+B anytime to toggle the Blue Light Filter popover.',
  },
  {
    pageNumber: 4,
    kind: 'toc',
    chapterLabel: 'Contents',
    heading: 'Chapter Overview',
    tableRows: [
      { col1: '01', col2: 'Structure of Electrical Power Systems', col3: '5' },
      { col1: '02', col2: 'Transmission Line Parameters & Inductance', col3: '7' },
      { col1: '03', col2: 'Performance of Transmission Lines & ABCD', col3: '8' },
      { col1: '04', col2: 'Complex Power, Reactive Flow & Power Factor', col3: '10' },
      { col1: '05', col2: 'Transient Stability & Equal Area Criterion', col3: '11' },
      { col1: '06', col2: 'Appendix: Standard Per-Unit Reference', col3: '12' },
    ],
  },
  {
    pageNumber: 5,
    kind: 'chapter',
    chapterLabel: 'Chapter 1',
    heading: 'Structure of Power Systems',
    subheading: 'Generation, bulk transmission, sub-transmission, and primary distribution',
    paragraphs: [
      'An interconnected electrical power system comprises generating stations, high-voltage step-up substations, extra-high-voltage (EHV) transmission corridors, and radial or meshed distribution networks.',
      'Elevating transmission voltage reduces line current proportionally for the same delivered real power, which drastically minimizes copper (I²R) thermal losses and improves voltage regulation across long geographic distances.',
    ],
    equation: {
      formula: 'P_loss = 3 · I² · R = (P² · R) / (V_L² · cos²φ)',
      caption: 'Eq. 1.1 — Three-phase real power loss varies inversely with the square of line voltage.',
    },
  },
  {
    pageNumber: 6,
    kind: 'chapter',
    chapterLabel: 'Section 1.1',
    heading: 'Single-Line Representation',
    subheading: 'Balanced three-phase network simplification',
    paragraphs: [
      'Because normal power system networks operate under balanced three-phase conditions, all phase quantities are identical in magnitude and shifted by 120°. A single-line diagram therefore conveys topology, ratings, and breaker positions without redundant conductors.',
    ],
    diagram: 'single-line',
    footnote: 'Click any thumbnail in the left rail to jump straight to that page.',
  },
  {
    pageNumber: 7,
    kind: 'chapter',
    chapterLabel: 'Chapter 2',
    heading: 'Line Parameters & Inductance',
    subheading: 'Internal flux linkage and geometric mean distance (GMD)',
    paragraphs: [
      'Overhead transmission lines are modeled by four distributed electrical parameters: series resistance (R), series inductance (L), shunt capacitance (C), and shunt conductance (G). For bundled conductors used above 220 kV, increasing the geometric mean radius (GMR) suppresses corona loss and lowers inductive reactance.',
      'The total inductance per phase of a symmetrically spaced three-phase conductor pair follows directly from internal and external flux linkage integration.',
    ],
    equation: {
      formula: 'L = 2 × 10⁻⁷ · ln(D_eq / D_s)   H/m',
      caption: 'Eq. 2.4 — Inductance per phase per meter for transposed three-phase conductors.',
    },
  },
  {
    pageNumber: 8,
    kind: 'chapter',
    chapterLabel: 'Chapter 3',
    heading: 'Performance of Transmission Lines',
    subheading: 'Short, medium, and long line equivalent circuits',
    paragraphs: [
      'Transmission lines are classified by physical length and operating frequency: short lines (< 80 km) neglect shunt capacitance, medium lines (80–240 km) lump capacitance via nominal-T or nominal-π models, and long lines (> 240 km) require distributed hyperbolic wave equations.',
      'Voltage regulation compares no-load receiving-end voltage against full-load voltage and reflects how reactive loading affects consumer bus stability.',
    ],
    equation: {
      formula: '%VR = (|V_s / A| − |V_r|) / |V_r| × 100',
      caption: 'Eq. 3.2 — Generalized percentage voltage regulation using constant A.',
    },
  },
  {
    pageNumber: 9,
    kind: 'chapter',
    chapterLabel: 'Section 3.1',
    heading: 'ABCD Four-Terminal Constants',
    subheading: 'Linear two-port matrix formulation for cascaded lines',
    paragraphs: [
      'Representing transmission segments as linear two-port networks lets engineers cascade transformers and lines through direct 2×2 matrix multiplication while preserving exact reciprocity (AD − BC = 1).',
    ],
    diagram: 'transmission-abcd',
    equation: {
      formula: '[ V_s ; I_s ] = [ A  B ; C  D ] · [ V_r ; I_r ]',
      caption: 'Eq. 3.6 — Two-port ABCD transmission matrix.',
    },
  },
  {
    pageNumber: 10,
    kind: 'chapter',
    chapterLabel: 'Chapter 4',
    heading: 'Complex Power & Power Factor',
    subheading: 'Active, reactive, and apparent power relationships',
    paragraphs: [
      'Inductive motor loads draw lagging reactive power (Q), increasing apparent power demand (S) for the same useful real work (P). Shunt capacitor banks supply local reactive power to lift the power factor closer to unity.',
    ],
    diagram: 'power-triangle',
    equation: {
      formula: 'S = V · I* = P + jQ   |   cos φ = P / |S|',
      caption: 'Eq. 4.1 — Complex power identity and displacement power factor.',
    },
  },
  {
    pageNumber: 11,
    kind: 'chapter',
    chapterLabel: 'Chapter 5',
    heading: 'Transient Stability Analysis',
    subheading: 'Swing equation and synchronizing power coefficient',
    paragraphs: [
      'Following a sudden fault or switching event, synchronous generator rotors accelerate or decelerate relative to the synchronously rotating reference frame according to the classical swing equation.',
      'Stability holds when the decelerating area available after fault clearing equals or exceeds the accelerating area gained during the disturbance.',
    ],
    diagram: 'swing-curve',
    equation: {
      formula: 'M · (d²δ / dt²) = P_m − P_e = P_a',
      caption: 'Eq. 5.3 — Classical rotor swing equation (M = H / πf in per-unit).',
    },
  },
  {
    pageNumber: 12,
    kind: 'chapter',
    chapterLabel: 'Appendix A',
    heading: 'Per-Unit System Summary',
    subheading: 'Standard base conversions for multi-voltage grids',
    paragraphs: [
      'Normalizing voltages, currents, and impedances to common system bases removes ideal transformer turns ratios from network calculations and exposes abnormal operating states at a glance.',
    ],
    tableRows: [
      { col1: 'Base Impedance', col2: 'Z_base = (kV_base)² / MVA_base', col3: 'Ω' },
      { col1: 'Base Current', col2: 'I_base = MVA_base / (√3 · kV_base)', col3: 'kA' },
      { col1: 'Per-Unit Conversion', col2: 'Z_new = Z_old · (kV_old/kV_new)² · (MVA_new/MVA_old)', col3: 'p.u.' },
      { col1: 'Inertia Constant', col2: 'H = Stored Kinetic Energy / MVA_rating', col3: 'MJ/MVA' },
    ],
    footnote: 'End of sample preview · Drop any real PDF onto the viewport to render it locally.',
  },
];
