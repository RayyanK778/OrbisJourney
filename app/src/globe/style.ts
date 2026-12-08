// The map style: what is drawn, in which order, and how it looks.
//
// Drawing order, bottom to top:
//   ocean → land → territory fills → territory borders → grouping outline → highlight
//   → sea mask → coastline → labels
//
// The sea mask is the ocean drawn again above the territories. It hides the parts of the
// source shapes that spill past the coast (blueprint Finding 10) without changing the
// shapes themselves, so their areas and sources stay exactly as recorded.
//
// Territories are drawn twice, in buffers "a" and "b". A year change fills the hidden
// buffer and crossfades to it (blueprint section 5.3: crossfade, never morph).
import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';
import latin from '@fontsource/noto-serif/files/noto-serif-latin-600-normal.woff2?url';
import latinExt from '@fontsource/noto-serif/files/noto-serif-latin-ext-600-normal.woff2?url';
import vietnamese from '@fontsource/noto-serif/files/noto-serif-vietnamese-600-normal.woff2?url';
import { LAND } from '../lib/colors.ts';

export const BUFFERS = ['a', 'b'] as const;
export type Buffer = (typeof BUFFERS)[number];

export const FILL_OPACITY = 0.82;
export const FADE_MS = 220;
export const LABEL_FONT = 'Noto Serif SemiBold';

export const COLORS = {
  ocean: '#1b3a52',
  land: LAND,
  coast: '#3f6580',
  selected: '#c8102e',
  hover: '#fffdf5',
  grouping: '#6b1420',
  label: '#2b1d12',
  labelHalo: 'rgba(250, 245, 230, 0.82)',
};

export const territorySource = (b: Buffer) => `territories-${b}`;
export const fillLayer = (b: Buffer) => `fill-${b}`;
const borderLayer = (b: Buffer) => `border-${b}`;
export const highlightLayer = (b: Buffer) => `highlight-${b}`;
/** The paint properties a crossfade animates, with their value when the buffer is shown. */
export const fadeLayers = (b: Buffer) => [
  { id: fillLayer(b), property: 'fill-opacity', shown: FILL_OPACITY },
  { id: borderLayer(b), property: 'line-opacity', shown: 1 },
] as const;

const EMPTY = { type: 'FeatureCollection' as const, features: [] };
const fade = { duration: FADE_MS, delay: 0 };
const state = (key: string): ExpressionSpecification => ['boolean', ['feature-state', key], false];

/** Font ranges as Fontsource splits them (see @fontsource/noto-serif/600.css). */
const FONT_FILES = [
  {
    url: latin,
    ranges: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  },
  {
    url: latinExt,
    ranges: 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
  },
  {
    url: vietnamese,
    ranges: 'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB',
  },
];

function territoryLayers(b: Buffer): LayerSpecification[] {
  const source = territorySource(b);
  return [
    {
      id: fillLayer(b),
      type: 'fill',
      source,
      paint: { 'fill-color': ['get', 'c'], 'fill-opacity': 0, 'fill-opacity-transition': fade },
    },
    {
      id: borderLayer(b),
      type: 'line',
      source,
      paint: {
        // Lower confidence: fainter, softer borders
        'line-color': ['match', ['get', 'q'], 1, 'rgba(62, 42, 26, 0.4)', 2, 'rgba(62, 42, 26, 0.6)', 'rgba(52, 34, 20, 0.8)'],
        'line-blur': ['match', ['get', 'q'], 1, 1.6, 2, 0.6, 0],
        'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.6, 6, 1.6],
        'line-opacity': 0,
        'line-opacity-transition': fade,
      },
    },
  ];
}

function highlightLayers(b: Buffer): LayerSpecification {
  return {
    id: highlightLayer(b),
    type: 'line',
    source: territorySource(b),
    layout: { visibility: b === 'a' ? 'visible' : 'none', 'line-join': 'round' },
    paint: {
      'line-color': ['case', state('selected'), COLORS.selected, COLORS.hover],
      'line-width': ['case', state('selected'), 2.4, 1.8],
      'line-opacity': ['case', ['any', state('selected'), state('hover')], 1, 0],
    },
  };
}

export function createStyle(): StyleSpecification {
  const absolute = (url: string) => new URL(url, location.href).href;
  return {
    version: 8,
    projection: { type: 'globe' },
    'font-faces': {
      [LABEL_FONT]: FONT_FILES.map(f => ({ url: absolute(f.url), 'unicode-range': f.ranges.split(',') })),
    },
    sky: {
      'sky-color': '#050913',
      'horizon-color': '#24486e',
      'fog-color': '#24486e',
      'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 1, 4, 0.8, 7, 0],
    },
    sources: {
      land: { type: 'geojson', data: absolute('data/land.json'), attribution: '<a href="https://www.naturalearthdata.com/">Natural Earth</a>' },
      sea: { type: 'geojson', data: absolute('data/sea.json') },
      ...Object.fromEntries(BUFFERS.map(b => [territorySource(b), {
        type: 'geojson' as const,
        data: EMPTY,
        promoteId: 'n',
        attribution: '<a href="https://github.com/Seshat-Global-History-Databank/cliopatria">Cliopatria</a> (CC BY 4.0)',
      }])),
      groupings: { type: 'geojson', data: EMPTY },
      labels: { type: 'geojson', data: EMPTY },
    },
    layers: [
      { id: 'ocean', type: 'background', paint: { 'background-color': COLORS.ocean } },
      { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': COLORS.land } },
      ...BUFFERS.flatMap(territoryLayers),
      {
        id: 'groupings',
        type: 'line',
        source: 'groupings',
        layout: { 'line-join': 'round' },
        paint: { 'line-color': COLORS.grouping, 'line-width': 2, 'line-dasharray': [2, 1.5], 'line-opacity': 0.9 },
      },
      ...BUFFERS.map(highlightLayers),
      { id: 'sea', type: 'fill', source: 'sea', paint: { 'fill-color': COLORS.ocean } },
      { id: 'coast', type: 'line', source: 'land', paint: { 'line-color': COLORS.coast, 'line-width': ['interpolate', ['linear'], ['zoom'], 1, 0.4, 6, 1] } },
      {
        id: 'labels',
        type: 'symbol',
        source: 'labels',
        layout: {
          'text-field': ['get', 'l'],
          'text-font': [LABEL_FONT],
          // Larger territories get larger labels and are placed first when labels collide
          'text-size': ['interpolate', ['linear'], ['zoom'],
            1, ['step', ['get', 's'], 8.5, 150_000, 9.5, 1_000_000, 11, 4_000_000, 12.5],
            5, ['step', ['get', 's'], 12, 150_000, 13, 1_000_000, 15, 4_000_000, 17]],
          'symbol-sort-key': ['-', 0, ['get', 's']],
          'text-transform': ['case', ['>=', ['get', 's'], 1_000_000], 'uppercase', 'none'],
          'text-letter-spacing': ['case', ['>=', ['get', 's'], 1_000_000], 0.08, 0.02],
          'text-max-width': 8,
          'text-padding': 3,
        },
        paint: { 'text-color': COLORS.label, 'text-halo-color': COLORS.labelHalo, 'text-halo-width': 1.2 },
      },
    ],
  };
}
