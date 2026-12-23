export type ThemeId = 'classic' | 'ember' | 'indigo' | 'emerald';

export type MemoryProfile = 'ultra-low' | 'balanced' | 'sharp';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  swatch: string;
  darkDot: string;
}

export const THEME_DEFINITIONS: ThemeDefinition[] = [
  {
    id: 'classic',
    name: 'Classic',
    description: 'Clean slate & blue',
    swatch: 'linear-gradient(135deg, #3584e4 0%, #62a0ea 100%)',
    darkDot: '#1e1e22',
  },
  {
    id: 'ember',
    name: 'Ember',
    description: 'Orange logo palette',
    swatch: 'linear-gradient(135deg, #FF001B 0%, #FF2B00 48%, #FF8500 100%)',
    darkDot: '#05052F',
  },
  {
    id: 'indigo',
    name: 'Indigo',
    description: 'Electric #635bff',
    swatch: 'linear-gradient(135deg, #4338ca 0%, #635bff 55%, #8b5cf6 100%)',
    darkDot: '#0c0c1f',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    description: 'Calm forest green',
    swatch: 'linear-gradient(135deg, #047857 0%, #059669 50%, #10b981 100%)',
    darkDot: '#071411',
  },
];

export interface MemoryProfileConfig {
  id: MemoryProfile;
  label: string;
  caption: string;
  dprMultiplier: number;
  bufferPadding: number;
}

export const MEMORY_PROFILES: MemoryProfileConfig[] = [
  {
    id: 'ultra-low',
    label: 'Ultra-Low',
    caption: '1× DPR, minimal buffer',
    dprMultiplier: 1,
    bufferPadding: 0,
  },
  {
    id: 'balanced',
    label: 'Balanced',
    caption: '1.5× DPR, <200 MB target',
    dprMultiplier: 1.5,
    bufferPadding: 1,
  },
  {
    id: 'sharp',
    label: 'Sharp',
    caption: '2× DPR, wider preload',
    dprMultiplier: 2,
    bufferPadding: 2,
  },
];

export function isValidTheme(value: string | null | undefined): value is ThemeId {
  return value === 'classic' || value === 'ember' || value === 'indigo' || value === 'emerald';
}

export function getMemoryProfileConfig(profile: MemoryProfile): MemoryProfileConfig {
  return MEMORY_PROFILES.find((p) => p.id === profile) ?? MEMORY_PROFILES[1];
}
