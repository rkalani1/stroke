import React from 'react';
import { localStudies, localStudyNames, LOCAL_STUDY_PATHWAY } from '../evidence/localStudies.js';
import { longDates, pairedChipRow, shown } from './trial-display.js';

// A study-team date that all of them share is stated once above the cards, like the registry check of the profiles.
const SHARED_CHECK = new Set(localStudies.map(study => study.checkDate)).size === 1 ? ` (${localStudies[0].checkDate})` : '';

// Local studies with no registry record are listed (not screened) at the end of Database.
export const UNPROFILED_NOTE = `Local imaging studies with no registry record (${localStudyNames(localStudies)}) are listed at the end of Database; they are not screened. Ask the stroke research coordinator about other local imaging studies.`;

// The one-line pointer after the Screener results and the criteria tables.
export function LocalStudiesNote() {
  return <details data-unprofiled-studies><summary className="py-1.5 text-sm text-ink-2"><span>Local imaging studies not screened ({localStudies.length})<span className="block text-xs text-mute">{localStudyNames(localStudies)}</span></span></summary><div className="space-y-2 pb-3 text-sm text-ink-2"><p>{UNPROFILED_NOTE}</p><ul className="list-disc space-y-1 pl-5" data-local-study-hints>{localStudies.map(study => <li key={study.id}><strong>{study.name}</strong> (recruiting locally as of {longDates(study.checkDate)}): {study.screenerHint}</li>)}</ul></div></details>;
}

// Reference cards for local studies with no registry record (not screened).
export function LocalStudyCard({ study }) {
  const lists = [['Main inclusion', study.inclusion], ['Key exclusion', study.exclusion]].filter(([, items]) => items.length);
  const facts = [['Study visits', study.schedule], ['Target enrollment', study.enrollmentTarget], ['Design', study.design]].filter(([, value]) => value);
  return <li className="rounded-lg border border-line bg-card px-3 pt-3 text-sm shadow-card" data-local-study={study.id}>
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><h4 className="text-base font-bold">{study.name}</h4><span className={pairedChipRow}><span className="inline-flex items-center rounded-full border border-transparent bg-paper-2 px-2 py-0.5 text-xs font-semibold text-ink-2">{longDates(study.statusLabel.replace(SHARED_CHECK, ''))}</span><span className="inline-flex items-center rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-ink-2">{study.kind}</span></span></div>
    {study.window && <p className="mt-1"><span className="font-semibold">Window:</span> {shown(study.window)}</p>}
    <p className="mt-1">{study.summary}</p>
    {/* Database lists four of these at once: the name says which study's criteria open (WCAG 2.4.6). */}
    <details><summary className="font-semibold"><span>Criteria and visits</span><span className="sr-only"> · {study.name}</span></summary><div className="space-y-2 pb-3">
      {study.fullName && <p>{study.fullName}</p>}
      {lists.map(([label, items]) => <div key={label}><p className="font-semibold">{label}</p><ul className="list-disc pl-5">{items.map(item => <li key={item}>{item}</li>)}</ul></div>)}
      {/* local-study-facts: shell.css lets the label track shrink below its own content, so the value column
          stays on screen at enlarged text instead of running the card off the right edge. */}
      <dl className="local-study-facts grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">{facts.map(([label, value]) => <React.Fragment key={label}><dt className="font-semibold">{label}</dt><dd>{value}</dd></React.Fragment>)}</dl>
    </div></details>
  </li>;
}

export function LocalStudies({ studies = localStudies }) {
  if (!studies.length) return null;
  return <section className="space-y-3" aria-labelledby="local-studies-title" data-local-studies>
    <h3 id="local-studies-title" className="text-base font-bold">Local studies without a registry record ({studies.length})</h3>
    <p className="text-sm text-mute">Listed from the local study team{longDates(SHARED_CHECK)}; not screened and not in the counts above. None has a ClinicalTrials.gov record (local, single-site, observational). {LOCAL_STUDY_PATHWAY}</p>
    <ul className="grid list-none gap-3 p-0 lg:grid-cols-2">{studies.map(study => <LocalStudyCard key={study.id} study={study} />)}</ul>
  </section>;
}

export default LocalStudies;
