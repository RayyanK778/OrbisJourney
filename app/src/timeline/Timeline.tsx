// The timeline (blueprint section 5.2). A 4,000-year slider moves about 3 years per pixel,
// so it's paired with exact entry, steppers, and jumps to the previous or next border change.
import { useEffect, useState, type FormEvent } from 'react';
import { addYears, clampYear, formatYear, fromAstronomical, MAX_YEAR, MIN_YEAR, toAstronomical } from '../../../shared/years.ts';
import { nextChange, previousChange } from '../lib/changes.ts';

interface Props {
  year: number;
  onYear(year: number): void;
  changeYears: readonly number[];
  /** Territories on the map, once the year is drawn */
  count: number | null;
  loading: boolean;
}

const STEPS = [-100, -10, -1, 1, 10, 100];
const SCALE = [-2000, -1500, -1000, -500, 1, 500, 1000, 1500, 2000];
const SPAN = toAstronomical(MAX_YEAR) - toAstronomical(MIN_YEAR);
/** A year's position along the slider, from 0 to 1. */
const position = (year: number) => (toAstronomical(year) - toAstronomical(MIN_YEAR)) / SPAN;
const scaleLabel = (year: number) => (year === 1 ? '1 CE' : year < 0 ? `${-year} BCE` : String(year));

export function Timeline({ year, onYear, changeYears, count, loading }: Props) {
  const prev = previousChange(changeYears, year);
  const next = nextChange(changeYears, year);

  return (
    <section className="timeline" aria-label="Timeline">
      <div className="timeline-head">
        <output className="year-display" aria-live="polite">{formatYear(year)}</output>
        <span className="timeline-status">
          {loading ? 'Loading borders…' : count === null ? '' : `${count} ${count === 1 ? 'territory' : 'territories'} on the map`}
        </span>
        <YearEntry year={year} onYear={onYear} />
      </div>

      <div className="slider-area">
        <input
          className="slider"
          type="range"
          min={toAstronomical(MIN_YEAR)}
          max={toAstronomical(MAX_YEAR)}
          step={1}
          value={toAstronomical(year)}
          onChange={e => onYear(fromAstronomical(Number(e.currentTarget.value)))}
          aria-label="Year"
          aria-valuetext={formatYear(year)}
        />
        <div className="slider-rail">
          <svg className="change-strip" viewBox="0 0 1000 10" preserveAspectRatio="none" aria-hidden="true">
            <title>{`Marks show the ${changeYears.length} years in which borders change`}</title>
            <path d={changeYears.map(c => `M${(position(c) * 1000).toFixed(2)} 0V10`).join('')} />
          </svg>
          <div className="scale" aria-hidden="true">
            {SCALE.map(y => (
              <span key={y} style={{ left: `${position(y) * 100}%` }}>{scaleLabel(y)}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="steppers">
        <button
          type="button"
          className="jump"
          disabled={prev === undefined}
          onClick={() => prev !== undefined && onYear(prev)}
          title={prev === undefined ? 'No earlier border change' : `Borders change in ${formatYear(prev)}`}
        >
          <span aria-hidden="true">⟨ </span>Previous change
        </button>
        <div className="step-group" role="group" aria-label="Step through years">
          {STEPS.map(d => (
            <button
              key={d}
              type="button"
              onClick={() => onYear(clampYear(addYears(year, d)))}
              disabled={(d < 0 && year === MIN_YEAR) || (d > 0 && year === MAX_YEAR)}
              aria-label={`${d < 0 ? 'Back' : 'Forward'} ${Math.abs(d)} ${Math.abs(d) === 1 ? 'year' : 'years'}`}
            >
              {d < 0 ? `−${-d}` : `+${d}`}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="jump"
          disabled={next === undefined}
          onClick={() => next !== undefined && onYear(next)}
          title={next === undefined ? 'No later border change' : `Borders change in ${formatYear(next)}`}
        >
          Next change<span aria-hidden="true"> ⟩</span>
        </button>
      </div>
    </section>
  );
}

/** A year box with a BCE/CE toggle. Years run from 2000 BCE to 2000 CE, and there is no year 0. */
function YearEntry({ year, onYear }: { year: number; onYear(year: number): void }) {
  const [draft, setDraft] = useState(String(Math.abs(year)));
  useEffect(() => setDraft(String(Math.abs(year))), [year]);
  const era = year < 0 ? 'BCE' : 'CE';

  const commit = (value: string, toEra: 'BCE' | 'CE') => {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 2000) {
      setDraft(String(Math.abs(year)));
      return;
    }
    onYear(toEra === 'BCE' ? -n : n);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    commit(draft, era);
  };

  return (
    <form className="year-entry" onSubmit={submit}>
      <label htmlFor="year-number" className="visually-hidden">Go to year</label>
      <input
        id="year-number"
        type="number"
        inputMode="numeric"
        min={1}
        max={2000}
        value={draft}
        onChange={e => setDraft(e.currentTarget.value)}
        onBlur={() => commit(draft, era)}
      />
      <div className="era" role="group" aria-label="Era">
        {(['BCE', 'CE'] as const).map(e => (
          <button key={e} type="button" aria-pressed={era === e} onClick={() => commit(draft, e)}>
            {e}
          </button>
        ))}
      </div>
    </form>
  );
}
