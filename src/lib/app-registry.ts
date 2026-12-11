import type { OSModality } from './tinpet-os';

export type ControlProfile =
  | 'PADDLE_POSITIONAL_1D'
  | 'CARDINAL_4WAY_DOMINANT'
  | 'ISOMETRIC_DIAGONAL'
  | 'ANALOG_CROSSHAIR'
  | 'ANALOG_8WAY_THRUST';

export interface RoomDescriptor {
  readonly id: string;
  readonly title: string;
  readonly shell: 'SpatialRoomShell' | 'ProtectedSurface' | 'LegacyView';
  readonly supportedModalities: readonly OSModality[];
  readonly usesEngine64Bit: boolean;
  readonly usesTinpetBus: boolean;
  readonly capabilities: readonly string[];
  readonly vaultStores: readonly string[];
  readonly guardrails: {
    readonly nightModeInkLocked: boolean;
    readonly antiSpoilerProtected: boolean;
    readonly sabbathPacingAware: boolean;
    readonly offlineZeroExternalAssets: boolean;
  };
  readonly testIds: readonly string[];
}

export interface CartridgeManifest {
  readonly id: string;
  readonly title: string;
  readonly wing: 'KID' | 'PARLOR' | 'BOTH';
  readonly controlProfile: ControlProfile;
  readonly audioBank: 'TIA_POKEY' | 'PARLOR_ACOUSTIC';
  readonly antiSpoiler: boolean;
  readonly hasDifficultyAB: boolean;
}

const ALL_4_NATIONS: readonly OSModality[] = [
  'POCKET_PDA',
  'POCKET_STATION_DOCK',
  'SHIELD_TV_10FT',
  'CAR_DESK',
];

const HOME_AND_LIVING_MODALITIES: readonly OSModality[] = [
  'POCKET_PDA',
  'POCKET_STATION_DOCK',
  'SHIELD_TV_10FT',
];

export const ROOM_MANIFESTS: readonly RoomDescriptor[] = [
  {
    id: 'room.home_desk',
    title: 'Pocket PDA Home Desk',
    shell: 'SpatialRoomShell',
    supportedModalities: ALL_4_NATIONS,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.notes.search', 'room.tasks.list', 'system.kernel.status'],
    vaultStores: ['pocket-library-pda-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['batch1-quick-note', 'batch2-sabbath'],
  },
  {
    id: 'room.library_shelf',
    title: 'Offline Library Shelf',
    shell: 'LegacyView',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.library.list_books'],
    vaultStores: ['pocket-library-books-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['mark33-shelf-bookmarks'],
  },
  {
    id: 'room.book_reader',
    title: 'EPUB / PDF Book Reader',
    shell: 'LegacyView',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.library.open_book'],
    vaultStores: ['pocket-library-bookmarks-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['mark33-shelf-bookmarks'],
  },
  {
    id: 'room.holy_bible',
    title: 'Holy Bible (EN / ES / FR) & Devotional',
    shell: 'SpatialRoomShell',
    supportedModalities: ALL_4_NATIONS,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.bible.get_verse', 'room.bible.daily_devotional'],
    vaultStores: ['pocket-library-bible-progress-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['bible-66-books', 'mark31-bible-liturgy', 'mark32-en-es-fr'],
  },
  {
    id: 'room.calendar',
    title: 'Calendar & 6-Day Syllabus Pacing',
    shell: 'SpatialRoomShell',
    supportedModalities: ALL_4_NATIONS,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.tasks.list', 'room.tasks.add'],
    vaultStores: ['pocket-library-pda-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['syllabus-parser', 'batch2-sabbath'],
  },
  {
    id: 'room.weather',
    title: 'Weather & Mid-South Conditions',
    shell: 'SpatialRoomShell',
    supportedModalities: ALL_4_NATIONS,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['device.gps_ublox.get_fix'],
    vaultStores: ['pocket-library-weather-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: false, offlineZeroExternalAssets: true },
    testIds: ['v240-weather'],
  },
  {
    id: 'room.calculator',
    title: 'Scientific, Financial & Programmer Calculator',
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.calculator.eval'],
    vaultStores: ['pocket-library-calc-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: false, offlineZeroExternalAssets: true },
    testIds: ['calculator-v230'],
  },
  {
    id: 'room.dictionary',
    title: 'Offline Academic Dictionary',
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.dictionary.lookup'],
    vaultStores: ['packs/lexicon'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: false, offlineZeroExternalAssets: true },
    testIds: ['mark2-offline-packs'],
  },
  {
    id: 'room.academic_studio',
    title: 'Academic Studio (SM-2, Citations, Source Notebook)',
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.notes.search', 'room.notes.create'],
    vaultStores: ['pocket-library-academic-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['sm2-flashcards', 'source-notebook-rag', 'mark42-exports'],
  },
  {
    id: 'room.learning_hub',
    title: 'Learning Hub & Music/Art Conservatory',
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: true,
    usesTinpetBus: true,
    capabilities: ['room.arcade.launch'],
    vaultStores: ['pocket-library-learning-hub-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['mark3-learning-hub'],
  },
  {
    id: 'room.stillness_studio',
    title: 'Stillness Studio & Habit Formation',
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.tasks.add'],
    vaultStores: ['pocket-library-parked-thoughts-v1', 'pocket-library-habits-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['mark35-stillness-studio'],
  },
  {
    id: 'room.study_helper',
    title: 'W.E.D.N.E.S.D.A.Y. Companion & Desk Thread',
    shell: 'SpatialRoomShell',
    supportedModalities: ALL_4_NATIONS,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.notes.search', 'room.tasks.list', 'room.bible.get_verse'],
    vaultStores: ['pocket-library-wednesday-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: true, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['soul-guardrails', 'wednesday-formation-v210'],
  },
  {
    id: 'room.universal_suite',
    title: 'Universal Utility Suite (Camera Measure, Monte Carlo, QR)',
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['system.kernel.status'],
    vaultStores: [],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: false, offlineZeroExternalAssets: true },
    testIds: ['qr-generator', 'mark32-camera-monte-carlo'],
  },
  {
    id: 'room.wednesday_parlor',
    title: "Wednesday's 64-Bit Thinking Parlor",
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: true,
    usesTinpetBus: true,
    capabilities: ['room.parlor.chess', 'room.parlor.words', 'room.parlor.palm', 'room.arcade.launch'],
    vaultStores: ['pocket-library-chess-v1', 'pocket-library-words-game-v1', 'pocket_pda_arcade_v51:PARLOR'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: true, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['parlor-chess-words', 'mark34-brass-wheel', 'mark51-dual-wing-scores'],
  },
  {
    id: 'room.palm_folio',
    title: 'The Palm Folio Trilogy & 21 Seals',
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['room.parlor.palm'],
    vaultStores: ['pocket-library-palm-folio-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: true, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['palm-folio-trial1', 'palm-folio-batch2b', 'palm-folio-live-sync'],
  },
  {
    id: 'room.kid_arcade',
    title: '64-Bit Atari Arcade (Kid Wing)',
    shell: 'SpatialRoomShell',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: true,
    usesTinpetBus: true,
    capabilities: ['room.arcade.launch', 'room.arcade.highscores'],
    vaultStores: ['pocket_pda_arcade_v51:KID'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: true, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['mark51-engine-math', 'mark51-dual-wing-scores'],
  },
  {
    id: 'room.genesis_storybook',
    title: '14-Spread Genesis Watercolor Storybook',
    shell: 'ProtectedSurface',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: false,
    capabilities: [],
    vaultStores: ['storybook_bookmark_v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['genesis-storybook-protected'],
  },
  {
    id: 'room.kid_chalkboard',
    title: 'Calm Chalkboard & Shape Slate',
    shell: 'ProtectedSurface',
    supportedModalities: HOME_AND_LIVING_MODALITIES,
    usesEngine64Bit: false,
    usesTinpetBus: false,
    capabilities: [],
    vaultStores: [],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: true, offlineZeroExternalAssets: true },
    testIds: ['mark52-mountain-parity'],
  },
  {
    id: 'room.field_manual',
    title: 'Owner Field Manual (EN / ES / FR)',
    shell: 'SpatialRoomShell',
    supportedModalities: ALL_4_NATIONS,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: [],
    vaultStores: [],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: false, sabbathPacingAware: false, offlineZeroExternalAssets: true },
    testIds: ['batch6-field-manual'],
  },
  {
    id: 'room.settings',
    title: 'Settings, Vault Sync & USB-C Ark',
    shell: 'SpatialRoomShell',
    supportedModalities: ALL_4_NATIONS,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['system.kernel.status'],
    vaultStores: ['pocket-library-sync-v1'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: true, sabbathPacingAware: false, offlineZeroExternalAssets: true },
    testIds: ['mark43-settings-native', 'mark51-seal'],
  },
  {
    id: 'room.diagnostics_omnitrix',
    title: 'Private Diagnostics & Omnitrix 4-OS Core',
    shell: 'SpatialRoomShell',
    supportedModalities: ALL_4_NATIONS,
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['system.kernel.status', 'device.gps_ublox.get_fix', 'device.shield_tv.status'],
    vaultStores: ['bus_audit_log'],
    guardrails: { nightModeInkLocked: true, antiSpoilerProtected: true, sabbathPacingAware: false, offlineZeroExternalAssets: true },
    testIds: ['tinpet-sprint2', 'mark51-omnitrix-shield', 'mark52-mountain-parity'],
  },
];

export const CARTRIDGE_MANIFESTS: readonly CartridgeManifest[] = [
  { id: 'pong', title: 'Pong', wing: 'BOTH', controlProfile: 'PADDLE_POSITIONAL_1D', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'breakout', title: 'Breakout', wing: 'BOTH', controlProfile: 'PADDLE_POSITIONAL_1D', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'kaboom', title: 'Kaboom!', wing: 'BOTH', controlProfile: 'PADDLE_POSITIONAL_1D', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'pacman', title: 'Pac-Man', wing: 'BOTH', controlProfile: 'CARDINAL_4WAY_DOMINANT', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'donkey_kong', title: 'Donkey Kong', wing: 'BOTH', controlProfile: 'CARDINAL_4WAY_DOMINANT', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'dig_dug', title: 'Dig Dug', wing: 'BOTH', controlProfile: 'CARDINAL_4WAY_DOMINANT', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'frogger', title: 'Frogger', wing: 'BOTH', controlProfile: 'CARDINAL_4WAY_DOMINANT', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'qbert', title: 'Q*bert', wing: 'BOTH', controlProfile: 'ISOMETRIC_DIAGONAL', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'missile_command', title: 'Missile Command', wing: 'BOTH', controlProfile: 'ANALOG_CROSSHAIR', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'centipede', title: 'Centipede', wing: 'BOTH', controlProfile: 'ANALOG_CROSSHAIR', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'tempest', title: 'Tempest', wing: 'BOTH', controlProfile: 'ANALOG_CROSSHAIR', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'combat', title: 'Combat', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'asteroids', title: 'Asteroids', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'adventure', title: 'Adventure', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'battlezone', title: 'Battlezone', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'yars_revenge', title: "Yars' Revenge", wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'pitfall', title: 'Pitfall!', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'river_raid', title: 'River Raid', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'chopper_command', title: 'Chopper Command', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'enduro', title: 'Enduro', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'demon_attack', title: 'Demon Attack', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'space_invaders', title: 'Space Invaders', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'defender', title: 'Defender', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'joust', title: 'Joust', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'pole_position', title: 'Pole Position', wing: 'BOTH', controlProfile: 'ANALOG_8WAY_THRUST', audioBank: 'TIA_POKEY', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'parlor_chess', title: 'Chess vs. Wednesday', wing: 'PARLOR', controlProfile: 'CARDINAL_4WAY_DOMINANT', audioBank: 'PARLOR_ACOUSTIC', antiSpoiler: false, hasDifficultyAB: true },
  { id: 'parlor_words', title: '7-Letter Word Rack', wing: 'PARLOR', controlProfile: 'CARDINAL_4WAY_DOMINANT', audioBank: 'PARLOR_ACOUSTIC', antiSpoiler: true, hasDifficultyAB: false },
  { id: 'parlor_palm', title: 'Palm Folio & 7 Seals', wing: 'PARLOR', controlProfile: 'CARDINAL_4WAY_DOMINANT', audioBank: 'PARLOR_ACOUSTIC', antiSpoiler: true, hasDifficultyAB: false },
];

export interface MountainParitySummary {
  readonly totalRooms: number;
  readonly totalCartridges: number;
  readonly spatialRooms: number;
  readonly protectedSurfaces: number;
  readonly engine64Rooms: number;
  readonly tinpetBusRooms: number;
  readonly nightModeLockedRooms: number;
  readonly nations: {
    readonly waterMobile: number;
    readonly airWebDock: number;
    readonly earthShieldTv: number;
    readonly fireCarDesk: number;
  };
}

export function getMountainParitySummary(): MountainParitySummary {
  return {
    totalRooms: ROOM_MANIFESTS.length,
    totalCartridges: CARTRIDGE_MANIFESTS.length,
    spatialRooms: ROOM_MANIFESTS.filter((r) => r.shell === 'SpatialRoomShell').length,
    protectedSurfaces: ROOM_MANIFESTS.filter((r) => r.shell === 'ProtectedSurface').length,
    engine64Rooms: ROOM_MANIFESTS.filter((r) => r.usesEngine64Bit).length,
    tinpetBusRooms: ROOM_MANIFESTS.filter((r) => r.usesTinpetBus).length,
    nightModeLockedRooms: ROOM_MANIFESTS.filter((r) => r.guardrails.nightModeInkLocked).length,
    nations: {
      waterMobile: ROOM_MANIFESTS.filter((r) => r.supportedModalities.includes('POCKET_PDA')).length,
      airWebDock: ROOM_MANIFESTS.filter((r) => r.supportedModalities.includes('POCKET_STATION_DOCK')).length,
      earthShieldTv: ROOM_MANIFESTS.filter((r) => r.supportedModalities.includes('SHIELD_TV_10FT')).length,
      fireCarDesk: ROOM_MANIFESTS.filter((r) => r.supportedModalities.includes('CAR_DESK')).length,
    },
  };
}
