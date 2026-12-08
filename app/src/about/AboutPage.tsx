// The credits and methodology page (blueprint section 5.5). The licenses require the
// attribution and the list of changes, and the rest explains what the map can and can't claim.
import { useEffect } from 'react';
import { REPO_URL } from '../config.ts';
import type { SiteData } from '../data/store.ts';
import { CONFIDENCE } from '../lib/describe.ts';

const external = { target: '_blank', rel: 'noopener noreferrer' } as const;

export function AboutPage({ data }: { data: SiteData | null }) {
  // The content renders after load, so jump to a linked section once it exists
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, []);

  const corrections = data ? [...data.correctionById.values()] : [];

  return (
    <div className="about">
      <header className="about-head">
        <a className="brand" href="./">Orbis<span>Journey</span></a>
        <a className="back" href="./">← Back to the globe</a>
      </header>

      <main>
        <h1>About this map</h1>
        <p className="lede">
          OrbisJourney shows the states and empires of any year from 2000 BCE to 2000 CE. This page explains where
          the borders come from, what “accurate” can mean for them, and what the map leaves out.
        </p>

        <section id="accuracy">
          <h2>What accurate means here</h2>
          <p>
            Most borders before modern times were never surveyed. Power faded across frontiers, overlapped with
            neighbors, and is often known only from sparse or disputed sources. A crisp line around a Bronze Age
            kingdom suggests more certainty than anyone has. So the map aims for something it can deliver:
            <strong> everything it shows is sourced, its uncertainty is visible, and its errors can be corrected.</strong>
          </p>
          <ul>
            <li><strong>Traceable.</strong> Every territory names its source and record, and every correction gives its reason and citations.</li>
            <li><strong>Honest about certainty.</strong> Less certain territories have lighter fills and softer borders.</li>
            <li><strong>Honest about time.</strong> Each shape covers a span of years, and the details panel shows it, for example “borders as recorded for 1600 BCE – 1401 BCE”.</li>
            <li><strong>Honest about blank space.</strong> Blank land means no polity in our data, not that nobody lived there.</li>
            <li><strong>No invented history.</strong> Borders never morph from one shape into the next, because the shapes in between would be made up. They switch with a short crossfade.</li>
          </ul>
        </section>

        <section id="certainty">
          <h2>Certainty levels</h2>
          <p>
            The source doesn't record how certain each border is. For now, each territory's level comes from its period.
            Later versions will set levels from the evidence for each one.
          </p>
          <dl className="levels">
            {([1, 2, 3] as const).map(q => (
              <div key={q}>
                <dt><span className={`confidence q${q}`}>{CONFIDENCE[q].name}</span></dt>
                <dd>{CONFIDENCE[q].explanation}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="sources">
          <h2>Sources and credits</h2>
          <ul>
            <li>
              <strong>Borders:</strong> <a href="https://github.com/Seshat-Global-History-Databank/cliopatria" {...external}>Cliopatria</a>,
              Seshat Global History Databank, version {data?.index.sources.find(s => s.id === 'cliopatria')?.version ?? '0.2.1'}.
              Described in Bennett et al., “<a href="https://doi.org/10.1038/s41597-025-04516-9" {...external}>Cliopatria - A geospatial database of world-wide political entities from 3400BCE to 2024CE</a>”, <em>Scientific Data</em> (2025).
              Licensed under <a href="https://creativecommons.org/licenses/by/4.0/" {...external}>CC BY 4.0</a>. OrbisJourney changes some names; the list is below.
            </li>
            <li><strong>Land:</strong> <a href="https://www.naturalearthdata.com/" {...external}>Natural Earth</a>, 1:50m land, public domain.</li>
            <li><strong>Map rendering:</strong> <a href="https://maplibre.org/" {...external}>MapLibre GL JS</a>, BSD 3-Clause license.</li>
            <li><strong>Typeface:</strong> <a href="https://fonts.google.com/noto/specimen/Noto+Serif" {...external}>Noto Serif</a>, SIL Open Font License 1.1, served from this site.</li>
          </ul>
          <p>
            Every version of the source is pinned and checked against a checksum when the site's data is built, so the
            borders can't change without review. The build's full <a href={`${REPO_URL}/blob/main/docs/data-report.md`} {...external}>data report</a> lists
            what it checked and what still needs review.
          </p>
        </section>

        <section id="corrections">
          <h2>Changes to the source</h2>
          <p>
            Corrections are applied when the data is built, never by editing the source, so each one can be reviewed
            on its own. A territory that has been corrected says so in its details panel.
          </p>
          {data ? (
            <ul className="corrections">
              {corrections.map(c => (
                <li key={c.id}>
                  <code>{c.id}</code>
                  <p>
                    {c.reason}{' '}
                    {c.citations.map((cite, i) => (
                      <span key={cite.url}>{i > 0 && ', '}<a href={cite.url} {...external}>{cite.title}</a></span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p>The list of corrections couldn't be loaded. It's also in the <a href={`${REPO_URL}/tree/main/data/corrections`} {...external}>project repository</a>.</p>
          )}
        </section>

        <section id="limitations">
          <h2>What the map leaves out</h2>
          <ul>
            <li>
              <strong>Early periods are sparse.</strong> The source includes a polity only if written sources attest to it.
              Apart from rare exceptions, it must also have covered at least 5,000 km² for at least 50 years. Before
              about 750 BCE only a handful of states appear, and peoples without states don't appear at all.
            </li>
            <li>
              <strong>Some regions are covered more thinly than others.</strong> The source is strongest for Eurasia and
              weaker for the Americas, Africa and Oceania.
            </li>
            <li>
              <strong>One version of events.</strong> The source's authors describe their maps as one version of past
              territories. Historians disagree about many borders, and the map can't show every view.
            </li>
            <li>
              <strong>How the borders were drawn.</strong> They were hand-drawn onto 508 map images from cited regional
              atlases and histories, then traced by software at about 40 km² per pixel and smoothed. They look angular up close,
              which is why zooming in is limited.
            </li>
            <li>
              <strong>Coastlines are modern.</strong> Borders stop at today's coastline, which is drawn over the source's
              shapes. Some coasts have changed a lot, such as the head of the Persian Gulf.
            </li>
            <li>
              <strong>Uncertainty grows further back in time.</strong> The apparent stability of some ancient borders,
              such as Egypt's across centuries, may reflect missing records rather than a stable state.
            </li>
            <li>
              <strong>Year 0 doesn't exist.</strong> The calendar goes from 1 BCE straight to 1 CE. The source doesn't say
              how it numbers years around that point, so a few borders could be off by a year there.
            </li>
            <li>
              <strong>Coverage of major civilizations isn't measured yet.</strong> A published checklist of the
              civilizations a world history map should include, with the status of each, is planned.
            </li>
          </ul>
        </section>

        <section id="report">
          <h2>Report a mistake</h2>
          <p>
            Found a wrong name, date or border? <a href={`${REPO_URL}/issues/new`} {...external}>Open an issue</a> and,
            if you can, name a source that says otherwise. Each territory's details panel also has a “Report a mistake”
            link that fills in which territory and year you mean.
          </p>
        </section>
      </main>
    </div>
  );
}
