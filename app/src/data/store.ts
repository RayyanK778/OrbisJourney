// Loads the files the pipeline writes to data/build/ (served at data/ next to the page).
// The small files load once at startup. Century chunks load on demand and stay cached, and
// the neighbors of the century in view are fetched in the background.
import type { Feature, MultiPolygon, Point, Polygon } from 'geojson';
import { feature } from 'topojson-client';
import {
  SCHEMA_VERSION,
  type BuildIndex,
  type ChunkFile,
  type ChunkLabelProps,
  type ChunkTerritoryProps,
  type CorrectionInfo,
  type SiteEntity,
} from '../../../shared/schema.ts';
import { entityColor } from '../lib/colors.ts';

export const DATA_URL = `${import.meta.env.BASE_URL}data/`;

/** A territory's properties, plus the fill color the app adds when it decodes a chunk. */
export type TerritoryProps = ChunkTerritoryProps & { c: string };
export type Territory = Feature<Polygon | MultiPolygon, TerritoryProps>;
export type Label = Feature<Point, ChunkLabelProps>;

export interface Chunk {
  start: number;
  territories: Territory[];
  labels: Label[];
}

export class DataError extends Error {}

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(DATA_URL + file);
  if (!res.ok) throw new DataError(`HTTP ${res.status} for ${file}`);
  return res.json() as Promise<T>;
}

export const isActive = (year: number) => (f: { properties: { a: number; b: number } }) =>
  f.properties.a <= year && year <= f.properties.b;

export class SiteData {
  private readonly chunks = new Map<number, Promise<Chunk>>();
  readonly entityById: Map<string, SiteEntity>;
  readonly correctionById: Map<string, CorrectionInfo>;

  private constructor(readonly index: BuildIndex, entities: SiteEntity[], corrections: CorrectionInfo[]) {
    this.entityById = new Map(entities.map(e => [e.id, e]));
    this.correctionById = new Map(corrections.map(c => [c.id, c]));
  }

  static async load(): Promise<SiteData> {
    let index: BuildIndex;
    try {
      index = await getJson<BuildIndex>('index.json');
    } catch {
      throw new DataError('The site data is missing. Run `npm run data:build`, then reload.');
    }
    if (index.schemaVersion !== SCHEMA_VERSION)
      throw new DataError(`The site data is format ${index.schemaVersion}, but this app reads format ${SCHEMA_VERSION}. Run \`npm run data:build\`, then reload.`);
    const [entities, corrections] = await Promise.all([
      getJson<SiteEntity[]>('entities.json'),
      getJson<CorrectionInfo[]>('corrections.json'),
    ]);
    return new SiteData(index, entities, corrections);
  }

  get changeYears(): readonly number[] {
    return this.index.changeYears;
  }

  /** The first year of the century chunk that holds `year`. */
  startFor(year: number): number {
    return Math.floor(year / this.index.chunkSize) * this.index.chunkSize;
  }

  /** Whether the chunk is downloaded or downloading. */
  has(start: number): boolean {
    return this.chunks.has(start);
  }

  chunk(start: number): Promise<Chunk> {
    let chunk = this.chunks.get(start);
    if (!chunk) {
      const info = this.index.chunks[start];
      if (!info) return Promise.reject(new DataError(`No data for the century starting ${start}`));
      chunk = getJson<ChunkFile>(info.file).then(file => decode(start, file));
      // A failed download is forgotten, so the next attempt tries again
      chunk.catch(() => this.chunks.delete(start));
      this.chunks.set(start, chunk);
    }
    return chunk;
  }

  /** Starts loading the centuries either side of `start`. */
  prefetchAround(start: number): void {
    const size = this.index.chunkSize;
    for (const s of [start - size, start + size]) if (this.index.chunks[s]) this.chunk(s).catch(() => {});
  }
}

function decode(start: number, file: ChunkFile): Chunk {
  const collection = feature(file.territories, file.territories.objects.territories);
  const territories = (collection.features as Feature<Polygon | MultiPolygon, ChunkTerritoryProps>[]).map(f => ({
    ...f,
    properties: { ...f.properties, c: entityColor(f.properties.e, f.properties.q) },
  }));
  return { start, territories, labels: file.labels.features };
}
