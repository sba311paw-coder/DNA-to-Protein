import type { AminoAcidGroup, MutationClassification } from './biology.ts';

export interface BaseStyle {
  bg: string;
  text: string;
  border: string;
  name: string;
}

export const BASE_STYLES: Record<string, BaseStyle> = {
  A: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    border: 'border-emerald-300',
    name: 'Adenine',
  },
  T: {
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    border: 'border-amber-300',
    name: 'Thymine',
  },
  U: {
    bg: 'bg-orange-100',
    text: 'text-orange-900',
    border: 'border-orange-400',
    name: 'Uracil',
  },
  C: {
    bg: 'bg-sky-50',
    text: 'text-sky-800',
    border: 'border-sky-300',
    name: 'Cytosine',
  },
  G: {
    bg: 'bg-indigo-50',
    text: 'text-indigo-800',
    border: 'border-indigo-300',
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
    borderClass: 'border-amber-700',
    textClass: 'text-white',
    swatchClass: 'bg-amber-600',
  },
  polar: {
    label: 'Polar',
    shortDesc: 'Water-friendly (uncharged) side chain',
    hex: '#0D9488',
    hexNum: 0x0d9488,
    bgClass: 'bg-teal-600',
    borderClass: 'border-teal-700',
    textClass: 'text-white',
    swatchClass: 'bg-teal-600',
  },
  acidic: {
    label: 'Acidic (-)',
    shortDesc: 'Negatively charged side chain',
    hex: '#DC2626',
    hexNum: 0xdc2626,
    bgClass: 'bg-red-600',
    borderClass: 'border-red-700',
    textClass: 'text-white',
    swatchClass: 'bg-red-600',
  },
  basic: {
    label: 'Basic (+)',
    shortDesc: 'Positively charged side chain',
    hex: '#2563EB',
    hexNum: 0x2563eb,
    bgClass: 'bg-blue-600',
    borderClass: 'border-blue-700',
    textClass: 'text-white',
    swatchClass: 'bg-blue-600',
  },
  stop: {
    label: 'Stop',
    shortDesc: 'Signals the ribosome to end translation',
    hex: '#475569',
    hexNum: 0x475569,
    bgClass: 'bg-slate-700',
    borderClass: 'border-slate-800',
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
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-300',
    symbol: '=',
  },
  silent: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-900',
    border: 'border-emerald-300',
    symbol: '=',
  },
  missense: {
    bg: 'bg-amber-50',
    text: 'text-amber-900',
    border: 'border-amber-300',
    symbol: '≠',
  },
  nonsense: {
    bg: 'bg-red-50',
    text: 'text-red-900',
    border: 'border-red-300',
    symbol: '■',
  },
  frameshift: {
    bg: 'bg-purple-50',
    text: 'text-purple-900',
    border: 'border-purple-300',
    symbol: '»',
  },
  'start-lost': {
    bg: 'bg-red-50',
    text: 'text-red-900',
    border: 'border-red-300',
    symbol: '×',
  },
  'start-gained': {
    bg: 'bg-sky-50',
    text: 'text-sky-900',
    border: 'border-sky-300',
    symbol: '+',
  },
  noncoding: {
    bg: 'bg-slate-100',
    text: 'text-slate-700',
    border: 'border-slate-300',
    symbol: '–',
  },
};
