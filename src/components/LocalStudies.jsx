import React from 'react';
import { localStudies, LOCAL_STUDY_PATHWAY } from '../evidence/localStudies.js';

// Reference cards for local studies with no registry record (not screened).
export function LocalStudyCard({ study }) {
  const pending = !study.inclusion.length && !study.exclusion.length;
  return <li className="rounded-lg border border-line bg-card p-4 space-y-2" data-local-study={study.id}>
    <div className="flex flex-wrap items-center gap-2"><h4 className="font-bold">{study.name}</h4><span className="rounded-full bg-paper-2 px-2 py-0.5 text-xs font-semibold text-ink-2">{study.statusLabel}</span><span className="rounded-full border border-line px-2 py-0.5 text-xs">{study.kind}</span></div>
    {study.fullName && <p className="text-sm text-ink-2">{study.fullName}</p>}
    <p className="text-sm">{study.summary}</p>
    {study.design && <p className="text-xs text-ink-2">{study.design}</p>}
    <dl className="grid gap-x-3 gap-y-0.5 text-xs text-mute sm:grid-cols-[auto_1fr]">
      {study.schedule && <><dt className="font-semibold">Study visits</dt><dd>{study.schedule}</dd></>}
      {study.window && <><dt className="font-semibold">Window</dt><dd>{study.window}</dd></>}
      {study.enrollmentTarget && <><dt className="font-semibold">Target enrollment</dt><dd>{study.enrollmentTarget}</dd></>}
    </dl>
    {!pending && <div className="grid gap-2 sm:grid-cols-2 text-sm">
      <div><p className="font-semibold">Main inclusion</p><ul className="list-disc pl-5">{study.inclusion.map(item => <li key={item}>{item}</li>)}</ul></div>
      <div><p className="font-semibold">Key exclusion</p><ul className="list-disc pl-5">{study.exclusion.map(item => <li key={item}>{item}</li>)}</ul></div>
    </div>}
    <p className="text-xs text-mute">No public registry record; details from the local study team, not screened. {LOCAL_STUDY_PATHWAY}</p>
  </li>;
}

export function LocalStudies({ studies = localStudies }) {
  if (!studies.length) return null;
  return <section className="space-y-3" aria-labelledby="local-studies-title" data-local-studies>
    <h3 id="local-studies-title" className="text-base font-bold">Local studies without a registry record ({studies.length})</h3>
    <p className="text-sm text-mute">Listed from the local study team; not screened and not in the counts above. None has a ClinicalTrials.gov record (local, single-site, observational).</p>
    <ul className="grid gap-3 md:grid-cols-2 list-none p-0">{studies.map(study => <LocalStudyCard key={study.id} study={study} />)}</ul>
  </section>;
}

export default LocalStudies;
