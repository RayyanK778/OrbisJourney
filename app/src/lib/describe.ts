// Plain-language text for the territory panel.
import type { Confidence, EntityKind } from '../../../shared/schema.ts';
import { formatYear, MAX_YEAR, MIN_YEAR } from '../../../shared/years.ts';

/** An entity's years on the map. Its records can run past the site's range, as the source covers 3400 BCE–2024 CE. */
export function formatEntitySpan(from: number, to: number): string {
  const start = from < MIN_YEAR ? `before ${formatYear(MIN_YEAR)}` : formatYear(from);
  const end = to > MAX_YEAR ? `after ${formatYear(MAX_YEAR)}` : formatYear(to);
  return from === to ? start : `${start} – ${end}`;
}

export const KIND_LABEL: Record<EntityKind, string> = {
  state: 'State',
  empire: 'Empire',
  'city-states': 'City-states',
  civilization: 'Civilization',
  grouping: 'Grouping',
};

export const CONFIDENCE: Record<Confidence, { name: string; explanation: string }> = {
  1: {
    name: 'Approximate',
    explanation: 'Borders this early are reconstructions from sparse sources. Real frontiers were often vague, shifting or disputed.',
  },
  2: {
    name: 'Moderate',
    explanation: 'Borders from 1000 to 1815 CE are better documented, but they come from historical atlases rather than surveys.',
  },
  3: {
    name: 'Legally defined',
    explanation: 'From 1816 CE most borders were set by treaties and surveys, so the lines are close to the real ones.',
  },
};

export const wikipediaUrl = (title: string) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
