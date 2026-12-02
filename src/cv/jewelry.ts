import type { MetalId, StyleId } from '../types'

export interface Metal {
  id: MetalId
  label: string
  base: string
  hi: string
  lo: string
  spec: string
}

export const METALS: Metal[] = [
  { id: 'rose', label: '18k Rose Gold', base: '#D4A08A', hi: '#F6D9C8', lo: '#8A5B48', spec: '#FFF3EA' },
  { id: 'yellow', label: 'Yellow Gold', base: '#D6AE3E', hi: '#FBE38E', lo: '#8B6A12', spec: '#FFF8D6' },
  { id: 'silver', label: 'Sterling · Platinum', base: '#C4C9CF', hi: '#F4F6F8', lo: '#6C737A', spec: '#FFFFFF' },
  { id: 'obsidian', label: 'Obsidian Titanium', base: '#2A2A30', hi: '#6E6E80', lo: '#050506', spec: '#DADAFF' },
]
export const METAL = Object.fromEntries(METALS.map((m) => [m.id, m])) as Record<MetalId, Metal>

export const STYLES: { id: StyleId; label: string }[] = [
  { id: 'hoop', label: 'Hoop' },
  { id: 'captive', label: 'Captive Bead' },
  { id: 'clicker', label: 'Clicker' },
  { id: 'stud', label: 'Stud' },
  { id: 'gem', label: 'Gem Stud' },
  { id: 'curved', label: 'Curved Barbell' },
]
