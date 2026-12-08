import { useEffect, useRef } from 'react';
import type { SiteData } from '../data/store.ts';
import type { View } from '../lib/url.ts';
import { GlobeView, type GlobeEvents } from './GlobeView.ts';

interface Props {
  data: SiteData;
  /** Only read when the globe is created. */
  initial: View;
  events: GlobeEvents;
  onCreated(view: GlobeView | null): void;
}

/** Hosts the MapLibre globe. The map is created once; later prop changes reach it through the GlobeView. */
export function Globe({ data, initial, events, onCreated }: Props) {
  const container = useRef<HTMLDivElement>(null);
  // The latest callbacks, so the map's listeners never call stale ones
  const latest = useRef({ events, onCreated });
  latest.current = { events, onCreated };

  useEffect(() => {
    const relay: GlobeEvents = {
      onRendered: (...a) => latest.current.events.onRendered(...a),
      onLoading: (...a) => latest.current.events.onLoading(...a),
      onSelection: (...a) => latest.current.events.onSelection(...a),
      onMove: (...a) => latest.current.events.onMove(...a),
      onError: (...a) => latest.current.events.onError(...a),
    };
    const view = new GlobeView(container.current!, data, initial, relay);
    latest.current.onCreated(view);
    return () => {
      latest.current.onCreated(null);
      view.destroy();
    };
  }, [data]); // created once per data set; `initial` is only read here

  return <div ref={container} className="globe" />;
}
