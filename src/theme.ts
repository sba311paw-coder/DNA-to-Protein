import type { AminoAcidGroup, MutationClassification } from './biology.ts';

export interface BaseStyle {
  bg: string;
  text: string;
  border: string;
  name: string;
}

export const BASE_STYLES: Record<string, BaseStyle> = {
  A: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    text: 'text-emerald-800 dark:text-emerald-300',
    border: 'border-emerald-300 dark:border-emerald-700',
    name: 'Adenine',
  },
  T: {
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    text: 'text-amber-800 dark:text-amber-300',
    border: 'border-amber-300 dark:border-amber-700',
    name: 'Thymine',
  },
  U: {
    bg: 'bg-orange-100 dark:bg-orange-950/70',
    text: 'text-orange-900 dark:text-orange-300',
    border: 'border-orange-400 dark:border-orange-700',
    name: 'Uracil',
  },
  C: {
    bg: 'bg-sky-50 dark:bg-sky-950/60',
    text: 'text-sky-800 dark:text-sky-300',
    border: 'border-sky-300 dark:border-sky-700',
    name: 'Cytosine',
  },
  G: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/60',
    text: 'text-indigo-800 dark:text-indigo-300',
    border: 'border-indigo-300 dark:border-indigo-700',
    name: 'Guanine',
  },
};

export interface GroupVisual {
  label: string;
  shortDesc: string;
  hex: string;
  hexNum: number;
  bgClass: string;
  borderClass: string;
  textClass: string;
  swatchClass: string;
}

export const AMINO_GROUP_VISUALS: Record<AminoAcidGroup, GroupVisual> = {
  nonpolar: {
    label: 'Nonpolar',
    shortDesc: 'Water-fearing (hydrophobic) side chain',
    hex: '#D97706',
    hexNum: 0xd97706,
    bgClass: 'bg-amber-600',
    borderClass: 'border-amber-700 dark:border-amber-500',
    textClass: 'text-white',
    swatchClass: 'bg-amber-600',
  },
  polar: {
    label: 'Polar',
    shortDesc: 'Water-friendly (uncharged) side chain',
    hex: '#0D9488',
    hexNum: 0x0d9488,
    bgClass: 'bg-teal-600',
    borderClass: 'border-teal-700 dark:border-teal-500',
    textClass: 'text-white',
    swatchClass: 'bg-teal-600',
  },
  acidic: {
    label: 'Acidic (-)',
    shortDesc: 'Negatively charged side chain',
    hex: '#DC2626',
    hexNum: 0xdc2626,
    bgClass: 'bg-red-600',
    borderClass: 'border-red-700 dark:border-red-500',
    textClass: 'text-white',
    swatchClass: 'bg-red-600',
  },
  basic: {
    label: 'Basic (+)',
    shortDesc: 'Positively charged side chain',
    hex: '#2563EB',
    hexNum: 0x2563eb,
    bgClass: 'bg-blue-600',
    borderClass: 'border-blue-700 dark:border-blue-500',
    textClass: 'text-white',
    swatchClass: 'bg-blue-600',
  },
  stop: {
    label: 'Stop',
    shortDesc: 'Signals the ribosome to end translation',
    hex: '#475569',
    hexNum: 0x475569,
    bgClass: 'bg-slate-700',
    borderClass: 'border-slate-800 dark:border-slate-500',
    textClass: 'text-white',
    swatchClass: 'bg-slate-700',
  },
};

export interface MutationBadgeStyle {
  bg: string;
  text: string;
  border: string;
  symbol: string;
}

export const MUTATION_STYLES: Record<MutationClassification, MutationBadgeStyle> = {
  none: {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-200',
    border: 'border-slate-300 dark:border-slate-600',
    symbol: '=',
  },
  silent: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/60',
    text: 'text-emerald-900 dark:text-emerald-200',
    border: 'border-emerald-300 dark:border-emerald-700',
    symbol: '=',
  },
  missense: {
    bg: 'bg-amber-50 dark:bg-amber-950/60',
    text: 'text-amber-900 dark:text-amber-200',
    border: 'border-amber-300 dark:border-amber-700',
    symbol: '≠',
  },
  nonsense: {
    bg: 'bg-red-50 dark:bg-red-950/60',
    text: 'text-red-900 dark:text-red-200',
    border: 'border-red-300 dark:border-red-700',
    symbol: '■',
  },
  frameshift: {
    bg: 'bg-purple-50 dark:bg-purple-950/60',
    text: 'text-purple-900 dark:text-purple-200',
    border: 'border-purple-300 dark:border-purple-700',
    symbol: '»',
  },
  'start-lost': {
    bg: 'bg-red-50 dark:bg-red-950/60',
    text: 'text-red-900 dark:text-red-200',
    border: 'border-red-300 dark:border-red-700',
    symbol: '×',
  },
  'start-gained': {
    bg: 'bg-sky-50 dark:bg-sky-950/60',
    text: 'text-sky-900 dark:text-sky-200',
    border: 'border-sky-300 dark:border-sky-700',
    symbol: '+',
  },
  noncoding: {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-700 dark:text-slate-200',
    border: 'border-slate-300 dark:border-slate-600',
    symbol: '–',
  },
};
