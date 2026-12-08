import '@fontsource/noto-serif/400.css';
import '@fontsource/noto-serif/600.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { SiteData } from './data/store.ts';
import './styles.css';

const root = createRoot(document.getElementById('root')!);

SiteData.load().then(
  data => root.render(<StrictMode><App data={data} /></StrictMode>),
  (err: Error) => {
    console.error(err);
    root.render(
      <div className="splash" role="alert">
        <h1>OrbisJourney couldn't start</h1>
        <p>{err.message}</p>
      </div>,
    );
  },
);
