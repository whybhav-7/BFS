import type { GraphPreset } from './types.js';

export const GRAPH_PRESETS: GraphPreset[] = [
  {
    id: 'transit-ring',
    name: 'Transit Ring',
    subtitle: '10 vertices · 13 edges · cycles & levels',
    defaultStartId: 'A',
    vertices: [
      { id: 'A', label: 'A', role: 'Hub' },
      { id: 'B', label: 'B', role: 'North' },
      { id: 'C', label: 'C', role: 'East' },
      { id: 'D', label: 'D', role: 'West' },
      { id: 'E', label: 'E', role: 'Park' },
      { id: 'F', label: 'F', role: 'Dock' },
      { id: 'G', label: 'G', role: 'Plaza' },
      { id: 'H', label: 'H', role: 'Ridge' },
      { id: 'I', label: 'I', role: 'Tower' },
      { id: 'J', label: 'J', role: 'Gate' },
    ],
    edges: [
      { from: 'A', to: 'B' },
      { from: 'A', to: 'C' },
      { from: 'A', to: 'D' },
      { from: 'B', to: 'E' },
      { from: 'B', to: 'F' },
      { from: 'C', to: 'F' },
      { from: 'C', to: 'G' },
      { from: 'D', to: 'G' },
      { from: 'D', to: 'H' },
      { from: 'E', to: 'I' },
      { from: 'F', to: 'I' },
      { from: 'G', to: 'J' },
      { from: 'H', to: 'J' },
    ],
  },
  {
    id: 'campus-tree',
    name: 'Branching Tree',
    subtitle: '9 vertices · 8 edges · pure hierarchy',
    defaultStartId: 'A',
    vertices: [
      { id: 'A', label: 'A', role: 'Root' },
      { id: 'B', label: 'B', role: 'Wing 1' },
      { id: 'C', label: 'C', role: 'Wing 2' },
      { id: 'D', label: 'D', role: 'Lab 1' },
      { id: 'E', label: 'E', role: 'Lab 2' },
      { id: 'F', label: 'F', role: 'Hall 1' },
      { id: 'G', label: 'G', role: 'Hall 2' },
      { id: 'H', label: 'H', role: 'Suite' },
      { id: 'I', label: 'I', role: 'Annex' },
    ],
    edges: [
      { from: 'A', to: 'B' },
      { from: 'A', to: 'C' },
      { from: 'B', to: 'D' },
      { from: 'B', to: 'E' },
      { from: 'C', to: 'F' },
      { from: 'C', to: 'G' },
      { from: 'E', to: 'H' },
      { from: 'F', to: 'I' },
    ],
  },
  {
    id: 'diamond-mesh',
    name: 'Diamond Mesh',
    subtitle: '8 vertices · 11 edges · shortest paths',
    defaultStartId: 'S',
    vertices: [
      { id: 'S', label: 'S', role: 'Source' },
      { id: 'A', label: 'A', role: 'Relay' },
      { id: 'B', label: 'B', role: 'Relay' },
      { id: 'C', label: 'C', role: 'Bridge' },
      { id: 'D', label: 'D', role: 'Bridge' },
      { id: 'E', label: 'E', role: 'Node' },
      { id: 'F', label: 'F', role: 'Node' },
      { id: 'T', label: 'T', role: 'Target' },
    ],
    edges: [
      { from: 'S', to: 'A' },
      { from: 'S', to: 'B' },
      { from: 'A', to: 'B' },
      { from: 'A', to: 'C' },
      { from: 'A', to: 'D' },
      { from: 'B', to: 'D' },
      { from: 'C', to: 'E' },
      { from: 'C', to: 'D' },
      { from: 'D', to: 'F' },
      { from: 'E', to: 'T' },
      { from: 'F', to: 'T' },
    ],
  },
];

export function findPresetById(id: string): GraphPreset | undefined {
  return GRAPH_PRESETS.find((preset) => preset.id === id);
}

export function getPresetById(id: string): GraphPreset {
  return findPresetById(id) ?? GRAPH_PRESETS[0];
}
