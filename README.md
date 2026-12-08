# OrbisJourney

An interactive world history globe: pick any year from 2000 BCE to 2000 CE and see the civilizations, states and empires of that moment.

The plan is in [BLUEPRINT.md](BLUEPRINT.md). Phases 0 (technical test), 1 (data foundation) and 2 (working first version) are complete. The latest data build is summarized in [docs/data-report.md](docs/data-report.md).

## Requirements

- Node.js 22.18 or later, which runs the TypeScript pipeline directly
- Microsoft Edge, for the end-to-end test and the Phase 0 benchmark

## Commands

```sh
npm install
npm run data:build    # download and verify the sources, then build all site data into data/build/
npm run dev           # run the website at http://localhost:5173 (needs data:build first)
npm run build         # build the website into dist/, with the site data copied into dist/data/
npm run preview       # serve dist/ locally

npm test              # unit tests for the pipeline, year handling and app logic
npm run test:e2e      # drive the built site in Edge (run build first)
npm run typecheck
```

The first `data:build` takes about 3 minutes, mostly for the overlap check. Later builds reuse its results and take about 15 seconds. The build fails if validation finds errors, and the report explains them.

`dist/` is a static site with no server code, so any static host can serve it. To try it on a phone on the same Wi-Fi network, run `npm run dev -- --host` and open the "Network" address it prints.

The Phase 0 test globe still works for reference:

```sh
npm run data:spike -- --format=topojson --chunk=100   # build its test data
npm run spike:dev     # open it at http://localhost:5173
npm run spike:bench   # benchmark a production build in Edge (run spike:build first)
```

Downloaded sources, generated data and builds are not committed. The commands above recreate them.

## Layout

| Folder | Contents |
|---|---|
| `app/` | The website: the globe page (`index.html`) and the about page (`about.html`), with code in `app/src/` and the end-to-end test in `app/e2e/` |
| `pipeline/` | The data build: one file per step in `pipeline/steps/`, run by `pipeline/build.ts` |
| `shared/` | Code and types used by both the pipeline and the app: year handling and the data file format |
| `data/` | Corrections and curated entities (see [data/README.md](data/README.md)), plus the uncommitted downloads and build output |
| `docs/` | Phase results and the generated data report |
| `spike/` | The Phase 0 test globe and benchmark |

## Data and credits

- Borders: [Cliopatria](https://github.com/Seshat-Global-History-Databank/cliopatria), Seshat Global History Databank, CC BY 4.0 ([paper](https://doi.org/10.1038/s41597-025-04516-9)). Version and checksum are pinned in [pipeline/sources.json](pipeline/sources.json). Changes made to it are listed in [data/corrections/](data/corrections/).
- Land: [Natural Earth](https://www.naturalearthdata.com/), public domain.
- Map rendering: [MapLibre GL JS](https://maplibre.org/), BSD-3-Clause.
- Typeface: [Noto Serif](https://fonts.google.com/noto/specimen/Noto+Serif), SIL Open Font License 1.1, bundled from [Fontsource](https://fontsource.org/).
