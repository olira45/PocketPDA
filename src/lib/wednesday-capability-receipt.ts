// src/lib/wednesday-capability-receipt.ts — Mark VI: Colossal v6.1.6
// Built-In Database Capability Receipt for Offline Reference Modules & Local Desk

export interface WednesdayCapabilityReceipt {
  readonly schemaVersion: '1.0.0';
  readonly receiptId: string;
  readonly version: '6.1.6';
  readonly codename: 'Mark VI: Colossal';
  readonly stewardName: 'W.E.D.N.E.S.D.A.Y.';
  readonly acronymExpansion: string;
  readonly architecture: {
    readonly runtimeBitWidth: '64-bit';
    readonly preloadPolicy: string;
    readonly offlineFirst: true;
    readonly deploymentWings: readonly ['PARLOR', 'KID', 'CAR_DESK', 'TV_10FT'];
    readonly spatialRoomCount: 21;
  };
  readonly pedagogyAndVoice: {
    readonly learnerTiers: readonly ['K_5', 'G6_8', 'G9_12', 'UNDERGRAD_TRADE', 'POST_GRAD'];
    readonly responseGears: readonly ['ERRAND', 'LESSON', 'VOLLEY', 'PASTORAL'];
    readonly voiceEngine: string;
    readonly sevenGateHouse: readonly string[];
  };
  readonly offlineKnowledgeAndTools: readonly string[];
  readonly parlorAndArcade64: {
    readonly parlorModules: readonly string[];
    readonly highScoreIsolation: string;
  };
  readonly activeDefenseAndArk: {
    readonly sevenCastIronWalls: true;
    readonly pegasusSentinel: string;
    readonly backupProtocol: string;
  };
  readonly crossAgentHandshake: {
    readonly coordinator: 'NotebookLM';
    readonly collaborators: readonly ['Local Vault', 'Anti-Gravity (Aggie)', 'Alpha', 'Air', 'Wednesday Offline'];
    readonly databaseKeys: Readonly<Record<string, string>>;
    readonly tinpetTier0Uris: readonly string[];
    readonly canaryTrapRoutes: readonly string[];
  };
}

export const CAPABILITY_RECEIPT_STORAGE_KEY = 'pocket-pda-capability-receipt-v615';

export function buildWednesdayCapabilityReceipt(): WednesdayCapabilityReceipt {
  return {
    schemaVersion: '1.0.0',
    receiptId: 'WED-MARK6-V615-CAPABILITY-RECEIPT',
    version: '6.1.6',
    codename: 'Mark VI: Colossal',
    stewardName: 'W.E.D.N.E.S.D.A.Y.',
    acronymExpansion:
      'Wise, Empathetic, Diligent, Nurturing, Educational, Structured, Dependable, Analytical, Yielding',
    architecture: {
      runtimeBitWidth: '64-bit',
      preloadPolicy: '100% Eager Preload · 0ms Offline Switch (Zero Lazy)',
      offlineFirst: true,
      deploymentWings: ['PARLOR', 'KID', 'CAR_DESK', 'TV_10FT'],
      spatialRoomCount: 21,
    },
    pedagogyAndVoice: {
      learnerTiers: ['K_5', 'G6_8', 'G9_12', 'UNDERGRAD_TRADE', 'POST_GRAD'],
      responseGears: ['ERRAND', 'LESSON', 'VOLLEY', 'PASTORAL'],
      voiceEngine: 'GentlemanVoiceServiceV61 (3-Tier Local Baritone, Zero Female Fallback)',
      sevenGateHouse: [
        'Gate 1: 66-Book Bible Canon (Open)',
        'Gate 2: 86-Book Library + Mini-RAG (Open)',
        'Gate 3: 100k Academic Lexicon & Primers (Open)',
        'Gate 4: Personal Schedule & Tasks (Guest-Sealed)',
        'Gate 5: Stillness Studio & Reflections (Guest-Sealed)',
        'Gate 6: Audi Q5 EA888 Gen 2 Telemetry (Open)',
        'Gate 7: AES-256-GCM Encrypted Vault (Guest-Sealed)',
      ],
    },
    offlineKnowledgeAndTools: [
      '66-Book Holy Bible Canon (31,102 verses: 23,145 OT + 7,957 NT) in EN/ES/FR',
      '86-Book Offline Library with Mini-RAG Citation Retrieval & Reader',
      '100,000-Entry Academic Lexicon + 6 Subject Primers + 5-Stage Learning Hub',
      'Scientific Calculator, Unit Converter, Matrix/TVM Solver & 1,000-Trial Monte Carlo Lab',
      'Offline OCR Scanner + Real .PDF, .DOCX, .PPTX, .XLSX, .ICS & .ZIP Document Forge',
      'Stillness Studio (11-Branch Psychology Core, Imago-Dei-Safe RAIN, Sabbath Override)',
      '2013 Audi Q5 2.0T TFSI (WA1LFAFP6DA093851) ELM327 OBD-II Diagnostic Profile',
      'Native Android 64-Bit APK + Dual Auto-Sensing Pixel 6 Dark-Glass HUD Widgets (4x2 Companion + 4x5/4x6 Full-Page Briefing) + 10-Ft TV Mode',
    ],
    parlorAndArcade64: {
      parlorModules: [
        'Chess 64 (Sculpted 2K/4K Vector Staunton + Obsidian/Brass Frame)',
        'Word Rack 64 (3D Mahogany & Ivory Tactile Tiles)',
        'Poetry Parlor 64 (24 Classics + Hearth Ambience + Voice Recitation)',
        'Palm Folio Trilogy (21 Hermetic & Cipher Seals)',
        'Memory Pulse 64 (4-Color Backlit Hardware Synth Simon)',
        '16-Bit / 64-Bit Parlor Cabinet (25 Cartridges + Frogger DX 110ms Hop Lock + FullRoid-Style D-Pad/A-B + CRT/GBA Shaders)',
      ],
      highScoreIsolation: 'Wing-Isolated Offline High-Score Ledger (PARLOR, KID, CAR_DESK, TV_10FT)',
    },
    activeDefenseAndArk: {
      sevenCastIronWalls: true,
      pegasusSentinel:
        '3-Monitor "Hi, Kaiba!" Lockout + Tarpit + CISA / FBI IC3 / AbuseIPDB / ISP Abuse Dispatcher',
      backupProtocol: '3-2-1-1-0 Offline USB-C Ark',
    },
    crossAgentHandshake: {
      coordinator: 'NotebookLM',
      collaborators: ['Local Vault', 'Anti-Gravity (Aggie)', 'Alpha', 'Air', 'Wednesday Offline'],
      databaseKeys: {
        primaryPdaStore: 'pocket-library-pda-v1',
        capabilityReceipt: CAPABILITY_RECEIPT_STORAGE_KEY,
        arcadeHighScores: 'pocket-pda-arcade-scores-v612',
        cyberSentinelForensics: 'pocket-pda-cyber-sentinel-forensics-v612',
      },
      tinpetTier0Uris: [
        'tinpet://notes/list',
        'tinpet://tasks/today',
        'tinpet://bible/read',
        'tinpet://library/search',
        'tinpet://wednesday/capability-receipt',
      ],
      canaryTrapRoutes: [
        '/alcatraz',
        '/kaiba-backdoor',
        '/blue-eyes-virus',
        '/admin',
        '/wp-admin',
        '/.env',
        '/passwords.txt',
        '/root-vault-export',
      ],
    },
  };
}

export function persistCapabilityReceiptToDb(): WednesdayCapabilityReceipt {
  const receipt = buildWednesdayCapabilityReceipt();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(CAPABILITY_RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
    } catch {}
  }
  return receipt;
}

export function formatCapabilityReceiptMarkdown(
  r: WednesdayCapabilityReceipt = buildWednesdayCapabilityReceipt()
): string {
  return [
    `# ${r.stewardName} — Built-In Database Capability Receipt (${r.codename} v${r.version})`,
    '',
    `- **Receipt ID:** \`${r.receiptId}\``,
    `- **Acronym:** ${r.acronymExpansion}`,
    `- **Architecture:** ${r.architecture.runtimeBitWidth} · ${r.architecture.preloadPolicy} · ${r.architecture.spatialRoomCount} Spatial Rooms across ${r.architecture.deploymentWings.join(', ')}`,
    `- **Coordinator & Collaborators:** ${r.crossAgentHandshake.coordinator} -> ${r.crossAgentHandshake.collaborators.join(', ')}`,
    '',
    '## 1. Pedagogy, Voice & 7-Gate House',
    `- **Learner Tiers:** ${r.pedagogyAndVoice.learnerTiers.join(' -> ')}`,
    `- **Response Gears:** ${r.pedagogyAndVoice.responseGears.join(', ')}`,
    `- **Voice Engine:** ${r.pedagogyAndVoice.voiceEngine}`,
    ...r.pedagogyAndVoice.sevenGateHouse.map((g) => `  - ${g}`),
    '',
    '## 2. Offline Knowledge & Utility Engines',
    ...r.offlineKnowledgeAndTools.map((tool) => `- ${tool}`),
    '',
    '## 3. Thinking Parlor & 64-Bit Arcade Cabinet',
    `- **Score Isolation:** ${r.parlorAndArcade64.highScoreIsolation}`,
    ...r.parlorAndArcade64.parlorModules.map((m) => `- ${m}`),
    '',
    '## 4. Active Defense & Ark Security',
    `- **Pegasus Sentinel:** ${r.activeDefenseAndArk.pegasusSentinel}`,
    `- **Backup Law:** ${r.activeDefenseAndArk.backupProtocol}`,
    `- **Canary Routes:** \`${r.crossAgentHandshake.canaryTrapRoutes.join('`, `')}\``,
    '',
    '## 5. Cross-Agent Database & TinpetBus Keys',
    ...Object.entries(r.crossAgentHandshake.databaseKeys).map(([k, v]) => `- **${k}:** \`${v}\``),
    `- **TinpetBus Tier 0 URIs:** \`${r.crossAgentHandshake.tinpetTier0Uris.join('`, `')}\``,
  ].join('\n');
}

export const WED_MARK6_V615_CAPABILITY_RECEIPT = {
  receiptId: 'WED-MARK6-V615-CAPABILITY-RECEIPT',
  version: '6.1.6',
  androidVersionCode: 32,
  codename: 'Mark VI: Colossal — The Grand Synthesis Seal',
  reactLazyCount: 0,
  domainsSealed: [
    'DOMAIN_I_ALEXANDRIA_20_PILLARS',
    'DOMAIN_II_EINK_IMMERSION_AUDIO_STUDIO',
    'DOMAIN_III_AUTOMOTIVE_EMBEDDED_CAN_LAB'
  ],
  florilegiumVirtuesLocked: [
    'FORTITUDE',
    'JUSTICE',
    'TEMPERANCE',
    'PRUDENCE',
    'PROVIDENCE',
    'GRACE',
    'MERCY',
    'WISDOM'
  ]
} as const;
