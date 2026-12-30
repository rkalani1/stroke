// Clinic cards, evidence review of 2026-12-25: at-a-glance tables for AF timing and carotid stenosis, tool links and the changed
// statements. Grades come from the archived AHA/ASA and ESO transcriptions; numbers from the PubMed abstracts or PMC texts named here.
import { describe, expect, it } from 'vitest';
import { readClinicalReference } from '../scripts/reference-data.mjs';
import { bottomLine } from '../src/reference-search.js';
import { parseWorkspaceRoute } from '../src/workspace-routing.js';

const data = readClinicalReference();
const topic = id => data.topics.find(record => record.id === id);
const study = id => data.studies.find(record => record.id === id);
const pubmed = pmid => `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`;
const source = (record, pmid) => record.sources.find(item => item.url === pubmed(pmid));
const row = (record, situation) => record.atAGlance.find(item => item.situation.startsWith(situation));
const CARDS = ['af-timing', 'stroke-workup', 'stroke-classification', 'pfo', 'carotid', 'sicas', 'dissection', 'secondary-prevention', 'recovery'];

describe('AF timing at a glance', () => {
  const card = topic('af-timing');
  it('gives the ELAN early-arm start for each infarct size', () => {
    // ELAN (PMID 37222476): "within 48 hours after a minor or moderate stroke or on day 6 or 7 after a major stroke".
    expect(study('elan').comparison).toContain('Earlier: within 48 hours (minor or moderate stroke) or days 6–7 (major)');
    expect(row(card, 'Minor infarct')).toMatchObject({ situation: 'Minor infarct (≤1.5 cm)', action: 'Start the DOAC within 48 h' });
    // The day comes first, then what counts as that size.
    expect(row(card, 'Moderate infarct').action).toMatch(/^Start within 48 h\. Moderate: /);
    expect(row(card, 'Major infarct').action).toMatch(/^Start on day 6–7\. Major: /);
    expect(bottomLine(card.summary)).toContain('within 48 h of a minor or moderate infarct and on day 6–7 after a major one (ELAN schedule)');
    // Size classes: RAF-NOACs (PMC5779022), "in >1 artery territory (eg, MCA associated with anterior cerebral artery territory)".
    expect(row(card, 'Major infarct').action).toContain('more than one artery territory (such as MCA plus ACA)');
    expect(source(card, '29220330').access).toContain("ELAN's own tables could not be opened");
  });

  it('keeps guideline grades apart from trial schedules', () => {
    // ais-2026-157 (IIb, C-LD); secondary-prevention-2021-85 (IIa, B-NR) "beyond 14 days"; -86 (IIa, C-EO).
    expect(row(card, 'Hemorrhagic transformation').grade).toContain('AHA 2026 · COR 2b · ais-2026-157');
    expect(row(card, 'High risk of hemorrhagic conversion')).toMatchObject({ action: expect.stringContaining('more than 14 days is reasonable'), grade: 'AHA 2021 · COR 2a · p. 38' });
    expect(row(card, 'TIA with nonvalvular AF').grade).toContain('COR 2a (expert opinion)');
    // eso-ivt-2021-pico7.1-r1 (strong against, low certainty): "no antithrombotic drugs within 24 h of intravenous thrombolysis".
    expect(row(card, 'After IVT')).toEqual({ situation: 'After IVT', action: 'No DOAC in the first 24 h', grade: 'ESO 2021 · strong, low certainty' });
    expect(source(card, '33817340').access).toContain('within 24 h of IVT (PICO 7.1)');
    expect(card.caution).toContain('Outside AF, early anticoagulation within 48 h of onset is not recommended (AHA 2026, COR 3: No Benefit).');
  });

  it('states what the trials show for large infarcts, hemorrhage and antiplatelets before the DOAC', () => {
    // ELAN by infarct size (PMID 38805207): major "8 of 219 (3.7%)" vs "16 of 228 (7.0%)", OR 0.52 (0.21-1.18).
    expect(card.consider[1]).toContain('day 6–7 vs days 12–14 gave 3.7 vs 7.0% primary events (OR 0.52, 95% CI 0.21–1.18)');
    // OPTIMAS infarct volume (PMC13392158): sICH 3/238 vs 5/239 above 25 mL; 187 infarcts >50 mL; eligible "unless graded locally as
    // parenchymal hematoma 2 (PH2)". ELAN eligibility (PMC11775740): petechial only.
    expect(card.consider[1]).toContain('sICH was 3/238 early vs 5/239 delayed above 25 mL, but only 187 infarcts were >50 mL');
    expect(card.consider[2]).toContain('ELAN admitted only petechial changes, and OPTIMAS excluded PH2');
    // ELAN hemorrhagic transformation (PMID 38753452): 34 PH1 + 22 PH2; mRS 3-6 "25.1% [95% CI, 0.2% to 50.0%]".
    expect(card.consider[2]).toContain('parenchymal hematoma (56 participants)');
    expect(card.consider[2]).toContain('+25.1 percentage points, 95% CI 0.2–50.0');
    // ELAN antiplatelets (PMID 40494580): 1,090 of 2,013 (54.1%). ais-2026-136 (I, A), -146 (III: Harm, B-NR); same advice on the inpatient card.
    expect(card.consider[3]).toContain('54% of ELAN patients who took an antiplatelet first had no clear benefit or net harm (post hoc)');
    expect(card.consider[3]).toContain('without active coronary disease or a recent stent (COR 3: Harm)');
    expect(topic('inpatient-care').consider.join(' ')).toContain('do not add aspirin routinely to an anticoagulant');
    for (const text of [card.consider[3], topic('inpatient-care').summary]) expect(text).toContain('usually not in the first 24 h after IVT');
    for (const pmid of ['38753452', '39874037', '40494580', '41906919']) expect(source(card, pmid), pmid).toBeTruthy();
  });
});

describe('carotid stenosis at a glance', () => {
  const card = topic('carotid');
  it('covers symptoms, severity, timing and procedure with the grade of each', () => {
    // secondary-prevention-2021-60, -63 (I), -70 (III: No Benefit), -66, -64, -65, -67 (IIa), -69 (IIb, TCAR); ais-2026-added-33-1
    // (III: No Benefit); primary-prevention-2024-32 (I), -34, -35 (IIb).
    expect(card.atAGlance.map(item => [item.situation.replace(/:.*/, ''), item.grade])).toEqual([
      ['Symptomatic 70–99%', 'AHA 2021 · COR 1 · p. 32'],
      ['Symptomatic 50–69%', 'AHA 2021 · COR 1 · p. 32'],
      ['Symptomatic <50%', 'AHA 2021 · COR 3: No Benefit · p. 33'],
      ['Timing', 'AHA 2021 · COR 2a · p. 32; AHA 2026 · COR 3: No Benefit · p. 72'],
      ['Endarterectomy or stenting', 'AHA 2021 · COR 2a · p. 32–33'],
      ['Every symptomatic patient', 'AHA 2021 · COR 1 · p. 32'],
      ['Asymptomatic >70%', 'AHA 2024 · COR 1; COR 2b · p. 26'],
      ['Asymptomatic >50%, follow-up', 'AHA 2024 · COR 2b · p. 26']
    ]);
    expect(row(card, 'Symptomatic 70–99%').action).toContain('<6%');
    expect(row(card, 'Timing').action).toBe('Within 2 weeks of the event; no emergency endarterectomy within 48 h for acute stroke or unstable deficits without intracranial occlusion');
    expect(row(card, 'Endarterectomy or stenting').action).toContain('Endarterectomy at age ≥70 or within 1 week of the stroke');
  });

  it('reports the early strokes of CREST-2 with its 4-year result, as the study card does', () => {
    // CREST-2 (PMID 41269206): "seven strokes and one death occurred in the stenting group"; "three strokes ... nine strokes".
    expect(card.summary).toContain('despite 7 strokes and 1 death by day 44 (none with medical therapy)');
    expect(card.summary).toContain('(3.7 vs 5.3%), with 9 vs 3 strokes by day 44');
    expect(study('crest-2').result).toContain('seven strokes and one death with stenting versus none medically; nine versus three strokes in the endarterectomy trial');
    // ECST-2 (PMID 40252662): 429 patients, ≥50% stenosis, predicted 5-year risk <20%, "No evidence for a benefit of revascularisation".
    expect(card.summary).toContain('showed no benefit at 2 years (ECST-2, interim; 429 patients)');
    expect(study('ecst-2')).toMatchObject({ headline: 'Lower-risk carotid stenosis: no significant difference at 2 years', result: expect.stringContaining('did not differ significantly (medical/procedure win ratio 1.01; 95% CI 0.60–1.70)') });
    expect(card.caution).toContain('its stenting was transfemoral, not transcarotid (TCAR)');
  });
});

describe('links from the clinic cards to the tools that answer the question', () => {
  it('offers the AF, DAPT, PFO and carotid tools, and every link resolves', () => {
    const tools = new Set(data.calculators.map(tool => tool.id));
    const expected = { 'af-timing': ['crcl', 'doac-label', 'chadsvasc', 'has-bled'], 'secondary-prevention': ['dapt', 'abcd2'], pfo: ['rope', 'pascal'], carotid: ['nascet'] };
    for (const [id, ids] of Object.entries(expected)) {
      const linked = topic(id).related.map(link => parseWorkspaceRoute(link.href)).filter(route => route.surface === 'tools').map(route => route.tool);
      expect(linked, id).toEqual(ids);
      for (const tool of ids) expect(tools.has(tool), tool).toBe(true);
    }
    for (const id of CARDS) for (const link of topic(id).related) {
      const route = parseWorkspaceRoute(link.href);
      expect(route.surface, link.href).not.toBe('retired');
      if (route.surface === 'evidence') expect(topic(route.focusId), link.href).toBeTruthy();
    }
    expect(topic('stroke-workup').related).toContainEqual({ label: 'Young or cryptogenic stroke testing', href: '#/evidence/young-stroke-testing' });
  });
});

describe('secondary prevention: DAPT windows, asundexian and GLP-1 receptor agonists', () => {
  const card = topic('secondary-prevention');
  it('lists both AHA 2026 DAPT windows and the guideline behind them', () => {
    // ais-2026-147 (I, A) and -149 (IIa, B-R); secondary-prevention-2021-51 (IIa) for severe intracranial stenosis.
    expect(bottomLine(card.summary)).toContain('start aspirin plus clopidogrel within 24 h for 21 days, then one agent (AHA 2026, COR 1)');
    // ais-2026-147 names noncardioembolic stroke; without the word the row would also fit a minor stroke with AF.
    expect(row(card, 'Noncardioembolic minor stroke (NIHSS ≤3) or high-risk TIA (ABCD² ≥4), no IVT')).toMatchObject({ action: 'Aspirin + clopidogrel within 24 h for 21 days, then one agent', grade: 'AHA 2026 · COR 1' });
    expect(row(card, 'Presumed atherosclerotic cause, no IVT')).toMatchObject({ action: 'DAPT for 21 days is reasonable at 24–72 h (NIHSS ≤5 or ABCD² ≥4) or within 24 h (NIHSS 4–5)', grade: 'AHA 2026 · COR 2a' });
    expect(card.consider[0]).toContain('severe intracranial stenosis (DAPT for up to 90 days; AHA 2021, 2a)');
    expect(row(topic('minor-stroke-antiplatelets'), 'Presumed atherosclerotic cause').situation).toContain('NIHSS ≤5 or ABCD² ≥4 at 24–72 h, or NIHSS 4–5 within 24 h');
    expect(source(card, '41582814')).toBeTruthy();
  });

  it('states the asundexian label limits and bleeding signal with the numbers of the study card', () => {
    const label = card.consider.slice(1, 3).join(' '), limits = study('oceanic-stroke').limits;
    for (const phrase of ['50 mg once daily with antiplatelet therapy after recent noncardioembolic ischemic stroke (NIHSS ≤15) or high-risk TIA', 'for at least 24 h after', 'not recommended in Child-Pugh B or C; avoid combined P-gp and strong CYP3A4 inducers',
      'in the first 90 days (4.5 vs 3.1 per 100 person-years; HR 1.46, 95% CI 0.99–2.16), over age 75 (2.6 vs 1.7) and after high-risk TIA (2.9 vs 1.0)']) {
      expect(label).toContain(phrase);
      expect(limits).toContain(phrase);
    }
    expect(label).toContain('not for AF, where it was inferior to apixaban (OCEANIC-AF)');
    // Bleeding paper (PMID 42866879): "lower gastrointestinal bleeding in 102 (1.7%) and 59 (1.0%) (csHR, 1.75 [95% CI, 1.27-2.41])", the one significant difference named here.
    expect(label).toContain('lower GI 1.7 vs 1.0% (HR 1.75, 95% CI 1.27–2.41); major 1.9 vs 1.7% (not significant), numerically higher in the first 90 days');
    // OCEANIC-STROKE (PMID 41985132): 6.2 vs 8.4%, HR 0.74 (0.65-0.84); major bleeding 1.9 vs 1.7%.
    expect(card.summary).toContain('(OCEANIC-STROKE: 6.2 vs 8.4%; HR 0.74, 95% CI 0.65–0.84)');
    expect(study('oceanic-stroke').result).toContain('Ischemic stroke 6.2% vs 8.4% (cause-specific HR 0.74; 95% CI 0.65–0.84). Major bleeding 1.9% vs 1.7%');
    expect(card.caution).toContain('asundexian added to antiplatelet therapy is a separately tested exception');
    expect(card.sources.find(item => item.title.startsWith('Sunharbo'))).toMatchObject({ type: 'Drug label', checkedAt: '2026-12-10' });
    for (const pmid of ['41985132', '39225267', '42866879']) expect(source(card, pmid), pmid).toBeTruthy();
  });

  it('adds the FDA warning on NAION to the GLP-1 receptor agonist evidence', () => {
    // LAMP (PMID 41182740): 7.9 vs 13.8%, "underpowered"; pooled trials (PMID 42878597): "the finding is fragile".
    expect(card.consider[3]).toContain('(7.9 vs 13.8%) but was underpowered, and four pooled early-treatment trials show only a fragile gain in function');
    // FDA, November 2026: application holders are required to add the warning, so the card does not say that every label already has it.
    expect(card.consider[3]).toContain('Labels must now warn of a potential increased risk of NAION (ischemic optic neuropathy); refer sudden painless vision loss promptly to ophthalmology (FDA, November 2026)');
    expect(topic('primary-prevention').caution).toContain('a potential increased risk of NAION (ischemic optic neuropathy)');
  });
});

describe('mechanism cards', () => {
  it('says that empiric anticoagulation in ESUS can harm, and how much risk remains', () => {
    const card = topic('stroke-workup');
    // NAVIGATE ESUS (PMID 29766772): major bleeding "1.8%" vs "0.7%" per year.
    expect(card.summary).toContain('rivaroxaban raised major bleeding (NAVIGATE ESUS, 1.8 vs 0.7% per year)');
    expect(card.summary).not.toContain('were neutral');
    // PMID 43185222, standard care: 7% (95% CI, 6-8) at 1 to 2 years and 10% (8-13) at >2 to 5 years.
    expect(card.consider[1]).toContain('on standard care, 7% had a recurrent stroke or TIA at 1–2 years and 10% at >2–5 years (2026 meta-analysis)');
    // secondary-prevention-2021-142 and -143 (III: No Benefit): DOACs and ticagrelor in ESUS; -2, -3 (I) and -6, -7, -11 (IIa), -13 (IIb) for the workup.
    expect(row(card, 'ESUS: treatment')).toEqual({ situation: 'ESUS: treatment', action: 'Antiplatelet other than ticagrelor; no empiric anticoagulation', grade: 'AHA 2021 · COR 3: No Benefit (DOACs, ticagrelor)' });
    expect(row(card, 'Every ischemic stroke or TIA')).toMatchObject({ action: 'Brain CT or MRI, ECG, CBC, coagulation, glucose, HbA1c, creatinine and lipids', grade: 'AHA 2021 · COR 1' });
    expect(row(card, 'Cryptogenic stroke').grade).toBe('AHA 2021 · COR 2a');
    expect(row(card, 'ESUS: search').grade).toBe('AHA 2021 · COR 2b');
  });

  it('describes AF after PFO closure and the plan once closure is chosen', () => {
    // PFO-AF (PMID 43231475): 27.7% within 2 months, 34.0% over 24 months, "6 of 77 patients (7.8%". ESO 2024 consensus: closure within
    // 6 months, DAPT 1-6 months, then one antiplatelet for at least 5 years.
    const card = topic('pfo');
    expect(row(card, 'Closure chosen')).toEqual({ situation: 'Closure chosen', action: 'Within 6 months of the stroke, as early as infarct size and risk allow; DAPT for 1–6 months, then one antiplatelet for at least 5 years', grade: 'ESO 2024 expert consensus' });
    expect(card.consider[2]).toContain('27.7% within 2 months and 34.0% by 24 months, mostly early and self-limited; 6 of 77 with AF in the first year had it again later');
  });

  it('adds CASSISS beside SAMMPRIS', () => {
    // CASSISS (PMID 35943472): "8.0% [14/176] vs 7.2% [13/181]"; more than 3 weeks from the last symptoms.
    expect(topic('sicas').summary).toContain('CASSISS (China, 2022), which waited more than 3 weeks after the last event, found no benefit either (30-day stroke or death, or stroke in the territory to 1 year: 8.0 vs 7.2%)');
    // aha-dyslipidemia-2026-4-2-6-4 (I, A): LDL-C <55 mg/dL at very high risk, as on the secondary-prevention and lipid cards.
    expect(row(topic('sicas'), '50–99% stenosis, risk factors')).toMatchObject({ action: expect.stringContaining('LDL <70 mg/dL (<55 at very high risk)'), grade: 'AHA 2021 · COR 1; <55: ACC/AHA 2026' });
    expect(source(topic('sicas'), '41824552')).toBeTruthy();
  });

  it('opens the dissection table with acute treatment and limits the drug evidence', () => {
    const card = topic('dissection');
    expect(card.atAGlance[0]).toMatchObject({ situation: 'Acute stroke from cervical dissection', action: expect.stringMatching(/^IVT, and EVT for an LVO, are reasonable if otherwise eligible; IVT with intracranial extension: risk and benefit not well established$/) });
    // AHA 2024 statement: "start immediate antithrombotic treatment if deemed safe"; duration "3 to 6 months".
    expect(bottomLine(card.summary)).toContain('as soon as it is safe, for 3–6 months (AHA 2024)');
    expect(row(card, 'Start and duration')).toMatchObject({ action: 'As soon as it is safe, for 3–6 months (at least 3 months: COR 1)', grade: 'AHA 2024 statement; AHA 2021 · COR 1' });
    expect(row(card, 'Severe stenosis, occlusion or intraluminal thrombus').action).toBe('With low bleeding risk, anticoagulation may be warranted');
    // STOP-CAD (PMID 38335240): occlusive dissection HR 0.40 (0.18-0.88); major hemorrhage by day 180 HR 5.56 (1.53-20.13).
    expect(card.summary).toContain('fewer strokes only in occlusive dissection (adjusted HR 0.40, 95% CI 0.18–0.88) and with more major hemorrhage by day 180 (adjusted HR 5.56, 1.53–20.13)');
    // The two trial arms are labeled on the study cards, so the topic no longer prints unlabeled counts.
    expect(card.summary).not.toMatch(/3\/126 vs 1\/124/);
    expect(card.caution).toBe('Neither CADISS nor TREAT-CAD was powered to prove equivalence, and neither tested DOACs; STOP-CAD was not randomized.');
  });

  it('opens the TOAST and recovery cards with what to do', () => {
    expect(bottomLine(topic('stroke-classification').summary)).toMatch(/^Assign a TOAST subtype after brain imaging, vessel imaging and cardiac evaluation/);
    expect(bottomLine(topic('recovery').summary)).toMatch(/^After ischemic stroke, provide formal inpatient interdisciplinary assessment and rehabilitation/);
    // ESTREL (PMID 40982270): mean difference -0.90 points (95% CI -3.78 to 1.98) in 610 patients.
    expect(topic('recovery').consider[0]).toContain('did not improve 3-month Fugl-Meyer scores (ESTREL, 610 patients: −0.9 points, 95% CI −3.8 to 2.0');
  });
});
