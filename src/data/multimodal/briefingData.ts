export const ASSET_PATHS = {
  heroPrism: './images/multimodal/hero_multimodal_prism_1797156471688.jpg',
  sinkPlumbing: './images/multimodal/sample_sink_plumbing_1797156477078.jpg',
  motherboardMacro: './images/multimodal/sample_motherboard_macro_1797156472526.jpg',
  handWrench: './images/multimodal/sample_hand_wrench_1797156474125.jpg',
} as const;

export interface EmbeddingNode {
  id: string;
  label: string;
  cluster: 'Animals & Sound' | 'Tools & Hardware' | 'Plumbing & Home';
  x: number; // 0..100
  y: number; // 0..100
  vector: [number, number, number, number];
}

export const EMBEDDING_NODES: EmbeddingNode[] = [
  {
    id: 'dog',
    label: 'Dog',
    cluster: 'Animals & Sound',
    x: 20,
    y: 26,
    vector: [0.91, 0.84, -0.12, 0.08],
  },
  {
    id: 'puppy',
    label: 'Puppy',
    cluster: 'Animals & Sound',
    x: 29,
    y: 19,
    vector: [0.93, 0.89, -0.14, 0.05],
  },
  {
    id: 'bark',
    label: 'Bark',
    cluster: 'Animals & Sound',
    x: 16,
    y: 39,
    vector: [0.85, 0.77, -0.09, 0.19],
  },
  {
    id: 'cat',
    label: 'Cat',
    cluster: 'Animals & Sound',
    x: 34,
    y: 33,
    vector: [0.82, 0.71, -0.18, 0.02],
  },
  {
    id: 'carburetor',
    label: 'Carburetor',
    cluster: 'Tools & Hardware',
    x: 82,
    y: 78,
    vector: [-0.74, -0.62, 0.88, 0.45],
  },
  {
    id: 'wrench',
    label: 'Wrench',
    cluster: 'Tools & Hardware',
    x: 73,
    y: 66,
    vector: [-0.68, -0.51, 0.84, 0.61],
  },
  {
    id: 'engine',
    label: 'Engine',
    cluster: 'Tools & Hardware',
    x: 86,
    y: 64,
    vector: [-0.79, -0.58, 0.91, 0.39],
  },
  {
    id: 'ptrap',
    label: 'P-Trap Pipe',
    cluster: 'Plumbing & Home',
    x: 61,
    y: 80,
    vector: [-0.52, -0.39, 0.69, 0.82],
  },
  {
    id: 'sink',
    label: 'Kitchen Sink',
    cluster: 'Plumbing & Home',
    x: 52,
    y: 71,
    vector: [-0.41, -0.28, 0.56, 0.86],
  },
];

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}

export interface TokenPiece {
  text: string;
  id: number;
  isSubword: boolean;
}

export function tokenizeText(input: string): TokenPiece[] {
  const cleaned = input.trim();
  if (!cleaned) return [];
  const words = cleaned.split(/\s+/);
  const result: TokenPiece[] = [];
  words.forEach((word) => {
    const cleanWord = word.replace(/^([.,!?;:"']+)|([.,!?;:"']+)$/g, '');
    const leadingPunct = word.match(/^([.,!?;:"']+)/)?.[1];
    const trailingPunct = word.match(/([.,!?;:"']+)$/)?.[1];

    if (leadingPunct) {
      result.push({
        text: leadingPunct,
        id: hashTokenId(leadingPunct),
        isSubword: false,
      });
    }

    if (cleanWord.length > 7) {
      const splitPoint = Math.ceil(cleanWord.length * 0.58);
      const first = cleanWord.slice(0, splitPoint);
      const second = cleanWord.slice(splitPoint);
      result.push({ text: first, id: hashTokenId(first), isSubword: false });
      result.push({ text: second, id: hashTokenId(second), isSubword: true });
    } else if (cleanWord.length > 0) {
      result.push({
        text: cleanWord,
        id: hashTokenId(cleanWord),
        isSubword: false,
      });
    }

    if (trailingPunct) {
      result.push({
        text: trailingPunct,
        id: hashTokenId(trailingPunct),
        isSubword: false,
      });
    }
  });
  return result;
}

function hashTokenId(piece: string): number {
  let h = 2166136261;
  for (let i = 0; i < piece.length; i++) {
    h ^= piece.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 1000 + (Math.abs(h) % 98000);
}

export const ATTENTION_SENTENCES = {
  tired: [
    'The',
    'animal',
    "didn't",
    'cross',
    'the',
    'street',
    'because',
    'it',
    'was',
    'too',
    'tired',
  ],
  wide: [
    'The',
    'animal',
    "didn't",
    'cross',
    'the',
    'street',
    'because',
    'it',
    'was',
    'too',
    'wide',
  ],
} as const;

export function getAttentionWeights(
  ending: 'tired' | 'wide',
  focusIndex: number
): number[] {
  const len = 11;
  const base = Array(len).fill(0.03);
  if (focusIndex === 7) {
    // "it" — the classic Winograd self-attention shift
    if (ending === 'tired') {
      base[1] = 0.84; // animal
      base[10] = 0.56; // tired
      base[5] = 0.09; // street
      base[3] = 0.14; // cross
      base[7] = 0.22; // self
    } else {
      base[5] = 0.86; // street
      base[10] = 0.58; // wide
      base[1] = 0.08; // animal
      base[3] = 0.19; // cross
      base[7] = 0.22; // self
    }
  } else if (focusIndex === 10) {
    // "tired" or "wide"
    base[7] = 0.72; // it
    base[ending === 'tired' ? 1 : 5] = 0.81;
    base[9] = 0.44; // too
    base[10] = 0.25;
  } else if (focusIndex === 3) {
    // "cross"
    base[1] = 0.68; // animal
    base[5] = 0.74; // street
    base[2] = 0.52; // didn't
    base[3] = 0.2;
  } else {
    base[focusIndex] = 0.48;
    if (focusIndex > 0) base[focusIndex - 1] = 0.36;
    if (focusIndex < len - 1) base[focusIndex + 1] = 0.32;
    base[ending === 'tired' ? 1 : 5] = Math.max(
      base[ending === 'tired' ? 1 : 5],
      0.28
    );
  }
  return base;
}

export interface InferenceStep {
  prompt: string;
  candidates: Array<{ token: string; logit: number; note: string }>;
}

export const INFERENCE_SCENARIOS: Record<string, InferenceStep[]> = {
  plumbing: [
    {
      prompt: 'The curved white pipe leaking under the sink is the',
      candidates: [
        { token: 'P-trap', logit: 4.2, note: 'Highest training weight for U-shaped sink drains' },
        { token: 'drain', logit: 2.9, note: 'Broadly accurate category token' },
        { token: 'slip', logit: 2.3, note: 'Points toward slip-joint nut connection' },
        { token: 'elbow', logit: 1.5, note: 'Common plumbing bend term' },
        { token: 'valve', logit: 0.4, note: 'Lower fit—valves are on supply lines' },
      ],
    },
    {
      prompt: 'The curved white pipe leaking under the sink is the P-trap',
      candidates: [
        { token: 'and', logit: 3.4, note: 'Continues diagnostic explanation' },
        { token: 'slip', logit: 3.1, note: 'Narrows to the threaded collar' },
        { token: 'which', logit: 2.6, note: 'Adds functional context' },
        { token: 'assembly', logit: 2.0, note: 'Technical hardware phrasing' },
        { token: 'seal', logit: 1.4, note: 'Focuses on washer gasket' },
      ],
    },
    {
      prompt: 'The curved white pipe leaking under the sink is the P-trap slip',
      candidates: [
        { token: 'nut', logit: 4.5, note: 'Dominant bigram completion' },
        { token: 'joint', logit: 3.8, note: 'Equally standard plumbing term' },
        { token: 'washer', logit: 2.2, note: 'Internal sealing ring' },
        { token: 'collar', logit: 1.8, note: 'Descriptive synonym' },
        { token: 'ring', logit: 1.1, note: 'Less common phrasing' },
      ],
    },
  ],
  animal: [
    {
      prompt: "The animal didn't cross the street because it was too",
      candidates: [
        { token: 'tired', logit: 3.7, note: 'Attends strongly to "animal"' },
        { token: 'wide', logit: 3.3, note: 'Attends strongly to "street"' },
        { token: 'busy', logit: 2.8, note: 'Traffic context on "street"' },
        { token: 'scared', logit: 2.4, note: 'Behavioral state of "animal"' },
        { token: 'dark', logit: 1.2, note: 'Environmental fallback' },
      ],
    },
    {
      prompt: "The animal didn't cross the street because it was too tired",
      candidates: [
        { token: 'to', logit: 4.3, note: 'Syntactic infinitive continuation' },
        { token: 'after', logit: 2.7, note: 'Causal time phrase' },
        { token: 'and', logit: 2.3, note: 'Compound clause' },
        { token: 'from', logit: 1.9, note: 'Source of fatigue' },
        { token: 'so', logit: 1.4, note: 'Consequence link' },
      ],
    },
    {
      prompt: "The animal didn't cross the street because it was too tired to",
      candidates: [
        { token: 'walk', logit: 3.9, note: 'Physical locomotion verb' },
        { token: 'move', logit: 3.5, note: 'General motion verb' },
        { token: 'continue', logit: 2.6, note: 'Formal narrative continuation' },
        { token: 'run', logit: 2.1, note: 'Higher-energy action verb' },
        { token: 'jump', logit: 0.9, note: 'Lower semantic likelihood' },
      ],
    },
  ],
};

export interface SampleScene {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  suggestedPrompts: string[];
}

export const WORKBENCH_SAMPLES: SampleScene[] = [
  {
    id: 'sink',
    title: 'Under-Sink Plumbing',
    subtitle: 'PVC P-trap, slip nut droplet, supply valve',
    imageUrl: ASSET_PATHS.sinkPlumbing,
    suggestedPrompts: [
      'Hey, what is this leaking curved pipe part called and which collar should I tighten?',
      'Which shutoff valve stops the water here, and what tools do I need?',
    ],
  },
  {
    id: 'motherboard',
    title: 'Desktop Motherboard',
    subtitle: 'CPU socket, RAM slots, PCIe lanes',
    imageUrl: ASSET_PATHS.motherboardMacro,
    suggestedPrompts: [
      'Point out the RAM slots and CPU socket. Can you tell if pin #4 is bent?',
      'Walk me through which slots hold memory versus the graphics card.',
    ],
  },
  {
    id: 'wrench',
    title: 'Hand & Adjustable Wrench',
    subtitle: 'Visual patch attention test scene',
    imageUrl: ASSET_PATHS.handWrench,
    suggestedPrompts: [
      'Describe what the hand is doing with this tool and what type of fitting it is gripping.',
      'Am I gripping this adjustable wrench in a good position for leverage?',
    ],
  },
];

export interface HardwarePlatform {
  id: string;
  name: string;
  category: 'Smartphones' | 'Smart Glasses' | 'Mixed Reality';
  availability: string;
  summary: string;
  bestUseCases: string[];
  handsFree: string;
  arOverlay: string;
  typicalLiveBattery: string;
  formFactorWeight: string;
}

export const HARDWARE_PLATFORMS: HardwarePlatform[] = [
  {
    id: 'smartphone-live',
    name: 'Smartphone Camera & Voice',
    category: 'Smartphones',
    availability: 'Available today · Android & iOS',
    summary:
      'Powered by Project Astra real-time multimodal streaming. Tap the camera icon inside Live mode to walk around your garage, inspect an engine block, or share your screen while talking naturally.',
    bestUseCases: [
      'Troubleshooting computer screens or math steps',
      'Identifying tools, appliances, and messy workspace parts',
      'Conversational brainstorming while walking around',
    ],
    handsFree: 'Handheld (requires holding phone)',
    arOverlay: 'Voice & live viewfinder only',
    typicalLiveBattery: '2.5 – 4 hours continuous',
    formFactorWeight: '~185 – 225 g',
  },
  {
    id: 'chatgpt-voice-vision',
    name: 'ChatGPT Advanced Voice with Vision',
    category: 'Smartphones',
    availability: 'Available today · iOS & Android',
    summary:
      'Built on natively multimodal omni processing. Streams live camera frames and microphone audio simultaneously for near-zero-latency back-and-forth dialogue with mid-sentence interruption.',
    bestUseCases: [
      'Live coffee-brewing or cooking walkthroughs',
      'Instant reading of labels, manuals, and diagrams',
      'Interactive tutoring over handwritten notes',
    ],
    handsFree: 'Handheld (requires holding phone)',
    arOverlay: 'Voice & live viewfinder only',
    typicalLiveBattery: '2.5 – 4 hours continuous',
    formFactorWeight: '~185 – 225 g',
  },
  {
    id: 'rayban-meta',
    name: 'Ray-Ban Meta Smart Glasses',
    category: 'Smart Glasses',
    availability: 'Available today · Consumer wearable',
    summary:
      'Everyday eyewear with a hidden camera in the frame and open-ear speakers in the temples. Delivers the closest current hands-free sounding-board feel while cooking, shopping, or walking a city.',
    bestUseCases: [
      'Hands-free cooking guidance while chopping or stirring',
      'Comparing grocery labels without pulling out a phone',
      'Real-time landmark context and translation on foot',
    ],
    handsFree: 'Full hands-free first-person POV',
    arOverlay: 'Audio-only feedback (no display)',
    typicalLiveBattery: '30 – 60 min live video stream',
    formFactorWeight: '~49 g',
  },
  {
    id: 'spatial-headsets',
    name: 'Apple Vision Pro / Meta Quest 3',
    category: 'Mixed Reality',
    availability: 'Available today · Spatial headsets',
    summary:
      'Bulkier mixed-reality headsets with passthrough cameras and 3D spatial displays. Developers pair on-device sensors with spatial anchors so local overlays can visually circle or highlight exact objects in front of you.',
    bestUseCases: [
      'Guided hardware repair with glowing visual callouts',
      'Multi-window virtual workbench with local overlays',
      'Spatial assembly instructions anchored in 3D space',
    ],
    handsFree: 'Full hands-free + spatial depth',
    arOverlay: 'Full 3D visual highlighting & callouts',
    typicalLiveBattery: '1.5 – 2.5 hours continuous',
    formFactorWeight: '515 – 650 g',
  },
];
