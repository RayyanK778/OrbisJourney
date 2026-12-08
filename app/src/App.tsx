import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SiteData } from './data/store.ts';
import { Globe } from './globe/Globe.tsx';
import type { GlobeEvents, GlobeView, Selection } from './globe/GlobeView.ts';
import { formatView, parseView } from './lib/url.ts';
import { TerritoryPanel } from './panels/TerritoryPanel.tsx';
import { Timeline } from './timeline/Timeline.tsx';

export function App({ data }: { data: SiteData }) {
  const initial = useMemo(() => parseView(location.search), []);
  const globe = useRef<GlobeView | null>(null);
  const camera = useRef({ lat: initial.lat, lon: initial.lon, zoom: initial.zoom });

  const [year, setYear] = useState(initial.year);
  const [count, setCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [selectedId, setSelectedId] = useState(initial.sel ?? null);
  const [cameraMoves, setCameraMoves] = useState(0);
  const [copied, setCopied] = useState(false);

  const events: GlobeEvents = {
    onRendered: (_year, territories) => setCount(territories),
    onLoading: setLoading,
    onSelection: s => {
      setSelection(s);
      setSelectedId(s?.entityId ?? null);
    },
    onMove: c => {
      camera.current = c;
      setCameraMoves(n => n + 1);
    },
    onError: setError,
  };

  const onCreated = useCallback((view: GlobeView | null) => {
    globe.current = view;
    // For the end-to-end test (app/e2e/)
    Object.assign(window, { orbis: view });
  }, []);

  useEffect(() => {
    globe.current?.requestYear(year);
  }, [year]);

  // Keep the URL shareable: it always describes the current view
  useEffect(() => {
    const timer = setTimeout(() => {
      history.replaceState(null, '', formatView({ year, ...camera.current, ...(selectedId ? { sel: selectedId } : {}) }));
    }, 250);
    return () => clearTimeout(timer);
  }, [year, selectedId, cameraMoves]);

  const close = useCallback(() => globe.current?.select(null), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [close]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      prompt('Copy this link:', location.href);
    }
  };

  return (
    <div className="app">
      <Globe data={data} initial={initial} events={events} onCreated={onCreated} />

      <header className="topbar">
        <a className="brand" href="./">
          Orbis<span>Journey</span>
        </a>
        <nav className="topnav">
          <button type="button" onClick={copyLink}>{copied ? 'Link copied' : 'Copy link'}</button>
          <a href="about.html">About &amp; sources</a>
        </nav>
      </header>

      {selection && <TerritoryPanel selection={selection} year={year} data={data} onClose={close} />}

      {error && (
        <div className="toast" role="alert">
          {error}
          <button type="button" onClick={() => globe.current?.retry()}>Try again</button>
        </div>
      )}

      <div className="dock">
        <Timeline year={year} onYear={setYear} changeYears={data.changeYears} count={count} loading={loading} />
        <footer className="credits">
          <p>
            Blank land means no polity in our data, not that nobody lived there.{' '}
            <a href="about.html#limitations">Why</a>
          </p>
          <p>
            Borders: <a href="https://github.com/Seshat-Global-History-Databank/cliopatria">Cliopatria</a> (CC BY 4.0, with{' '}
            <a href="about.html#corrections">corrections</a>) · Land: <a href="https://www.naturalearthdata.com/">Natural Earth</a> ·{' '}
            <a href="https://maplibre.org/">MapLibre</a>
          </p>
        </footer>
      </div>
    </div>
  );
}
