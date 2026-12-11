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

export const ROOM_MANIFESTS: readonly RoomDescriptor[] = [
  {
    id: 'room.kid_arcade',
    title: '64-Bit Atari Arcade (Kid Wing)',
    shell: 'SpatialRoomShell',
    supportedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK', 'SHIELD_TV_10FT'],
    usesEngine64Bit: true,
    usesTinpetBus: true,
    capabilities: ['room.arcade.launch', 'room.arcade.highscores'],
    vaultStores: ['pocket_pda_arcade_v51:KID'],
    guardrails: {
      nightModeInkLocked: true,
      antiSpoilerProtected: true,
      sabbathPacingAware: true,
      offlineZeroExternalAssets: true,
    },
    testIds: ['mark51-engine-math', 'mark51-dual-wing-scores'],
  },
  {
    id: 'room.wednesday_parlor',
    title: "Wednesday's 64-Bit Thinking Parlor",
    shell: 'SpatialRoomShell',
    supportedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK', 'SHIELD_TV_10FT'],
    usesEngine64Bit: true,
    usesTinpetBus: true,
    capabilities: ['room.parlor.chess', 'room.parlor.words', 'room.parlor.palm'],
    vaultStores: ['pocket-library-chess-v1', 'pocket-library-words-game-v1', 'pocket_pda_arcade_v51:PARLOR'],
    guardrails: {
      nightModeInkLocked: true,
      antiSpoilerProtected: true,
      sabbathPacingAware: true,
      offlineZeroExternalAssets: true,
    },
    testIds: ['parlor-chess-words', 'mark51-dual-wing-scores'],
  },
  {
    id: 'room.genesis_storybook',
    title: '14-Spread Genesis Watercolor Storybook',
    shell: 'ProtectedSurface',
    supportedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK', 'SHIELD_TV_10FT'],
    usesEngine64Bit: false,
    usesTinpetBus: false,
    capabilities: [],
    vaultStores: ['storybook_bookmark_v1'],
    guardrails: {
      nightModeInkLocked: true,
      antiSpoilerProtected: false,
      sabbathPacingAware: true,
      offlineZeroExternalAssets: true,
    },
    testIds: ['genesis-storybook-protected'],
  },
  {
    id: 'room.diagnostics_omnitrix',
    title: 'Private Diagnostics & Omnitrix 4-OS Core',
    shell: 'SpatialRoomShell',
    supportedModalities: ['POCKET_PDA', 'POCKET_STATION_DOCK', 'SHIELD_TV_10FT', 'CAR_DESK'],
    usesEngine64Bit: false,
    usesTinpetBus: true,
    capabilities: ['system.kernel.status', 'device.gps_ublox.get_fix', 'device.shield_tv.status'],
    vaultStores: ['bus_audit_log'],
    guardrails: {
      nightModeInkLocked: true,
      antiSpoilerProtected: true,
      sabbathPacingAware: false,
      offlineZeroExternalAssets: true,
    },
    testIds: ['tinpet-sprint2', 'mark51-omnitrix-shield'],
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
