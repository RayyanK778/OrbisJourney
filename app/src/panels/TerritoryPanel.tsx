// The territory panel (blueprint section 5.4): what the selected territory is, which
// years its shape covers, how certain it is, and where it comes from.
import { formatRange, formatYear } from '../../../shared/years.ts';
import { reportUrl } from '../config.ts';
import type { SiteData } from '../data/store.ts';
import type { Selection } from '../globe/GlobeView.ts';
import { CONFIDENCE, formatEntitySpan, KIND_LABEL, wikipediaUrl } from '../lib/describe.ts';

interface Props {
  selection: Selection;
  year: number;
  data: SiteData;
  onClose(): void;
}

const MAX_NAMES = 8;
const external = { target: '_blank', rel: 'noopener noreferrer' } as const;

export function TerritoryPanel({ selection, year, data, onClose }: Props) {
  const entity = data.entityById.get(selection.entityId);
  const record = selection.record;
  const title = record?.l ?? entity?.displayName ?? selection.entityId;
  const otherNames = (entity?.aliases ?? []).filter(name => name !== title);
  const source = data.index.sources.find(s => s.id === 'cliopatria');
  const corrections = (record?.x ?? []).flatMap(id => data.correctionById.get(id) ?? []);
  // A grouping can share the territory's own name, as when "(Macedonian Empire)" joins the
  // empire to its satrapies. Naming it would only repeat the title.
  const groupings = selection.groupings
    .map(g => data.entityById.get(g.e)?.displayName ?? g.l)
    .filter(name => name !== title);

  return (
    <aside className="panel" aria-labelledby="panel-title">
      <div className="panel-head">
        <div>
          {entity && <p className="kicker">{KIND_LABEL[entity.kind]}</p>}
          <h2 id="panel-title">{title}</h2>
        </div>
        <button type="button" className="close" onClick={onClose} aria-label="Close details">×</button>
      </div>

      {record ? (
        <p className="shape-years">
          Borders as recorded for <strong>{formatRange(record.a, record.b)}</strong>
        </p>
      ) : (
        <p className="shape-years absent">Not on the map in {formatYear(year)}.</p>
      )}

      <dl className="facts">
        {entity && (
          <>
            <dt>On the map</dt>
            <dd>{formatEntitySpan(entity.from, entity.to)}</dd>
          </>
        )}
        {otherNames.length > 0 && (
          <>
            <dt>Also recorded as</dt>
            <dd>
              {otherNames.slice(0, MAX_NAMES).join(' · ')}
              {otherNames.length > MAX_NAMES && ` and ${otherNames.length - MAX_NAMES} more`}
            </dd>
          </>
        )}
        {groupings.length > 0 && (
          <>
            <dt>Part of</dt>
            <dd>{groupings.join(' · ')} <span className="muted">(dashed outline)</span></dd>
          </>
        )}
        {record && (
          <>
            <dt>Certainty</dt>
            <dd>
              <span className={`confidence q${record.q}`}>{CONFIDENCE[record.q].name}</span>{' '}
              {CONFIDENCE[record.q].explanation}{' '}
              <span className="muted">For now the level comes from the period, not from this territory.</span>
            </dd>
          </>
        )}
        {record && source && (
          <>
            <dt>Source</dt>
            <dd>
              <a href={source.homepage} {...external}>Cliopatria</a> {source.version}, Seshat Global History Databank ({source.license}).{' '}
              <span className="muted">Record <code>{record.id}</code></span>
            </dd>
          </>
        )}
        {corrections.length > 0 && (
          <>
            <dt>Corrected here</dt>
            <dd>
              {corrections.map(c => (
                <p key={c.id} className="correction">
                  {c.reason}{' '}
                  {c.citations.map((cite, i) => (
                    <span key={cite.url}>
                      {i > 0 && ', '}
                      <a href={cite.url} {...external}>{cite.title}</a>
                    </span>
                  ))}
                </p>
              ))}
            </dd>
          </>
        )}
      </dl>

      <div className="panel-links">
        {entity?.wikipediaTitle && (
          <a href={wikipediaUrl(entity.wikipediaTitle)} {...external}>Read more on Wikipedia</a>
        )}
        <a
          className="muted-link"
          href={reportUrl(`Map error: ${title}, ${formatYear(year)}`, `Territory: ${title}\nYear: ${formatYear(year)}\nRecord: ${record?.id ?? `none (entity ${selection.entityId})`}\nLink: ${location.href}`)}
          {...external}
        >
          Report a mistake
        </a>
      </div>
    </aside>
  );
}
