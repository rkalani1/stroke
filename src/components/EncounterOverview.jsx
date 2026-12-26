import React, { useEffect, useRef, useState } from 'react';
import { encounterOverview, focusEncounterTarget } from '../encounter-overview.js';

export const ENCOUNTER_SECTIONS = [['context', 'Context'], ['exam', 'Examination'], ['safety', 'Decision review'], ['handoff', 'Documentation']];

export function EncounterNavigation() {
  // The phone section select moves focus only on an explicit choice (WCAG 3.2.2). Arrow, Home, End and
  // Page keys and type-ahead letters change a closed select at once (Windows, Linux), within that key's
  // task: such a change only shows the section, and Enter goes there. A pick from the opened list (mouse,
  // touch or keyboard) comes in a later task and goes at once. At rest the select reads "Sections", so
  // picking the section shown again still goes there.
  const [choice, setChoice] = useState(''), browsing = useRef(false);
  const browse = ({ key }) => { if (/^(Arrow|Home|End|Page)|^[^ ]$/.test(key)) { browsing.current = true; setTimeout(() => { browsing.current = false; }); } };
  const go = id => { setChoice(''); focusEncounterTarget(`${id}-title`); };
  // The current section is the lowest one that has reached the upper half of the screen.
  const [current, setCurrent] = useState('context');
  useEffect(() => {
    const reached = {}, reading = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => { reached[target.id] = isIntersecting; });
      setCurrent((ENCOUNTER_SECTIONS.filter(([id]) => reached[id]).pop() || ENCOUNTER_SECTIONS[0])[0]);
    }, { rootMargin: '0px 0px -50%' });
    ENCOUNTER_SECTIONS.forEach(([id]) => reading.observe(document.getElementById(id)));
    return () => reading.disconnect();
  }, []);
  return <nav className="encounter-sections" aria-label="Encounter sections">
    <div className="encounter-section-buttons">{ENCOUNTER_SECTIONS.map(([id, label]) => <button type="button" key={id} aria-current={current === id || undefined} onClick={() => focusEncounterTarget(`${id}-title`)}>{label}</button>)}</div>
    <select className="workspace-secondary-action encounter-section-select" aria-label="Jump to encounter section" value={choice} onKeyDown={event => { if (event.key === 'Enter' && choice) { event.preventDefault(); go(choice); } else browse(event); }} onKeyPress={browse} onChange={event => { if (browsing.current) setChoice(event.target.value); else go(event.target.value); }} onBlur={() => setChoice('')}><option value="" disabled>Sections</option>{ENCOUNTER_SECTIONS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
  </nav>;
}

// One bar for finding the way around: the sections, and the next missing core entry with the number still
// missing. The pinned case bar shows the entered values.
export default function EncounterOverview({ state, now }) {
  const { missing, hold, doseHeld, next } = encounterOverview(state, now);
  // A held dose counts as a hold here as well, so this line and the case bar's dose never disagree.
  const status = missing.length ? <><b>{missing.length}</b> core {missing.length === 1 ? 'entry' : 'entries'} missing</> : hold || doseHeld ? 'IVT held' : 'Core entries recorded';
  return <div className="encounter-section-nav">
    <EncounterNavigation />
    <aside className="encounter-next-entry" aria-label="Encounter at a glance">{next
      ? <button type="button" className="workspace-secondary-action" onClick={() => focusEncounterTarget(next.target)}><small>{status}</small> <span>Next: {next.label}<span aria-hidden="true">&nbsp;→</span></span></button>
      : <p>{status}</p>}</aside>
  </div>;
}
