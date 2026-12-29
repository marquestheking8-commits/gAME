/**
 * Curated GTA PS2-era NPC appearance & outfit generator.
 * Produces deterministic, color-coordinated, archetype-accurate pedestrian
 * configurations for Women, Gangsters, and Street Civilians so outfits look
 * intentional and street-authentic rather than random clashing colors.
 */

import { selectAnimPresetForNpc, type NpcAnimPresetId } from './npcAnimPresets';

export type NpcArchetype = 'woman' | 'gangster' | 'civilian';
export type GangFaction = 'grove' | 'ballas' | 'vagos' | 'mafia';

export type NpcHairStyle =
  | 'bob_layered'
  | 'long_waves'
  | 'high_ponytail'
  | 'twin_buns'
  | 'curly_volume'
  | 'taper_fade'
  | 'cornrows'
  | 'dread_locs'
  | 'pompadour'
  | 'cropped_cap';

export type NpcHatStyle =
  | 'none'
  | 'cap_forward'
  | 'cap_backward'
  | 'beanie'
  | 'bandana';

export type NpcTopStyle =
  | 'open_jacket'
  | 'cropped_jacket'
  | 'tank_top'
  | 'blouse_vneck'
  | 'hoodie'
  | 'varsity_jacket'
  | 'jersey'
  | 'flannel'
  | 'blazer';

export type NpcBottomStyle =
  | 'cargo_pants'
  | 'denim_jeans'
  | 'skirt_pleated'
  | 'skirt_pencil'
  | 'baggy_shorts'
  | 'track_pants';

export type NpcShoeStyle = 'sneakers' | 'boots' | 'wedges';
export type NpcFacialHair = 'none' | 'stubble' | 'goatee' | 'beard';
export type NpcEyewear = 'none' | 'sunglasses' | 'sport_shades';
export type NpcAccessory = 'none' | 'gold_chain' | 'silver_chain' | 'hoop_earrings';

export interface NpcBodyScale {
  heightScale: number;
  shoulderScale: number;
  waistScale: number;
  hipScale: number;
  neckRadiusScale: number;
  jawWidthScale: number;
}

export interface NpcAppearanceConfig {
  seed: number;
  archetype: NpcArchetype;
  gangFaction: GangFaction | null;
  isFemale: boolean;
  bodyScale: NpcBodyScale;
  skinColor: string;
  hairColor: string;
  lipColor: string;
  facialHair: NpcFacialHair;
  hairStyle: NpcHairStyle;
  hatStyle: NpcHatStyle;
  hatColor: string;
  hatAccentColor: string;
  topStyle: NpcTopStyle;
  bottomStyle: NpcBottomStyle;
  shoeStyle: NpcShoeStyle;
  shirtColor: string;
  undershirtColor: string;
  pantsColor: string;
  shoeColor: string;
  shoeAccent: string;
  eyewear: NpcEyewear;
  accessory: NpcAccessory;
  jerseyNumber: string;
  isCoordSet: boolean;
  /** GTA PS2 locomotion preset (idle/walk/run) matched to archetype & faction */
  animPreset: NpcAnimPresetId;
  /** Heuristic cohesion check (0-100) ensuring palette balance & compatibility */
  outfitHarmonyScore: number;
}

/** Deterministic 32-bit PRNG (Mulberry32) */
function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) ^ 0x9e3779b9) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  const idx = Math.floor(rng() * list.length) % list.length;
  return list[idx];
}

interface SkinProfile {
  skin: string;
  lipFemale: string;
  lipMale: string;
  naturalHair: readonly string[];
  dyedHair: readonly string[];
}

const SKIN_PROFILES: readonly SkinProfile[] = [
  {
    skin: '#f1c29b',
    lipFemale: '#b85d63',
    lipMale: '#c28471',
    naturalHair: ['#2b1e16', '#4a3121', '#7c5329', '#b88b4a'],
    dyedHair: ['#9a3412', '#d4a359', '#3b1d2a'],
  },
  {
    skin: '#e0ac84',
    lipFemale: '#a84b54',
    lipMale: '#b57762',
    naturalHair: ['#1c1614', '#38251a', '#593b25', '#8f6336'],
    dyedHair: ['#7f1d1d', '#c28c45', '#4c1d95'],
  },
  {
    skin: '#d89b72',
    lipFemale: '#9c4752',
    lipMale: '#aa6c59',
    naturalHair: ['#161312', '#261812', '#452b1c'],
    dyedHair: ['#854d0e', '#7c2d12', '#312e81'],
  },
  {
    skin: '#c68658',
    lipFemale: '#8d4349',
    lipMale: '#985d4c',
    naturalHair: ['#111113', '#1e1614', '#332018'],
    dyedHair: ['#78350f', '#581c87', '#991b1b'],
  },
  {
    skin: '#9d6239',
    lipFemale: '#773b42',
    lipMale: '#7d4b3d',
    naturalHair: ['#0d0d10', '#181414', '#261c18'],
    dyedHair: ['#713f12', '#4c1d95', '#7f1d1d'],
  },
  {
    skin: '#734427',
    lipFemale: '#623139',
    lipMale: '#5e392d',
    naturalHair: ['#09090b', '#141214', '#1f1715'],
    dyedHair: ['#581c87', '#7c2d12', '#3f2e21'],
  },
];

interface CuratedPalette {
  shirt: string;
  under: string;
  pants: string;
  shoe: string;
  shoeAccent: string;
  hat: string;
  hatAccent: string;
  isCoordSet?: boolean;
}

const WOMAN_OUTFIT_PALETTES: readonly CuratedPalette[] = [
  // Crisp West-Coast streetwear: burgundy cropped moto + white cami + indigo denim
  {
    shirt: '#7f1d1d',
    under: '#f8fafc',
    pants: '#1e3a5f',
    shoe: '#f1f5f9',
    shoeAccent: '#991b1b',
    hat: '#7f1d1d',
    hatAccent: '#f8fafc',
  },
  // Olive bomber/cropped jacket + cream top + charcoal skirt/jeans
  {
    shirt: '#3f6212',
    under: '#fef3c7',
    pants: '#1f2937',
    shoe: '#18181b',
    shoeAccent: '#a3e635',
    hat: '#365314',
    hatAccent: '#fef3c7',
  },
  // Vice/San Fierro chic coral-rose blouse + dark slate skirt/slacks
  {
    shirt: '#be185d',
    under: '#fdf2f8',
    pants: '#1e293b',
    shoe: '#1f2937',
    shoeAccent: '#f472b6',
    hat: '#1e293b',
    hatAccent: '#f472b6',
  },
  // Classic coastal teal tank/jacket + light sand chinos/skirt
  {
    shirt: '#0f766e',
    under: '#ecfeff',
    pants: '#d6c7b2',
    shoe: '#f8fafc',
    shoeAccent: '#14b8a6',
    hat: '#0f766e',
    hatAccent: '#ecfeff',
  },
  // Camel trench/jacket + black turtleneck + dark espresso jeans
  {
    shirt: '#92400e',
    under: '#18181b',
    pants: '#1c1917',
    shoe: '#451a03',
    shoeAccent: '#d97706',
    hat: '#78350f',
    hatAccent: '#fde68a',
  },
  // Downtown slate hoodie/track set + crisp white sneakers
  {
    shirt: '#334155',
    under: '#f1f5f9',
    pants: '#334155',
    shoe: '#f8fafc',
    shoeAccent: '#38bdf8',
    hat: '#1e293b',
    hatAccent: '#38bdf8',
    isCoordSet: true,
  },
  // Cobalt denim jacket + warm coral tank + black pleated skirt/pants
  {
    shirt: '#1d4ed8',
    under: '#fb7185',
    pants: '#111827',
    shoe: '#f8fafc',
    shoeAccent: '#2563eb',
    hat: '#1e3a8a',
    hatAccent: '#f8fafc',
  },
  // Deep plum knit top + warm stone/taupe bottom
  {
    shirt: '#6b21a8',
    under: '#faf5ff',
    pants: '#44403c',
    shoe: '#1c1917',
    shoeAccent: '#c084fc',
    hat: '#581c87',
    hatAccent: '#f3e8ff',
  },
];

const GANG_FACTION_PALETTES: Record<GangFaction, readonly CuratedPalette[]> = {
  // Grove Street Families (iconic PS2 emerald/forest green + crisp white/charcoal + khaki/denim)
  grove: [
    {
      shirt: '#14532d',
      under: '#f8fafc',
      pants: '#1f2937',
      shoe: '#f8fafc',
      shoeAccent: '#16a34a',
      hat: '#14532d',
      hatAccent: '#f8fafc',
    },
    {
      shirt: '#166534',
      under: '#f1f5f9',
      pants: '#57534e',
      shoe: '#18181b',
      shoeAccent: '#22c55e',
      hat: '#18181b',
      hatAccent: '#22c55e',
    },
    {
      shirt: '#15803d',
      under: '#ecfdf5',
      pants: '#1e3a5f',
      shoe: '#f8fafc',
      shoeAccent: '#15803d',
      hat: '#166534',
      hatAccent: '#ecfdf5',
    },
  ],
  // Ballas (iconic violet/plum + charcoal/black + white accents)
  ballas: [
    {
      shirt: '#581c87',
      under: '#f8fafc',
      pants: '#18181b',
      shoe: '#f1f5f9',
      shoeAccent: '#9333ea',
      hat: '#4c1d95',
      hatAccent: '#e9d5ff',
    },
    {
      shirt: '#4c1d95',
      under: '#e9d5ff',
      pants: '#3b0764',
      shoe: '#18181b',
      shoeAccent: '#a855f7',
      hat: '#18181b',
      hatAccent: '#9333ea',
      isCoordSet: true,
    },
    {
      shirt: '#6d28d9',
      under: '#18181b',
      pants: '#374151',
      shoe: '#f8fafc',
      shoeAccent: '#7c3aed',
      hat: '#581c87',
      hatAccent: '#f8fafc',
    },
  ],
  // Los Santos Vagos (warm golden ochre/mustard flannel + white tank + khaki chinos)
  vagos: [
    {
      shirt: '#b45309',
      under: '#fefce8',
      pants: '#a8997e',
      shoe: '#f8fafc',
      shoeAccent: '#eab308',
      hat: '#ca8a04',
      hatAccent: '#fef08a',
    },
    {
      shirt: '#a16207',
      under: '#f8fafc',
      pants: '#44403c',
      shoe: '#1c1917',
      shoeAccent: '#facc15',
      hat: '#1c1917',
      hatAccent: '#facc15',
    },
  ],
  // Leone / Forelli / Triad sharp dark tailored street mobsters
  mafia: [
    {
      shirt: '#1f2937',
      under: '#f8fafc',
      pants: '#111827',
      shoe: '#09090b',
      shoeAccent: '#64748b',
      hat: '#111827',
      hatAccent: '#94a3b8',
      isCoordSet: true,
    },
    {
      shirt: '#450a0a',
      under: '#f1f5f9',
      pants: '#1c1917',
      shoe: '#09090b',
      shoeAccent: '#991b1b',
      hat: '#1c1917',
      hatAccent: '#b91c1c',
    },
  ],
};

const CIVILIAN_OUTFIT_PALETTES: readonly CuratedPalette[] = [
  {
    shirt: '#7f1d1d',
    under: '#f8fafc',
    pants: '#334155',
    shoe: '#1e293b',
    shoeAccent: '#ef4444',
    hat: '#1e293b',
    hatAccent: '#ef4444',
  },
  {
    shirt: '#78350f',
    under: '#fef3c7',
    pants: '#1e3a8a',
    shoe: '#f8fafc',
    shoeAccent: '#2563eb',
    hat: '#78350f',
    hatAccent: '#fef3c7',
  },
  {
    shirt: '#0c4a6e',
    under: '#e0f2fe',
    pants: '#1f2937',
    shoe: '#f1f5f9',
    shoeAccent: '#0284c7',
    hat: '#0c4a6e',
    hatAccent: '#e0f2fe',
  },
  {
    shirt: '#431407',
    under: '#ffedd5',
    pants: '#374151',
    shoe: '#1f2937',
    shoeAccent: '#f97316',
    hat: '#292524',
    hatAccent: '#f97316',
  },
  {
    shirt: '#334155',
    under: '#f1f5f9',
    pants: '#57534e',
    shoe: '#18181b',
    shoeAccent: '#38bdf8',
    hat: '#334155',
    hatAccent: '#f1f5f9',
  },
  {
    shirt: '#065f46',
    under: '#d1fae5',
    pants: '#292524',
    shoe: '#e2e8f0',
    shoeAccent: '#34d399',
    hat: '#064e3b',
    hatAccent: '#d1fae5',
  },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function colorDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2);
}

/** Ensures hat + hair geometries never clip or conflict */
export function resolveCompatibleHatForHair(
  archetype: NpcArchetype,
  hairStyle: NpcHairStyle,
  requestedHat: NpcHatStyle
): { hatStyle: NpcHatStyle; hairStyle: NpcHairStyle } {
  if (requestedHat === 'none') {
    return { hatStyle: 'none', hairStyle };
  }

  // Twin buns, curly afro volume, and high pompadours sit high on crown -> never stack hats on top
  if (
    hairStyle === 'twin_buns' ||
    hairStyle === 'curly_volume' ||
    hairStyle === 'pompadour'
  ) {
    return { hatStyle: 'none', hairStyle };
  }

  // Bandanas pair cleanly with fades, cornrows, dreads, ponytails, or cropped hair
  if (requestedHat === 'bandana') {
    if (hairStyle === 'bob_layered' || hairStyle === 'long_waves') {
      return { hatStyle: 'bandana', hairStyle: 'high_ponytail' };
    }
    return { hatStyle: 'bandana', hairStyle };
  }

  // Caps & beanies tuck smoothly onto sleek/cropped crown hair or ponytails
  if (
    requestedHat === 'cap_forward' ||
    requestedHat === 'cap_backward' ||
    requestedHat === 'beanie'
  ) {
    if (archetype === 'woman') {
      return {
        hatStyle: requestedHat === 'beanie' ? 'beanie' : 'cap_forward',
        hairStyle: hairStyle === 'high_ponytail' ? 'high_ponytail' : 'bob_layered',
      };
    }
    return {
      hatStyle: requestedHat,
      hairStyle:
        hairStyle === 'dread_locs' || hairStyle === 'cornrows'
          ? hairStyle
          : 'cropped_cap',
    };
  }

  return { hatStyle: requestedHat, hairStyle };
}

/** Evaluates tonal contrast, hat-hair validity, and archetype cohesion (0-100) */
export function evaluateOutfitHarmony(config: Omit<NpcAppearanceConfig, 'outfitHarmonyScore'>): number {
  let score = 70;

  // 1. Shirt vs pants should have clean separation unless deliberately a matching tracksuit/suit coord
  const torsoBottomDiff = colorDistance(config.shirtColor, config.pantsColor);
  if (config.isCoordSet) {
    score += 12;
  } else if (torsoBottomDiff >= 38) {
    score += 12;
  } else {
    score -= 22;
  }

  // 2. Undershirt contrast against overshirt/jacket
  const underDiff = colorDistance(config.shirtColor, config.undershirtColor);
  if (underDiff >= 75) {
    score += 8;
  } else if (underDiff < 35) {
    score -= 10;
  }

  // 3. Shoe accent relates harmoniously to shirt, undershirt, or hat
  const minAccentEcho = Math.min(
    colorDistance(config.shoeAccent, config.shirtColor),
    colorDistance(config.shoeAccent, config.undershirtColor),
    colorDistance(config.shoeAccent, config.hatColor)
  );
  if (minAccentEcho < 145) {
    score += 6;
  }

  // 4. Hat + hair compatibility check
  const compat = resolveCompatibleHatForHair(config.archetype, config.hairStyle, config.hatStyle);
  if (compat.hatStyle !== config.hatStyle) {
    score -= 25;
  } else {
    score += 4;
  }

  return Math.max(0, Math.min(100, score));
}

export interface GenerateNpcOptions {
  archetype?: NpcArchetype;
  gangFaction?: GangFaction;
}

/**
 * Generates a curated, deterministic GTA PS2 NPC appearance from an integer seed.
 */
export function generateNpcAppearance(
  seed: number,
  options: GenerateNpcOptions = {}
): NpcAppearanceConfig {
  const rng = createSeededRng(seed * 7919 + 131);

  // Determine archetype with rich street diversity if not explicitly specified:
  // ~40% woman, ~35% gangster, ~25% civilian
  const archRoll = rng();
  const archetype: NpcArchetype =
    options.archetype ??
    (archRoll < 0.4 ? 'woman' : archRoll < 0.75 ? 'gangster' : 'civilian');

  const isFemale = archetype === 'woman';
  const gangFaction: GangFaction | null =
    archetype === 'gangster'
      ? options.gangFaction ?? pick(rng, ['grove', 'ballas', 'vagos', 'mafia'] as const)
      : null;

  const skinProfile = pick(rng, SKIN_PROFILES);
  const useDyed = isFemale && rng() < 0.22;
  const hairColor = useDyed
    ? pick(rng, skinProfile.dyedHair)
    : pick(rng, skinProfile.naturalHair);

  let palette: CuratedPalette;
  let topStyle: NpcTopStyle;
  let bottomStyle: NpcBottomStyle;
  let shoeStyle: NpcShoeStyle;
  let hairStyle: NpcHairStyle;
  let hatStyle: NpcHatStyle;
  let facialHair: NpcFacialHair;
  let eyewear: NpcEyewear;
  let accessory: NpcAccessory;
  let bodyScale: NpcBodyScale;

  if (archetype === 'woman') {
    palette = pick(rng, WOMAN_OUTFIT_PALETTES);
    hairStyle = pick(rng, [
      'bob_layered',
      'long_waves',
      'high_ponytail',
      'twin_buns',
      'curly_volume',
    ] as const);

    const styleVariant = rng();
    if (styleVariant < 0.34) {
      // Casual street chic: cropped jacket + skirt or denim
      topStyle = 'cropped_jacket';
      bottomStyle = rng() < 0.58 ? 'skirt_pleated' : 'denim_jeans';
      shoeStyle = bottomStyle === 'skirt_pleated' ? 'boots' : 'sneakers';
    } else if (styleVariant < 0.68) {
      // Sporty PS2 street: tank top or hoodie + fitted track pants / denim
      topStyle = rng() < 0.5 ? 'tank_top' : 'hoodie';
      bottomStyle = rng() < 0.45 ? 'track_pants' : 'denim_jeans';
      shoeStyle = 'sneakers';
    } else {
      // Uptown rich ped (`hfyri` / `bfyri` vibe): V-neck blouse + pencil skirt + wedges
      topStyle = 'blouse_vneck';
      bottomStyle = rng() < 0.68 ? 'skirt_pencil' : 'denim_jeans';
      shoeStyle = 'wedges';
    }

    const wantedHat: NpcHatStyle =
      rng() < 0.24 ? pick(rng, ['cap_forward', 'beanie', 'bandana'] as const) : 'none';
    const resolved = resolveCompatibleHatForHair('woman', hairStyle, wantedHat);
    hairStyle = resolved.hairStyle;
    hatStyle = resolved.hatStyle;

    facialHair = 'none';
    eyewear = rng() < 0.28 ? 'sunglasses' : 'none';
    accessory = rng() < 0.55 ? 'hoop_earrings' : rng() < 0.78 ? 'silver_chain' : 'none';

    const heightJitter = 0.96 + rng() * 0.04;
    bodyScale = {
      heightScale: Number(heightJitter.toFixed(3)),
      shoulderScale: 0.87,
      waistScale: 0.79,
      hipScale: 1.03,
      neckRadiusScale: 0.86,
      jawWidthScale: 0.89,
    };
  } else if (archetype === 'gangster') {
    const faction = gangFaction!;
    palette = pick(rng, GANG_FACTION_PALETTES[faction]);

    if (faction === 'mafia') {
      topStyle = 'blazer';
      bottomStyle = 'denim_jeans';
      shoeStyle = 'boots';
      hairStyle = pick(rng, ['pompadour', 'taper_fade'] as const);
      hatStyle = 'none';
      facialHair = pick(rng, ['stubble', 'goatee'] as const);
      eyewear = rng() < 0.55 ? 'sunglasses' : 'none';
      accessory = 'silver_chain';
    } else if (faction === 'vagos') {
      topStyle = rng() < 0.62 ? 'flannel' : 'tank_top';
      bottomStyle = rng() < 0.55 ? 'cargo_pants' : 'baggy_shorts';
      shoeStyle = 'sneakers';
      hairStyle = pick(rng, ['taper_fade', 'cornrows', 'cropped_cap'] as const);
      const wantedHat: NpcHatStyle = pick(rng, [
        'bandana',
        'cap_backward',
        'bandana',
        'none',
      ] as const);
      const resolved = resolveCompatibleHatForHair('gangster', hairStyle, wantedHat);
      hairStyle = resolved.hairStyle;
      hatStyle = resolved.hatStyle;
      facialHair = pick(rng, ['goatee', 'stubble', 'none'] as const);
      eyewear = rng() < 0.45 ? 'sport_shades' : 'none';
      accessory = 'gold_chain';
    } else {
      // Grove or Ballas: hoodies, varsity jackets, jerseys, flannels + bandanas/caps/beanies/dreads
      topStyle = pick(rng, [
        'hoodie',
        'varsity_jacket',
        'jersey',
        'flannel',
      ] as const);
      bottomStyle =
        topStyle === 'jersey' && rng() < 0.55
          ? 'baggy_shorts'
          : pick(rng, ['denim_jeans', 'cargo_pants', 'track_pants'] as const);
      shoeStyle = 'sneakers';
      hairStyle = pick(rng, [
        'dread_locs',
        'cornrows',
        'taper_fade',
        'cropped_cap',
      ] as const);
      const wantedHat: NpcHatStyle = pick(rng, [
        'bandana',
        'cap_backward',
        'cap_forward',
        'beanie',
        'none',
      ] as const);
      const resolved = resolveCompatibleHatForHair('gangster', hairStyle, wantedHat);
      hairStyle = resolved.hairStyle;
      hatStyle = resolved.hatStyle;
      facialHair = pick(rng, ['beard', 'goatee', 'stubble'] as const);
      eyewear = rng() < 0.3 ? 'sport_shades' : 'none';
      accessory = rng() < 0.72 ? 'gold_chain' : 'silver_chain';
    }

    const heightJitter = 0.99 + rng() * 0.05;
    bodyScale = {
      heightScale: Number(heightJitter.toFixed(3)),
      shoulderScale: faction === 'mafia' ? 1.02 : 1.05,
      waistScale: 1.02,
      hipScale: 1.0,
      neckRadiusScale: 1.04,
      jawWidthScale: 1.03,
    };
  } else {
    // Street Civilian
    palette = pick(rng, CIVILIAN_OUTFIT_PALETTES);
    topStyle = pick(rng, ['open_jacket', 'hoodie', 'flannel'] as const);
    bottomStyle = pick(rng, ['cargo_pants', 'denim_jeans', 'track_pants'] as const);
    shoeStyle = rng() < 0.25 ? 'boots' : 'sneakers';
    hairStyle = pick(rng, ['taper_fade', 'pompadour', 'cropped_cap', 'cornrows'] as const);
    const wantedHat: NpcHatStyle =
      rng() < 0.3 ? pick(rng, ['cap_forward', 'beanie'] as const) : 'none';
    const resolved = resolveCompatibleHatForHair('civilian', hairStyle, wantedHat);
    hairStyle = resolved.hairStyle;
    hatStyle = resolved.hatStyle;
    facialHair = pick(rng, ['none', 'stubble', 'goatee'] as const);
    eyewear = rng() < 0.2 ? 'sunglasses' : 'none';
    accessory = 'none';

    const heightJitter = 0.98 + rng() * 0.04;
    bodyScale = {
      heightScale: Number(heightJitter.toFixed(3)),
      shoulderScale: 1.0,
      waistScale: 1.0,
      hipScale: 1.0,
      neckRadiusScale: 1.0,
      jawWidthScale: 1.0,
    };
  }

  const jerseyNumber = pick(rng, ['7', '23', '18', '04', '92'] as const);
  const animPreset = selectAnimPresetForNpc(archetype, gangFaction, seed, topStyle, bottomStyle);

  const draft: Omit<NpcAppearanceConfig, 'outfitHarmonyScore'> = {
    seed,
    archetype,
    gangFaction,
    isFemale,
    bodyScale,
    skinColor: skinProfile.skin,
    hairColor,
    lipColor: isFemale ? skinProfile.lipFemale : skinProfile.lipMale,
    facialHair,
    hairStyle,
    hatStyle,
    hatColor: palette.hat,
    hatAccentColor: palette.hatAccent,
    topStyle,
    bottomStyle,
    shoeStyle,
    shirtColor: palette.shirt,
    undershirtColor: palette.under,
    pantsColor: palette.pants,
    shoeColor: palette.shoe,
    shoeAccent: palette.shoeAccent,
    eyewear,
    accessory,
    jerseyNumber,
    isCoordSet: Boolean(palette.isCoordSet),
    animPreset,
  };

  return {
    ...draft,
    outfitHarmonyScore: evaluateOutfitHarmony(draft),
  };
}

/**
 * Generates a balanced street roster guaranteeing prominent Women, Gangsters
 * (across factions), and Civilians right near spawn.
 */
export function buildInitialCityPedRoster(poolSize: number): NpcAppearanceConfig[] {
  const scriptedFirst: Array<{
    archetype: NpcArchetype;
    faction?: GangFaction;
    seed: number;
    animPreset?: NpcAnimPresetId;
  }> = [
    // Slot 0: Woman right on the front sidewalk in front of player spawn (`sexywoman` runway sway!)
    { archetype: 'woman', seed: 104, animPreset: 'sexywoman' },
    // Slot 1: Grove Street Gangster (armed, iconic `gang1` West Coast lean!)
    { archetype: 'gangster', faction: 'grove', seed: 207, animPreset: 'gang1' },
    // Slot 2: Woman (classic `woman` natural hip sway)
    { archetype: 'woman', seed: 318, animPreset: 'woman' },
    // Slot 3: Ballas Gangster (`gang2` puffed-chest territorial strut!)
    { archetype: 'gangster', faction: 'ballas', seed: 412, animPreset: 'gang2' },
    // Slot 4: Woman (sporty `busywoman` brisk commuter)
    { archetype: 'woman', seed: 529, animPreset: 'busywoman' },
    // Slot 5: Vagos Gangster (armed micro_uzi, `vagos` laid-back cruise)
    { archetype: 'gangster', faction: 'vagos', seed: 633, animPreset: 'vagos' },
    // Slot 6: Street Civilian (`oldman` hunched shuffle)
    { archetype: 'civilian', seed: 741, animPreset: 'oldman' },
    // Slot 7: Mafia Gangster (`mafia` sharp formal upright stride)
    { archetype: 'gangster', faction: 'mafia', seed: 855, animPreset: 'mafia' },
    // Slot 8: Athletic Jogger
    { archetype: 'civilian', seed: 912, animPreset: 'jogger' },
    // Slot 9: Heavy waddle pedestrian
    { archetype: 'civilian', seed: 964, animPreset: 'fatman' },
    // Slot 10: Patrol cop stride
    { archetype: 'civilian', seed: 1021, animPreset: 'cop' },
    // Slot 11: Staggering drunk pedestrian
    { archetype: 'civilian', seed: 1089, animPreset: 'drunkman' },
  ];

  const roster: NpcAppearanceConfig[] = [];
  for (let i = 0; i < poolSize; i++) {
    if (i < scriptedFirst.length) {
      const slot = scriptedFirst[i];
      const generated = generateNpcAppearance(slot.seed, {
        archetype: slot.archetype,
        gangFaction: slot.faction,
      });
      roster.push(
        slot.animPreset ? { ...generated, animPreset: slot.animPreset } : generated
      );
    } else {
      roster.push(generateNpcAppearance(1000 + i * 37));
    }
  }
  return roster;
}
