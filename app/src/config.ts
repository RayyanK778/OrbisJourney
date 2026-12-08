export const REPO_URL = 'https://github.com/RayyanK778/OrbisJourney';

/** A prefilled GitHub issue for reporting a mistake on the map. */
export function reportUrl(title: string, details: string): string {
  const params = new URLSearchParams({ title, body: `${details}\n\nWhat's wrong, and what source says otherwise?\n` });
  return `${REPO_URL}/issues/new?${params}`;
}
