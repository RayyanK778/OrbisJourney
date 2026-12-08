// The globe: a MapLibre map plus everything that changes when the year, the pointer or
// the selection changes. React owns the controls around it and talks to it through
// requestYear() and select(), and hears back through the GlobeEvents callbacks.
//
// A year change (blueprint section 4.3):
//   1. Load the year's century chunk, unless it's already cached.
//   2. Keep the territories whose years include the chosen year.
//   3. If no border changes between the year shown and the new one, stop: the map is
//      already right. Otherwise send the territories to the map ("setData"), the method
//      Phase 0 chose.
// While one year is being drawn, only the latest requested year waits, so dragging the
// slider never builds up a queue.
import { Map as MapLibreMap, setWorkerUrl, type GeoJSONSource, type PointLike } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { formatYear } from '../../../shared/years.ts';
import { isActive, type Label, type SiteData, type Territory, type TerritoryProps } from '../data/store.ts';
import { bordersDiffer } from '../lib/changes.ts';
import { ZOOM, type View } from '../lib/url.ts';
import { BUFFERS, createStyle, FADE_MS, fadeLayers, fillLayer, highlightLayer, territorySource, type Buffer } from './style.ts';

setWorkerUrl(workerUrl);

export interface Selection {
  entityId: string;
  /** The entity's territory in the year shown, or null when it isn't on the map that year. */
  record: TerritoryProps | null;
  /** The groupings that territory belongs to in that year, such as an empire or a union. */
  groupings: TerritoryProps[];
}

export interface GlobeEvents {
  onRendered(year: number, territories: number): void;
  onLoading(loading: boolean): void;
  onSelection(selection: Selection | null): void;
  onMove(camera: Pick<View, 'lat' | 'lon' | 'zoom'>): void;
  onError(message: string | null): void;
}

const other = (b: Buffer): Buffer => (b === 'a' ? 'b' : 'a');
const collection = <T>(features: T[]) => ({ type: 'FeatureCollection' as const, features });

export class GlobeView {
  readonly map: MapLibreMap;
  private readonly data: SiteData;
  private readonly events: GlobeEvents;
  private front: Buffer = 'a';
  private lastDraw = -Infinity;
  private shownYear: number | null = null;
  private targetYear: number;
  private busy = false;
  private ready = false;
  private destroyed = false;
  /** Filled territories on the map, by record number. */
  private leaves = new Map<number, Territory>();
  /** Groupings active in the year shown. Drawn only as an outline around the focused territory. */
  private groupings: Territory[] = [];
  private outlinedGroupings = '';
  private selected: string | null;
  private hovered: Territory | null = null;

  constructor(container: HTMLElement, data: SiteData, view: View, events: GlobeEvents) {
    this.data = data;
    this.events = events;
    this.targetYear = view.year;
    this.selected = view.sel ?? null;
    const map = (this.map = new MapLibreMap({
      container,
      style: createStyle(),
      center: [view.lon, view.lat],
      zoom: view.zoom,
      minZoom: ZOOM.min,
      maxZoom: ZOOM.max,
      maxPitch: 0,
      fadeDuration: 200,
      // Credits are always visible below the timeline instead
      attributionControl: false,
    }));
    map.on('load', () => {
      this.ready = true;
      void this.pump();
    });
    map.on('mousemove', e => this.hover(this.pick(e.point)));
    map.getCanvas().addEventListener('mouseleave', () => this.hover(null));
    map.on('click', e => this.select(this.pick(e.point)?.properties.e ?? null));
    map.on('moveend', () => {
      const c = map.getCenter();
      events.onMove({ lat: c.lat, lon: c.lng, zoom: map.getZoom() });
    });
  }

  requestYear(year: number): void {
    this.targetYear = year;
    if (this.ready && !this.busy) void this.pump();
  }

  /** Selects an entity, or clears the selection with null. */
  select(entityId: string | null): void {
    if (entityId === this.selected) return;
    this.selected = entityId;
    this.updateFocus();
    this.emitSelection();
  }

  /** Tries again after a chunk failed to load. */
  retry(): void {
    this.events.onError(null);
    if (this.ready && !this.busy) void this.pump();
  }

  /** Screen position of a place, for the end-to-end test. */
  project(lng: number, lat: number): { x: number; y: number } {
    const p = this.map.project([lng, lat]);
    return { x: p.x, y: p.y };
  }

  get yearShown(): number | null {
    return this.shownYear;
  }

  destroy(): void {
    this.destroyed = true;
    this.map.remove();
  }

  // --- Year changes ----------------------------------------------------------------

  private async pump() {
    this.busy = true;
    try {
      while (!this.destroyed && this.shownYear !== this.targetYear) await this.render(this.targetYear);
    } catch (err) {
      console.error(err);
      this.events.onError(`Couldn't load the borders for ${formatYear(this.targetYear)}. Check your connection, then try again.`);
    } finally {
      this.busy = false;
      this.events.onLoading(false);
    }
  }

  private async render(year: number) {
    const start = this.data.startFor(year);
    if (!this.data.has(start)) this.events.onLoading(true);
    const chunk = await this.data.chunk(start);
    this.events.onLoading(false);
    if (this.destroyed) return;

    const active = chunk.territories.filter(isActive(year));
    this.groupings = active.filter(f => f.properties.g === 1);
    if (this.shownYear === null || bordersDiffer(this.data.changeYears, this.shownYear, year)) {
      await this.draw(active.filter(f => f.properties.g === 0), chunk.labels.filter(isActive(year)));
    }
    this.shownYear = year;
    this.updateFocus();
    this.emitSelection();
    this.events.onRendered(year, this.leaves.size);
    this.data.prefetchAround(start);
  }

  /**
   * Sends the year's territories to the map. A single change, such as a button press,
   * fills the hidden buffer and crossfades to it. Rapid changes, such as dragging the
   * slider, update the visible buffer in place, because a fade would only blur them.
   */
  private async draw(leaves: Territory[], labels: Label[]) {
    const first = this.shownYear === null;
    const crossfade = !first && performance.now() - this.lastDraw > FADE_MS + 80;
    const target = crossfade ? other(this.front) : this.front;
    await Promise.all([
      this.source(territorySource(target)).setData(collection(leaves)),
      this.source('labels').setData(collection(labels)),
    ]);
    if (this.destroyed) return;
    if (first || crossfade) this.show(target);
    this.lastDraw = performance.now();
    this.leaves = new Map(leaves.map(f => [f.properties.n, f]));
    if (this.hovered && !this.leaves.has(this.hovered.properties.n)) this.hovered = null;
  }

  private show(buffer: Buffer) {
    for (const b of BUFFERS) {
      for (const layer of fadeLayers(b)) this.map.setPaintProperty(layer.id, layer.property, b === buffer ? layer.shown : 0);
      this.map.setLayoutProperty(highlightLayer(b), 'visibility', b === buffer ? 'visible' : 'none');
    }
    this.front = buffer;
  }

  private source(id: string): GeoJSONSource {
    return this.map.getSource(id) as GeoJSONSource;
  }

  // --- Hover and selection -----------------------------------------------------------

  /** The filled territory under a point. Nothing is picked over the sea, where shapes are hidden. */
  private pick(point: PointLike): Territory | null {
    if (!this.ready) return null;
    const [top] = this.map.queryRenderedFeatures(point, { layers: ['sea', fillLayer(this.front)] });
    if (!top || top.layer.id === 'sea') return null;
    return this.leaves.get(top.id as number) ?? null;
  }

  private hover(territory: Territory | null) {
    if (territory?.properties.n === this.hovered?.properties.n) return;
    this.hovered = territory;
    this.map.getCanvas().style.cursor = territory ? 'pointer' : '';
    this.updateFocus();
  }

  private selectedTerritories(): Territory[] {
    return this.selected ? [...this.leaves.values()].filter(f => f.properties.e === this.selected) : [];
  }

  /** Highlights the hovered and selected territories, and outlines the groupings of whichever has focus. */
  private updateFocus() {
    if (!this.ready) return;
    const source = territorySource(this.front);
    for (const b of BUFFERS) this.map.removeFeatureState({ source: territorySource(b) });
    const selected = this.selectedTerritories();
    for (const f of selected) this.map.setFeatureState({ source, id: f.properties.n }, { selected: true });
    if (this.hovered) this.map.setFeatureState({ source, id: this.hovered.properties.n }, { hover: true });

    const focus = selected[0] ?? this.hovered;
    const groupIds = focus?.properties.m ?? [];
    const outlined = this.groupings.filter(g => groupIds.includes(g.properties.e));
    const key = outlined.map(g => g.properties.n).join();
    if (key !== this.outlinedGroupings) {
      this.outlinedGroupings = key;
      void this.source('groupings').setData(collection(outlined));
    }
  }

  private emitSelection() {
    if (!this.selected) return this.events.onSelection(null);
    const record = this.selectedTerritories()[0]?.properties ?? null;
    const groupings = record?.m ? this.groupings.filter(g => record.m!.includes(g.properties.e)).map(g => g.properties) : [];
    this.events.onSelection({ entityId: this.selected, record, groupings });
  }
}
