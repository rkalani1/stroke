// src/evidence/search-trials.js
//
// The Trials rows of the global search (src/components/QuickSearch.jsx): the acronym, NCT number,
// registry acronym, status label, full study name and bedside summary a result row shows, and
// nothing else. Global search reads no criteria, so importing src/evidence/screenerTrials.js and
// the eligibility engine for these rows put the whole registry (131 KB raw / 34 KB gzip) in the
// chunk the first Ctrl+K downloads, before the service worker has taken over.
//
// This is a projection, not a second source. The status label is the one enrollmentLabel() resolves
// for a study with no screening result, so "locally" stays on a local study-team check and is never
// read as the registry status. tests/search-weight-2026-12-26.test.js rebuilds every row from
// src/evidence/screenerTrials.js and fails on any difference, so a registry edit — a new profile, a
// renamed study, a status or local-activation change — has to be copied here.
const TRIALS = [
  {
    acronym: 'STEP',
    nct: 'NCT06289985',
    status: 'Recruiting (registry)',
    name: 'StrokeNet Thrombectomy Endovascular Platform',
    summary: 'EVT vs medical management for NIHSS 0–5 with ICA/M1 occlusion, or NIHSS ≥8 with non-dominant/co-dominant M2 or M3 occlusion, ≤24 h. Excludes dominant M2.'
  },
  {
    acronym: 'PICASSO',
    nct: 'NCT05611242',
    keywords: 'PICASSO',
    status: 'Recruiting (registry)',
    name: 'Proximal Internal Carotid Artery Acute Stroke Secondary to Tandem or Local Occlusion Thrombectomy Trial',
    summary: 'Acute carotid stenting vs non-stenting approach during EVT for tandem/proximal ICA 70–100% lesions; age 18–79, NIHSS ≥4, ≤16 h, ASPECTS ≥7, IVT-ineligible or failed.'
  },
  {
    acronym: 'TESTED',
    nct: 'NCT05911568',
    status: 'Recruiting (registry)',
    name: 'Treatment with Endovascular Intervention for Stroke Patients with Existing Disability',
    summary: 'Cohort study comparing EVT with medical management in LVO-AIS with pre-stroke mRS 3–4.'
  },
  {
    acronym: 'MINUTE',
    nct: 'NCT07260916',
    status: 'Recruiting (registry)',
    name: 'Minimally Invasive Neuroendoscopic Ultra-Early Targeted ICH Evacuation',
    summary: 'Ultra-early SCUBA endoscopic evacuation for basal-ganglia hemorrhage ≥20 mL by ABC/2, randomized within 16 h of LKW and 2 h of arrival.'
  },
  {
    acronym: 'CLARITY',
    nct: 'NCT07174414',
    status: 'Recruiting (registry)',
    name: 'Cilostazol for Prevention of Recurrent Stroke Trial',
    summary: 'Phase 3 trial of cilostazol vs placebo added to single or dual antithrombotic therapy (aspirin, clopidogrel and/or ticagrelor) after ischemic stroke or high-risk TIA (ABCD2 ≥6) within 180 days, with ≥2 listed risk factors. Excludes atrial fibrillation, mechanical heart valve or LVAD.'
  },
  {
    acronym: 'INTERCEPT',
    nct: 'NCT05723926',
    status: 'Not yet open locally (registry: recruiting)',
    name: 'Carotid Implants for PreveNtion of STrokE ReCurrEnce from Large Vessel Occlusion in Atrial Fibrillation Patients Treated with Oral Anticoagulation',
    summary: 'Bilateral carotid filters added to OAC in clinical AF after an ischemic stroke <6 weeks ago, or 6–52 weeks ago if already on OAC at the index stroke.'
  },
  {
    acronym: 'ASPIRE',
    nct: 'NCT03907046',
    status: 'Recruiting (registry)',
    name: 'Anticoagulation in Intracerebral Hemorrhage (ICH) Survivors for Stroke Prevention and Recovery',
    summary: 'Apixaban vs aspirin in patients with recent ICH (randomized 14–180 days after onset) and non-valvular atrial fibrillation or flutter.'
  },
  {
    acronym: 'SATURN',
    nct: 'NCT03936361',
    status: 'Recruiting (registry)',
    name: 'Statins Use in Intracerebral Hemorrhage Patients',
    summary: 'Statin continuation vs discontinuation after spontaneous lobar ICH (within 7 days) in patients taking a statin at onset.'
  },
  {
    acronym: 'SCOUTS-3',
    nct: 'NCT06722755',
    keywords: 'SCOUTS3',
    status: 'Recruiting (registry)',
    name: 'Stroke and CPAP Outcome Study 3',
    summary: 'Ischemic stroke or ICH ≤30 days, at inpatient rehabilitation admission: tests for obstructive sleep apnea (OSA), then randomizes those with OSA to intensive vs standard CPAP support. Known OSA is not required; positive airway pressure use within 14 days before the stroke excludes.'
  },
  {
    acronym: 'VERIFY',
    nct: 'NCT05338697',
    status: 'Recruiting (registry)',
    name: 'Validation of Early Prognostic Data for Recovery Outcome after Stroke for Future, Higher Yield Trials',
    summary: 'TMS and MRI predictors of upper extremity recovery. Requires consent within 24–96 h of stroke onset or last known well.'
  },
  {
    acronym: 'MR-PICS',
    nct: 'NCT06506279',
    keywords: 'MRPICS',
    status: 'Recruiting (registry)',
    name: 'Motor Recovery through Plasticity-Inducing Cortical Stimulation',
    summary: 'Invasive cortical stimulation in chronic stroke patients (stroke ≥6 months prior, post-stroke mRS 3–4, available for 54 weeks).'
  },
  {
    acronym: 'TELE-REHAB-2',
    nct: 'NCT06682429',
    keywords: 'TR-2',
    status: 'Not yet open locally (registry: recruiting)',
    name: 'Telerehabilitation in the home after stroke',
    summary: '6-week course of intensive home arm telerehabilitation in patients aged 18–85, 90–270 days after ischemic stroke or ICH.'
  },
  {
    acronym: 'DISCOVERY',
    nct: 'NCT04916210',
    keywords: 'DISCOVERY',
    status: 'Not enrolling locally (registry: recruiting)',
    name: 'Determinants of Incident Stroke Cognitive Outcomes and Vascular Effects on RecoverY',
    summary: 'Observational study of cognitive recovery and dementia after AIS, primary ICH or aneurysmal SAH. Age ≥18, baseline within 6 weeks, no pre-stroke dementia; self or proxy consent and pre-stroke English/Spanish fluency. Additional MRI and PET/CT tiers have separate exclusions; not screened automatically.'
  },
  {
    acronym: 'ESTER-DOAC',
    nct: 'NCT07621796',
    keywords: 'ESTER-DOAC',
    status: 'Not yet recruiting (registry)',
    name: 'Efficacy and Safety of Tenecteplase Among acutE Ischemic Stroke Patients With Recent Ingestion of Direct Oral Anticoagulant (ESTER-DOAC)',
    summary: 'IV tenecteplase vs placebo (1:1) for disabling ischemic stroke within 4.5 h after a DOAC dose within 48 h; ASPECTS ≥6; no planned EVT within 30 min of study drug.'
  },
  {
    acronym: 'EVEREST',
    nct: 'NCT07356284',
    keywords: 'EVEREST',
    status: 'Recruiting (registry)',
    name: 'Emergent Large Vessel Occlusion Endovascular Rescue Therapy With Underlying Intracranial Stenosis',
    summary: 'Rescue stenting vs no stenting after thrombectomy for ICA/M1/proximal M2 occlusion with 70–99% residual stenosis; age 18–80, NIHSS ≥6, ASPECTS ≥6, pre-mRS 0–2; no AF.'
  },
  {
    acronym: 'Autologous mitochondria',
    nct: 'NCT04998357',
    status: 'Recruiting (registry)',
    name: 'Autologous Mitochondrial Transplant for Cerebral Ischemia',
    summary: 'Safety study (target 20): autologous mitochondria infused intra-arterially during standard-of-care thrombectomy for LVO or angioplasty for post-aSAH vasospasm; age 18–85.'
  },
  {
    acronym: 'ORION',
    nct: 'NCT06990867',
    keywords: 'ORION',
    status: 'Recruiting (registry)',
    name: 'Optimizing Reperfusion to Improve Outcomes and Neurologic Function (ORION): A Multicenter, Double-Blind, Placebo-Controlled, Randomized, Parallel-Group, Phase 2/3 Study to Evaluate the Efficacy and Safety of JX10 in Acute Ischemic Stroke With Late Presentations',
    summary: 'JX10 (a thrombolytic) vs placebo at 4.5–24 h for ICA, MCA (M1/M2/distal), ACA or PCA occlusion with salvageable tissue; age 18–90, NIHSS ≥5; no large core.'
  },
  {
    acronym: 'ReMEDy2',
    nct: 'NCT05065216',
    keywords: 'ReMEDy2',
    status: 'Recruiting (registry)',
    name: 'Phase 2/3 Adaptive Design, Randomized Double-blind Placebo-controlled Study to Evaluate the Safety and Efficacy of DM199 for the Treatment of Acute Ischemic Stroke (ReMEDy2 Trial)',
    summary: 'Rinvecalinase alfa vs placebo within 24 h for NIHSS 5–15 without LVO or thrombectomy; age 18–90, pre-mRS 0–1; after thrombolysis only with a persistent deficit ≥6 h later.'
  },
  {
    acronym: 'BLOCK-SAH',
    nct: 'NCT06008795',
    keywords: 'BLOCK-SAH',
    status: 'Recruiting (registry)',
    name: 'Pterygopalatine Fossa (PPF) Block as an Opioid Sparing Treatment for Acute Headache in Spontaneous Subarachnoid Hemorrhage',
    summary: 'Pterygopalatine fossa block vs placebo for refractory headache after spontaneous SAH; age 18–85, Hunt–Hess 1–3 or WFNS 1–4 with GCS verbal ≥4.'
  },
  {
    acronym: 'HARNESS',
    nct: 'NCT05591196',
    keywords: 'HARNESS',
    status: 'Recruiting (registry)',
    name: 'Hand and Arm Motor Recovery Via Non-invasive Electrical Spinal Cord Stimulation After Stroke',
    summary: 'Transcutaneous cervical spinal cord stimulation plus activity-based rehab vs rehab alone for moderate arm weakness ≥6 months after a single ischemic stroke; age 21–80; English speaking.'
  },
  {
    acronym: 'REACT-AF',
    nct: 'NCT05836987',
    keywords: 'REACT-AF',
    status: 'Recruiting (registry)',
    name: 'REACT-AF: Rhythm Evaluation for AntiCoagulaTion With Continuous Monitoring of Atrial Fibrillation',
    summary: 'Smartwatch-guided 1-month DOAC courses vs continuous DOAC for non-permanent AF with CHA₂DS₂-VASc 1–5 (men) or 2–5 (women) and no prior stroke or TIA; age 22–85.'
  },
  {
    acronym: 'ROXI-INCLINE',
    nct: 'NCT07430956',
    keywords: 'ROXI-INCLINE',
    status: 'Recruiting (registry)',
    name: 'A Master Protocol for a Phase 3, Randomized, Multicenter, Double-blind Study to Assess Stroke and Systemic Embolism Prevention With REGN7508 and REGN9933, Monoclonal Antibodies Against Factor XI, Versus Placebo in Participants With Atrial Fibrillation for Whom Oral Anticoagulation is Unsuitable (ROXI-INCLINE)',
    summary: 'Factor XI antibodies (REGN7508 or REGN9933) vs placebo in AF or flutter with CHA₂DS₂-VA ≥4 (or 3 plus enrichment) when oral anticoagulation is judged unsuitable.'
  },
  {
    acronym: 'STAR',
    nct: 'NCT04994756',
    keywords: 'STAR',
    status: 'Recruiting (registry)',
    name: 'Stroke Thrombectomy and Aneurysm Registry',
    summary: 'Observational registry of patients undergoing intervention for a CNS vascular lesion (thrombectomy, aneurysm and other lesions); no study treatment.'
  },
  {
    acronym: 'CADASIL cohort',
    nct: 'NCT05677880',
    status: 'Recruiting (registry)',
    name: 'Unraveling the Early Phases of Cerebral Autosomal Dominant Arteriopathy With Subcortical Infarcts and Leukoencephalopathy (CADASIL)',
    summary: 'Observational cohort with three in-person MRI and blood visits over 36 months for NOTCH3 carriers (or those at risk) and non-carrier controls; age ≥18, mRS <4, study companion required.'
  }
];

// Status leads the subtitle (the database's own label) so truncation never hides it; the full study
// name and bedside summary (population, condition, intervention) are searchable as body text, so
// they rank below Evidence matches.
export const SEARCH_TRIALS = TRIALS.map(({ acronym, nct, keywords, status, name, summary }) => ({
  acronym, nct, keywords, subtitle: [status, name].filter(Boolean).join(' · '), body: `${name} ${summary}`
}));

export default SEARCH_TRIALS;
