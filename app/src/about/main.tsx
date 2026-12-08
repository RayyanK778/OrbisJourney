import '@fontsource/noto-serif/400.css';
import '@fontsource/noto-serif/400-italic.css';
import '@fontsource/noto-serif/600.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { SiteData } from '../data/store.ts';
import '../styles.css';
import { AboutPage } from './AboutPage.tsx';

const root = createRoot(document.getElementById('root')!);

// The page still reads well without the data; only the source and correction lists need it
SiteData.load().then(
  data => root.render(<StrictMode><AboutPage data={data} /></StrictMode>),
  () => root.render(<StrictMode><AboutPage data={null} /></StrictMode>),
);
