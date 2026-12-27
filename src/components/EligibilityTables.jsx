import React, { memo, useState } from 'react';
import { eligibilityTables, CATEGORY_LABELS, PHASE_LABELS, ELIGIBILITY_COMPLIANCE_NOTE } from '../evidence/eligibilityTables.js';
import { phaseLabel } from '../evidence/screener-eval.js';
import { screenerTrials } from '../evidence/screenerTrials.js';
import { LocalStudiesNote } from './LocalStudies.jsx';
import { Chips, StudyWindow } from './TrialScreener.jsx';
import { buttonClass, longDates, shown } from './trial-display.js';

const statusText = { enrolling: 'Recruiting at recorded check', soon: 'Not yet recruiting at recorded check', closed: 'Closed to enrollment in stored profile', unverified: 'Unverified' };
const HEADINGS = ['Study', 'Summary', 'Inclusion criteria', 'Exclusion criteria'];
const escHtml = value => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const escMd = value => String(value).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const studyPhase = trial => phaseLabel({ phase: trial.phase, studyType: trial.studyType });
// A recruiting status confirmed ahead of the registry record names the registry status, as the card and dialog do.
const statusLine = trial => trial.localActivationStatus === 'pending' ? `Not yet open locally at the ${trial.localCheckDate} study-team check (registry: recruiting)` : trial.status === 'enrolling' && trial.registryStatus && trial.registryStatus !== 'RECRUITING' ? `Recruiting (registry not yet updated; ${trial.registryStatus.toLowerCase().replace(/_/g, ' ')} at recorded check)` : statusText[trial.status] || 'Unverified';
const sourceRecord = trial => `${statusLine(trial)}${studyPhase(trial) ? ` · ${studyPhase(trial)}` : ''}${trial.referenceOnly ? ' · not modeled in the screener' : ''}. Recorded registry check: ${trial.sourceDate || 'not recorded in this table'}. ${trial.localActivationStatus === 'pending' ? 'Local activation pending.' : 'Local activation is not confirmed.'}`;
const sourceGaps = trial => trial.sourceGaps?.length ? `Source gaps / confirmation required: ${trial.sourceGaps.join('; ')}` : '';

export function buildTableMarkdown(table) {
  return `## ${table.title}\n\n| Study | Summary | Inclusion criteria | Exclusion criteria |\n| --- | --- | --- | --- |\n` + table.trials.map(trial => `| ${escMd(trial.acronym)} ${escMd(trial.nct)} · ${escMd(sourceRecord(trial))}${trial.href ? ` · ${escMd(trial.href)}` : ''} | ${escMd([trial.summary, sourceGaps(trial)].filter(Boolean).join(' '))} | ${escMd(trial.eligibility.join('; '))} | ${escMd(trial.exclusions.join('; '))} |`).join('\n') + `\n\n${ELIGIBILITY_COMPLIANCE_NOTE}`;
}

export function buildTableHtml(table) {
  return `<section><h2>${escHtml(table.title)}</h2><table><thead><tr>${HEADINGS.map(heading => `<th scope="col">${heading}</th>`).join('')}</tr></thead><tbody>` + table.trials.map(trial => `<tr><td>${escHtml(trial.acronym)} ${escHtml(trial.nct)}<p>${escHtml(sourceRecord(trial))}</p>${trial.href ? `<a href="${escHtml(trial.href)}">Registry record</a>` : ''}</td><td>${escHtml(trial.summary)}${sourceGaps(trial) ? `<p>${escHtml(sourceGaps(trial))}</p>` : ''}</td><td><ul>${trial.eligibility.map(line => `<li>${escHtml(line)}</li>`).join('')}</ul></td><td><ul>${trial.exclusions.map(line => `<li>${escHtml(line)}</li>`).join('')}</ul></td></tr>`).join('') + `</tbody></table><p>${escHtml(ELIGIBILITY_COMPLIANCE_NOTE)}</p></section>`;
}

// On screen a study has the chips and the window line it has in Screener and Database. The page line gives the registry
// check and asks for local activation, so a row adds a date only for a local study-team check.
const PROFILES = new Map(screenerTrials.map(trial => [trial.acronym, trial]));

function StudyIdentity({ trial }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 lg:grid"><h3 className="!my-0 text-base font-bold">{trial.acronym}</h3>{trial.nct && <a href={trial.href} target="_blank" rel="noopener noreferrer" className="relative -my-3 py-3 text-sm text-link-600 underline">{trial.nct}</a>}<Chips trial={PROFILES.get(trial.acronym)} className="flex basis-full flex-wrap gap-1" />{trial.localCheckDate && <p className="basis-full text-xs text-mute">Local study-team check: {longDates(trial.localCheckDate)}</p>}</div>;
}

const StudySummary = ({ trial }) => <><StudyWindow trial={PROFILES.get(trial.acronym)} /><p className="mt-1">{shown(trial.summary)}</p></>;

function CriteriaList({ lines }) {
  return <ul className="list-disc space-y-1 pl-4">{lines.length ? lines.map((line, i) => <li key={i}>{shown(line)}</li>) : <li>Not specified in the stored source profile.</li>}</ul>;
}

// Every acronym on the page carries one of these, and the Criteria opener below can collide word for word with
// another study's (the counts coincide), so each name ends with its own study for a list of controls or a spoken
// command to tell them apart (WCAG 2.4.6). The visible wording leads, unchanged.
function SourceGaps({ trial }) {
  return trial.sourceGaps?.length > 0 && <details><summary className="py-1.5 font-semibold"><span>Source gaps / confirmation required</span><span className="sr-only"> · {trial.acronym}</span></summary><CriteriaList lines={trial.sourceGaps} /></details>;
}

// Below the table's width each study is one row: what it is, then its criteria on request.
function StudyCard({ trial }) {
  return <article className="px-3 pt-3 text-sm"><StudyIdentity trial={trial} /><StudySummary trial={trial} /><details className="open:pb-3"><summary className="font-semibold"><span>Criteria: {trial.eligibility.length} inclusion · {trial.exclusions.length} exclusion</span><span className="sr-only"> · {trial.acronym}</span></summary><div className="grid gap-3 sm:grid-cols-2">{[['Inclusion criteria', trial.eligibility], ['Exclusion criteria', trial.exclusions]].map(([label, lines]) => <div key={label}><h4 className="mb-1 font-semibold">{label}</h4><CriteriaList lines={lines} /></div>)}</div><SourceGaps trial={trial} /></details></article>;
}

const cellClass = 'break-words p-3';
// Sentence case, like every other label outside the protected Protocols content.
const PHASE_DISPLAY = { acute: 'Acute (onset ≤ 24 hours)', inpatient: 'Inpatient (admission to day 30)', outpatient: 'Outpatient (day 14 onward)' };

// Each phase is an h2 (visually hidden: the summary already shows it), so the study h3s
// sit one level below the page h1. As a sibling between space-y items it takes no space.
// The two branches carry a name of their own as well as their width utilities, because print has to choose between
// them explicitly: Chrome lays print out at the paper width, which is below the lg breakpoint on every paper size but
// A4 landscape, and the card branch keeps each study's criteria in a closed disclosure that paper cannot open. The
// print block in design/shell.css takes .phase-table and drops .phase-cards; on screen nothing changes.
function PhaseTable({ table, copyToClipboard, copied }) {
  const phase = PHASE_DISPLAY[table.phase] || PHASE_LABELS[table.phase];
  return <><h2 className="sr-only">{phase}</h2><details open={table.phase === 'acute'} className="overflow-clip rounded-lg border border-line bg-card shadow-card">
    <summary className="px-3 text-base font-bold">{phase} · {table.trials.length} studies</summary>
    <div className="border-t border-line">
      <div className="phase-cards divide-y divide-line lg:hidden" role="group" aria-label={`${table.title} study cards`}>{table.trials.map(trial => <StudyCard key={trial.acronym} trial={trial} />)}</div>
      <table className="phase-table hidden w-full table-fixed border-collapse text-left text-sm lg:table" aria-label={table.title}>
        <colgroup><col className="w-1/5" /><col className="w-[22%]" /><col className="w-[29%]" /><col className="w-[29%]" /></colgroup>
        <thead className="text-ink-2"><tr>{HEADINGS.map(heading => <th key={heading} scope="col" className="px-3 py-2 font-semibold">{heading}</th>)}</tr></thead>
        <tbody>{table.trials.map(trial => <tr key={trial.acronym} className="border-t border-line align-top"><td className={cellClass}><StudyIdentity trial={trial} /></td><td className={cellClass}><StudySummary trial={trial} /><SourceGaps trial={trial} /></td><td className={cellClass}><CriteriaList lines={trial.eligibility} /></td><td className={cellClass}><CriteriaList lines={trial.exclusions} /></td></tr>)}</tbody>
      </table>
      <div className="flex flex-wrap gap-2 border-t border-line p-3">{[['HTML', buildTableHtml], ['Markdown', buildTableMarkdown]].map(([format, build]) => { const label = `${table.title} (${format})`; return <button key={format} type="button" className={buttonClass} onClick={() => copyToClipboard?.(build(table), label)}>{copied === label ? 'Copied ✓' : `Copy as ${format}`}</button>; })}</div>
    </div>
  </details></>;
}

// Same wording and size as the Screener and Database filters.
const DISPLAY_LABELS = { ischemic: 'Ischemic stroke', ich: 'Hemorrhage (ICH)' };
// The live clock re-renders Trials every 30 seconds; nothing here depends on it.
export const EligibilityTables = memo(function EligibilityTables({ copyToClipboard, copied, onStateChange }) {
  const [category, setCategory] = useState('ischemic');
  return <div className="space-y-4"><div className="flex flex-wrap gap-2" role="group" aria-label="Stroke category filter">{Object.entries(CATEGORY_LABELS).map(([id, label]) => <button key={id} type="button" aria-pressed={category === id} className={buttonClass} onClick={() => { onStateChange?.(); setCategory(id); }}>{DISPLAY_LABELS[id] || label}</button>)}</div>{eligibilityTables.filter(table => table.category === category).map(table => <PhaseTable key={table.id} table={table} copyToClipboard={copyToClipboard} copied={copied} />)}<p className="text-sm text-mute">Recruiting and not-yet-recruiting profiles for ischemic stroke and ICH, with the same stored criteria as Database. Studies marked “Not screened” are criteria references only; SAH, AF and other profiles, and those not enrolling, are in Database only.</p><LocalStudiesNote /></div>;
});
export default EligibilityTables;
