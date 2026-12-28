// Optional encounter documentation, shared by the form and note formatter.
// These fields record clinician observations and plans; none determine care.
import { supplementaryResult, supplementaryReviewed } from './supplementary-calculators.js';
import { numericInput } from './encounter-clinical-review.js';
import { treatmentRecorded, reversalRecorded, RETAINED_REVERSAL_NOTE } from './encounter-timeline.js';

const choice = (key, label, options, extra = {}) => ({ key, label, type: 'select', options: options.map(option => Array.isArray(option) ? option : [option, option]), ...extra });
const text = (key, label, extra = {}) => ({ key, label, type: 'textarea', ...extra });
const number = (key, label, min, max, extra = {}) => ({ key, label, type: 'number', min, max, step: 1, ...extra });
const date = (key, label, extra = {}) => ({ key, label, type: 'date', ...extra });
const yesNo = (key, label, extra) => choice(key, label, [['yes', 'Yes'], ['no', 'No']], extra);
const status = (key, label, extra) => choice(key, label, ['Not indicated', 'Planned', 'Ordered', 'In progress', 'Completed', 'Declined', 'Deferred'], extra);
const diagnosis = (...values) => state => values.includes(state.note?.diagnosisCategory);
const acute = state => state.context === 'acute';
const followUp = state => state.context === 'follow-up';
const acuteIschemic = state => acute(state) && diagnosis('ischemic')(state);
const treatment = state => acuteIschemic(state) || treatmentRecorded(state);
const entered = key => state => hasValue(state.details?.[key]);
const is = (key, ...values) => state => values.includes(state.details?.[key]);
const and = (...conditions) => state => conditions.every(condition => condition(state));
const yes = key => is(key, 'yes');
const isIch = diagnosis('ich'), isSah = diagnosis('sah'), isCvt = diagnosis('cvt'), isTia = diagnosis('tia');
const isMimicOrOther = diagnosis('mimic', 'other');
const sahAneurysmReview = and(isSah, is('sahCause', 'Aneurysmal', 'Uncertain'));
const dualAntiplateletPlan = is('antithromboticPlanType', 'Dual antiplatelet');
const transferPlanned = state => entered('transferStatus')(state) && !is('transferStatus', 'Not needed')(state);
const reperfusionEntered = entered('reperfusionReview');
const afterEvt = is('reperfusionReview', 'After EVT', 'After IV thrombolysis and EVT');
const dischargeEntered = entered('dischargeReview');
const worksheetResult = (state, id) => supplementaryReviewed(state, id) ? supplementaryResult(state, id) : null;
// Unit-plausibility cautions a worksheet result carries; the Encounter field shows them as the note prints them.
export const worksheetCautions = result => [result?.heightWarning, result?.neckWarning].filter(Boolean);
const worksheet = (id, name) => ({ key: `${id}-worksheet`, type: 'worksheet', calculator: id, name, label: `Reviewed ${name} score` });
const mrsOptions = [
  ['0', '0 — No symptoms'], ['1', '1 — Symptoms without significant disability'],
  ['2', '2 — Slight disability; manages own affairs without assistance'],
  ['3', '3 — Some help required; walks without assistance'],
  ['4', '4 — Unable to walk or attend to bodily needs without assistance'],
  ['5', '5 — Bedbound; requires constant nursing care'], ['6', '6 — Death']
];

// The form and readiness projection share these canonical observations.
export const TIA_RISK_FIELDS = [
  ['tiaDwiPositive', 'dwiPositive', 'TIA presentation with DWI lesion'],
  ['tiaRecurrent', 'crescendoOrRecurrent', 'Crescendo or recurrent episodes'],
  ['tiaPersistentDeficit', 'persistentDeficit', 'Persistent deficit at reassessment'],
  // AHA TIA ED statement 2023 (tia-ed-2023-50): presumed symptomatic >50% extracranial or intracranial stenosis warrants admission.
  ['tiaSevereCarotid', 'symptomaticCarotidSevere', 'Presumed symptomatic extracranial or intracranial stenosis >50%'],
  ['tiaCardioembolic', 'suspectedCardioembolism', 'Suspected cardioembolic source']
];

export const ENCOUNTER_DETAIL_GROUPS = [
  { id: 'context-details', section: 'context', title: 'Consultation & symptom course', fields: [
    choice('consultRole', 'Consultation requested by', ['Emergency clinician', 'Hospitalist', 'Neurologist', 'Intensivist', 'Advanced practice clinician', 'Other clinician']),
    choice('affectedSide', 'Affected side', ['Left', 'Right', 'Bilateral', 'Not lateralizing']),
    yesNo('weightEstimated', 'Weight estimated'),
    text('preIvtBP', 'Documented pre-IVT blood pressure', { when: treatment }),
    text('preIvtBPTime', 'Pre-IVT blood pressure measurement time', { when: treatment }),
    choice('symptomTrajectory', 'Symptom trajectory', ['Persistent', 'Improving', 'Resolved', 'Fluctuating', 'Progressive', 'Recurrent']),
    number('onsetNihss', 'Previously documented onset NIHSS', 0, 42, { when: acute }),
    text('onsetNihssSource', 'Onset NIHSS source / limitations', { when: and(acute, entered('onsetNihss')) }),
    choice('allergyReview', 'Allergy review', ['Reviewed — no known allergies', 'Reviewed — allergies documented', 'Unable to verify']),
    text('allergies', 'Allergies and reported reactions', { when: is('allergyReview', 'Reviewed — allergies documented', 'Unable to verify') }),
    yesNo('contrastAllergy', 'Prior iodinated contrast reaction'),
    text('contrastReaction', 'Contrast reaction / clinician plan', { when: yes('contrastAllergy') })
  ] },
  { id: 'phenotype', section: 'exam', title: 'Territory, phenotype & course', fields: [
    choice('strokeTerritory', 'Clinical territory', ['Anterior circulation', 'Posterior circulation', 'Multiple territories', 'Uncertain']),
    choice('strokePhenotype', 'Clinical phenotype', ['Cortical', 'Subcortical / lacunar', 'Brainstem', 'Cerebellar', 'Retinal', 'Mixed', 'Uncertain']),
    text('courseObservations', 'Interval examination / symptom course'),
    yesNo('seizureAtOnset', 'Seizure observed at onset', { when: acute }),
    text('seizureAtOnsetDetails', 'Observed seizure and recovery', { when: and(acute, yes('seizureAtOnset')) }),
    text('additionalImaging', 'Additional imaging findings / comparison')
  ] },
  { id: 'diagnosis-details', section: 'safety', title: 'Diagnosis-specific review & plans', when: diagnosis('ich', 'sah', 'cvt', 'tia', 'mimic', 'other'), fields: [
    choice('ichLocation', 'ICH location', ['Lobar', 'Deep', 'Brainstem', 'Cerebellar', 'Multiple', 'Uncertain'], { when: isIch }),
    yesNo('ichDeterioration', 'ICH clinical deterioration', { when: isIch }),
    yesNo('ichMassEffect', 'ICH mass effect / midline shift', { when: isIch }),
    yesNo('ichHydrocephalus', 'ICH hydrocephalus', { when: isIch }),
    text('ichBpPlan', 'ICH clinician BP plan', { when: isIch }),
    choice('ichReversalStatus', 'Anticoagulant reversal status', ['Not indicated', 'Under review', 'Planned', 'Administered', 'Deferred'], { when: diagnosis('ich', 'sah') }),
    text('ichReversalDetails', 'Reversal agent / documented action / response', { when: and(diagnosis('ich', 'sah'), entered('ichReversalStatus')) }),
    status('ichNeurosurgery', 'Neurosurgical review', { when: isIch }),
    text('ichSurgicalPlan', 'Neurosurgical findings / decision', { when: isIch }),
    yesNo('ichCaaFeatures', 'CAA features documented', { when: isIch }),
    text('ichAntithromboticPlan', 'Antithrombotic resumption decision / rationale', { when: isIch }),
    choice('sahCause', 'SAH suspected cause', ['Aneurysmal', 'Non-aneurysmal', 'Traumatic', 'Uncertain'], { when: isSah }),
    text('sahAneurysmLocation', 'Aneurysm location', { when: sahAneurysmReview }),
    number('sahAneurysmSize', 'Aneurysm size (mm)', 0, undefined, { step: 'any', when: sahAneurysmReview }),
    choice('sahSecuringStatus', 'Aneurysm securing status', ['Unsecured', 'Planned', 'Coiled', 'Clipped', 'Other treatment', 'No aneurysm identified'], { when: isSah }),
    yesNo('sahHydrocephalus', 'SAH hydrocephalus', { when: isSah }),
    choice('sahEvdStatus', 'External ventricular drain status', ['Not indicated', 'Under review', 'Planned', 'Placed', 'Removed'], { when: isSah }),
    choice('sahDciReview', 'Delayed cerebral ischemia assessment', ['Not suspected', 'Concern under evaluation', 'Diagnosed'], { when: isSah }),
    yesNo('sahSeizures', 'SAH seizures documented', { when: isSah }),
    text('sahPlan', 'SAH BP / surveillance / medication / neurosurgical plan', { when: isSah }),
    choice('cvtProvocation', 'CVT provoking context', ['Provoked', 'Unprovoked', 'Under evaluation'], { when: isCvt }),
    text('cvtProvokingFactors', 'CVT provoking factors / thrombophilia findings', { when: isCvt }),
    choice('cvtAnticoagPhase', 'CVT anticoagulation phase', ['Under review', 'Acute treatment', 'Transition', 'Maintenance', 'Completed', 'Held / deferred'], { when: isCvt }),
    text('cvtAnticoagPlan', 'CVT agent / duration / transition plan', { when: isCvt }),
    yesNo('cvtIcpConcern', 'CVT intracranial pressure concern', { when: isCvt }),
    yesNo('cvtSeizures', 'CVT seizures documented', { when: isCvt }),
    status('cvtHematology', 'Hematology review', { when: isCvt }),
    text('cvtAdditionalPlan', 'CVT pressure / seizure / specialty plan', { when: isCvt }),
    status('tiaMri', 'TIA MRI / DWI workup', { when: isTia }),
    status('tiaVascularImaging', 'TIA head / neck vascular imaging workup', { when: isTia }),
    status('tiaCardiacWorkup', 'TIA ECG / rhythm workup', { when: isTia }),
    ...TIA_RISK_FIELDS.map(([key, , label]) => yesNo(key, label, { when: isTia })),
    yesNo('tiaWorkupComplete', 'Same-day TIA workup complete', { when: isTia }),
    yesNo('tiaFollowupAccess', 'Rapid neurology or TIA-clinic follow-up confirmed (ideally ≤48 h)', { when: isTia }),
    text('tiaDispositionAssessment', 'TIA workup gaps / disposition assessment', { when: isTia }),
    choice('mimicDifferential', 'Alternative diagnosis under consideration', ['Seizure / postictal deficit', 'Migraine', 'Metabolic / toxic', 'Peripheral vestibular disorder', 'Functional neurologic disorder', 'Structural lesion', 'Infection', 'Other / uncertain'], { when: isMimicOrOther }),
    text('mimicEvidence', 'Findings supporting differential / unresolved concerns', { when: isMimicOrOther })
  ] },
  { id: 'etiology', section: 'safety', title: 'Etiology & diagnostic workup', when: diagnosis('ischemic', 'tia', 'cvt', 'other'), fields: [
    choice('toastClassification', 'Documented etiologic classification', ['Large artery atherosclerosis', 'Cardioembolism', 'Small vessel occlusion', 'Other determined cause', 'Undetermined cause'], { when: diagnosis('ischemic', 'tia') }),
    text('etiologyEvidence', 'Etiology evidence / uncertainty'),
    status('echoStatus', 'Echocardiography status'),
    choice('echoType', 'Echocardiography type', ['TTE', 'TTE with bubble study', 'TEE', 'TTE and TEE'], { when: entered('echoStatus') }),
    text('echoFindings', 'Echocardiography findings', { when: is('echoStatus', 'Completed') }),
    choice('rhythmMonitoring', 'Rhythm monitoring', ['Telemetry', 'External ambulatory monitor', 'Implantable monitor', 'Existing implanted device review', 'Not planned']),
    text('rhythmFindings', 'Rhythm findings / planned duration', { when: entered('rhythmMonitoring') }),
    yesNo('afDetected', 'Atrial fibrillation documented'),
    choice('pfoReview', 'PFO evaluation', ['Not indicated', 'Pending', 'Not identified', 'Identified — assessment pending', 'Assessed']),
    text('pfoFindings', 'PFO findings / clinician plan', { when: is('pfoReview', 'Identified — assessment pending', 'Assessed') }),
    choice('vascularEtiology', 'Vascular cause under review', ['Carotid stenosis', 'Intracranial stenosis', 'Dissection', 'Other arteriopathy', 'None identified', 'Uncertain']),
    text('vascularFindings', 'Vascular findings / revascularization or follow-up plan', { when: entered('vascularEtiology') }),
    text('etiologyPendingTests', 'Etiologic tests pending / responsible service')
  ] },
  { id: 'prevention', section: 'safety', title: 'Secondary prevention & medication review', when: diagnosis('ischemic', 'tia', 'ich', 'sah', 'cvt'), fields: [
    choice('antithromboticPlanType', 'Antithrombotic plan', ['Single antiplatelet', 'Dual antiplatelet', 'Asundexian with antiplatelet therapy', 'Anticoagulant', 'Combination under specialist review', 'Held / deferred', 'Not indicated', 'Undecided']),
    // Asundexian (Sunharbo) U.S. label, 11/2026: with antiplatelet therapy after recent noncardioembolic ischemic stroke (NIHSS ≤15) or
    // high-risk TIA; withheld ≥24 h after thrombolysis; not recommended in Child-Pugh B/C; avoid combined P-gp and strong CYP3A4 inducers.
    choice('asundexianLabelReview', 'Asundexian label checks (with antiplatelet therapy after recent noncardioembolic stroke NIHSS ≤15 or high-risk TIA; withheld ≥24 h after thrombolysis; not Child-Pugh B/C; no combined P-gp and strong CYP3A4 inducer)', ['All label checks reviewed', 'A label check is not met — plan under review', 'Not yet reviewed'], { when: is('antithromboticPlanType', 'Asundexian with antiplatelet therapy') }),
    text('antithromboticPlan', 'Antithrombotic regimen / indication / rationale'),
    date('daptStartDate', 'Documented DAPT start date', { when: dualAntiplateletPlan }),
    date('daptStopDate', 'Planned DAPT stop date', { when: dualAntiplateletPlan, after: 'daptStartDate', afterLabel: 'DAPT start' }),
    text('daptTransition', 'Planned DAPT transition', { when: dualAntiplateletPlan }),
    number('daptMissedDoses', 'Reported missed DAPT doses in 7 days', 0, undefined, { when: dualAntiplateletPlan }),
    choice('medicationAdherence', 'Medication adherence review', ['No missed doses reported', 'Missed doses reported', 'Access / affordability barrier', 'Unable to assess']),
    text('adherencePlan', 'Adherence barriers / agreed plan', { when: entered('medicationAdherence') }),
    text('interactionReview', 'Medication interactions / reconciliation findings'),
    text('lipidPlan', 'Lipid results / clinician target / medication plan'),
    text('preventionBpPlan', 'Long-term BP target / medication plan'),
    text('diabetesPlan', 'Diabetes assessment / management plan'),
    choice('tobaccoStatus', 'Tobacco use', ['Never', 'Former', 'Current', 'Unable to assess']),
    text('tobaccoPlan', 'Tobacco cessation discussion / plan', { when: is('tobaccoStatus', 'Current', 'Former') }),
    text('lifestylePlan', 'Exercise / nutrition / alcohol / substance-use plan'),
    text('hormonalRiskReview', 'Hormonal therapy / reproductive risk discussion')
  ] },
  { id: 'supportive-care', section: 'safety', title: 'Supportive care & goals', when: acute, fields: [
    choice('swallowScreen', 'Swallow screen', ['Pending', 'Passed', 'Failed', 'Not testable', 'Not indicated']),
    status('slpAssessment', 'SLP assessment'),
    choice('nutritionRoute', 'Current nutrition route', ['Oral', 'NPO', 'Nasogastric / nasoenteric', 'Gastrostomy', 'Parenteral', 'Under review']),
    text('nutritionPlan', 'Swallow / nutrition plan'),
    choice('mobilityStatus', 'Mobilization status', ['Not assessed', 'Bed rest prescribed', 'Assisted mobilization', 'Independent mobilization', 'Deferred due to concern']),
    text('mobilityPlan', 'Mobilization / therapy plan'),
    choice('vtePrevention', 'VTE prevention status', ['Under review', 'Mechanical prophylaxis', 'Pharmacologic prophylaxis', 'Both', 'Held / deferred', 'Not indicated']),
    text('vtePlan', 'VTE prevention plan / rationale'),
    yesNo('feverConcern', 'Fever / infection concern'),
    text('feverPlan', 'Fever evaluation / management', { when: yes('feverConcern') }),
    yesNo('edemaConcern', 'Cerebral edema / pressure concern'),
    text('edemaPlan', 'Pressure / osmotic therapy / surgical coordination plan', { when: yes('edemaConcern') }),
    choice('goalsDiscussion', 'Goals-of-care discussion', ['Not yet discussed', 'Discussed', 'Deferred', 'Unable to obtain']),
    choice('codeStatus', 'Documented code status', ['Full code', 'DNR', 'DNI', 'DNR / DNI', 'Comfort-focused care', 'Other / needs clarification']),
    text('goalsOfCare', 'Goals / code status source / agreed plan', { when: state => entered('goalsDiscussion')(state) || entered('codeStatus')(state) }),
    status('palliativeReview', 'Palliative care review')
  ] },
  { id: 'special-context', section: 'safety', title: 'Special context & coordinated care', fields: [
    choice('specialContext', 'Additional care context', ['Pediatric', 'Pregnancy / postpartum', 'Active cancer', 'Sickle cell disease', 'Infective endocarditis', 'Multiple contexts', 'Other']),
    text('specialContextDetails', 'Relevant context / documented concerns', { when: entered('specialContext') }),
    status('pediatricNeurology', 'Pediatric neurology / center coordination', { when: is('specialContext', 'Pediatric', 'Multiple contexts') }),
    number('postpartumDays', 'Days postpartum, if applicable', 0, undefined, { when: is('specialContext', 'Pregnancy / postpartum', 'Multiple contexts') }),
    status('obstetricCoordination', 'Obstetric / maternal-fetal coordination', { when: is('specialContext', 'Pregnancy / postpartum', 'Multiple contexts') }),
    status('oncologyCoordination', 'Oncology / hematology coordination', { when: is('specialContext', 'Active cancer', 'Multiple contexts') }),
    status('sickleCellCoordination', 'Hematology / transfusion-service coordination', { when: is('specialContext', 'Sickle cell disease', 'Multiple contexts') }),
    status('endocarditisCoordination', 'Infectious disease / cardiology coordination', { when: is('specialContext', 'Infective endocarditis', 'Multiple contexts') }),
    text('specialContextPlan', 'Specialty findings / agreed plan', { when: entered('specialContext') })
  ] },
  { id: 'follow-up-review', section: 'safety', title: 'Follow-up: events, function & screening', when: followUp, fields: [
    yesNo('recurrentEvents', 'Recurrent neurologic events since discharge'),
    text('recurrentEventDetails', 'Recurrent events / evaluation', { when: yes('recurrentEvents') }),
    choice('followupMrs', 'Current follow-up mRS', mrsOptions),
    choice('followupInterval', 'Follow-up assessment interval', ['30 days', '90 days', '6 months', '12 months', 'Other']),
    number('reviewedMoca', 'Reviewed MoCA score', 0, 30),
    worksheet('phq2', 'PHQ-2'),
    worksheet('stop-bang', 'STOP-BANG'),
    text('screeningContext', 'Screening source / limitations / follow-up plan', { when: state => entered('reviewedMoca')(state) || ['phq2', 'stop-bang'].some(id => worksheetResult(state, id) !== null) }),
    yesNo('followupSeizures', 'Interval seizures'),
    text('followupSeizurePlan', 'Seizure events / management plan', { when: yes('followupSeizures') }),
    yesNo('followupFatigue', 'Fatigue reported'),
    yesNo('followupPain', 'Post-stroke pain reported'),
    yesNo('followupSpasticity', 'Spasticity reported'),
    yesNo('followupFalls', 'Falls / balance concern'),
    text('recoverySymptomsPlan', 'Recovery symptoms / assessment / management', { when: state => ['followupFatigue', 'followupPain', 'followupSpasticity', 'followupFalls'].some(key => yes(key)(state)) })
  ] },
  { id: 'participation', section: 'safety', title: 'Recovery, rehabilitation & participation', when: followUp, fields: [
    status('ptReferral', 'Physical therapy'),
    status('otReferral', 'Occupational therapy'),
    status('slpReferral', 'Speech / language therapy'),
    text('rehabGoals', 'Rehabilitation goals / equipment / access barriers'),
    yesNo('drivingConcern', 'Driving assessment / counseling needed'),
    text('drivingPlan', 'Documented driving discussion / assessment plan', { when: yes('drivingConcern') }),
    yesNo('workConcern', 'Return-to-work concern'),
    text('returnToWorkPlan', 'Work barriers / vocational rehabilitation / agreed plan', { when: yes('workConcern') }),
    yesNo('caregiverConcern', 'Caregiver support needs'),
    text('caregiverPlan', 'Caregiver needs / support plan', { when: yes('caregiverConcern') }),
    text('participationConcerns', 'Travel / sexual health / other participation concerns'),
    text('followupAppointments', 'Appointments / follow-up access / responsible services')
  ] },
  { id: 'transfer', section: 'handoff', title: 'Transfer & communication', when: acute, fields: [
    choice('transferStatus', 'Transfer coordination status', ['Not needed', 'Under discussion', 'Requested', 'Accepted', 'Awaiting transport', 'Departed', 'Arrived', 'Canceled']),
    text('transferDestination', 'Receiving facility / service', { when: transferPlanned }),
    yesNo('transferAcceptance', 'Receiving service acceptance documented', { when: transferPlanned }),
    choice('transportMode', 'Transport mode', ['Ground', 'Air', 'Other'], { when: transferPlanned }),
    text('transportEta', 'Transport ETA / outstanding barriers', { when: transferPlanned }),
    yesNo('imagingShared', 'Imaging shared with receiving service', { when: transferPlanned }),
    yesNo('recordsShared', 'Clinical records shared with receiving service', { when: transferPlanned }),
    choice('familyCommunication', 'Family / support-person communication', ['Not yet completed', 'Completed', 'Unable to reach', 'Declined']),
    text('familyDiscussionTopics', 'Topics discussed / questions / next contact plan', { when: entered('familyCommunication') })
  ] },
  { id: 'post-reperfusion', section: 'handoff', title: 'Post-reperfusion observations & procedure', when: treatment, fields: [
    choice('reperfusionReview', 'Post-treatment review', ['After IV thrombolysis', 'After EVT', 'After IV thrombolysis and EVT'], { flag: state => treatmentGaps(state).review && ` [no ${treatmentGaps(state).review} recorded; reconcile]` }),
    text('postReperfusionExam', 'Post-treatment examination / observations', { when: reperfusionEntered }),
    text('postReperfusionBp', 'Documented post-treatment BP plan', { when: reperfusionEntered }),
    status('postReperfusionImaging', 'Post-treatment imaging', { when: reperfusionEntered }),
    choice('evtAccess', 'EVT access site', ['Right femoral', 'Left femoral', 'Right radial', 'Left radial', 'Other'], { when: afterEvt }),
    text('evtDevice', 'Recorded EVT device', { when: afterEvt }),
    choice('evtTechnique', 'Recorded EVT technique', ['Aspiration', 'Stent retriever', 'Combined', 'Angioplasty / stenting', 'Other'], { when: afterEvt }),
    text('procedureTeamRoles', 'Documented procedure team roles', { when: afterEvt }),
    number('evtPasses', 'Recorded EVT passes', 0, undefined, { when: afterEvt }),
    text('evtAccessObservations', 'Access-site / distal pulse observations', { when: afterEvt }),
    choice('hemorrhagicTransformation', 'Post-treatment hemorrhagic transformation review', ['Not identified', 'Under evaluation', 'HI1', 'HI2', 'PH1', 'PH2', 'Other hemorrhage'], { when: reperfusionEntered }),
    yesNo('postTreatmentAngioedema', 'Post-treatment angioedema observed', { when: is('reperfusionReview', 'After IV thrombolysis', 'After IV thrombolysis and EVT') }),
    text('complicationObservations', 'Complications / documented actions / response', { when: reperfusionEntered })
  ] },
  { id: 'discharge-continuity', section: 'handoff', title: 'Discharge & continuity of care', fields: [
    choice('dischargeReview', 'Discharge / transition review', ['Planning', 'Completed', 'Follow-up reconciliation']),
    number('dischargeNihss', 'Recorded discharge NIHSS', 0, 42),
    choice('dischargeMrs', 'Recorded discharge mRS', mrsOptions),
    text('dischargeScoreSource', 'Discharge score source / timing (e.g., hospital day) / limitations', { when: state => entered('dischargeNihss')(state) || entered('dischargeMrs')(state) }),
    date('admissionDate', 'Actual admission date', { actual: true, when: dischargeEntered }),
    date('dischargeDate', 'Actual discharge date', { actual: true, after: 'admissionDate', afterLabel: 'admission', when: dischargeEntered }),
    text('hospitalCourse', 'Hospital course / interval care summary', { when: dischargeEntered }),
    choice('medicationReconciliation', 'Medication reconciliation', ['Pending', 'Completed', 'Discrepancies require review'], { when: dischargeEntered }),
    text('dischargeMedicationChanges', 'Medication changes / unresolved discrepancies', { when: dischargeEntered }),
    text('dischargePendingTests', 'Pending results / owner / review plan', { when: dischargeEntered }),
    text('dischargeFollowup', 'Follow-up services / timing / appointment status', { when: dischargeEntered }),
    choice('educationStatus', 'Patient / caregiver education', ['Pending', 'Completed', 'Declined', 'Unable to complete'], { when: dischargeEntered }),
    text('educationTopics', 'Education topics / understanding / return precautions discussed', { when: and(dischargeEntered, entered('educationStatus')) }),
    // Joint Commission stroke (STK) measure names (jointcommission.org stroke measure list). A documentation checklist, not abstraction.
    ...[['stkVte', 'STK-1 Venous thromboembolism (VTE) prophylaxis', ['ischemic', 'ich']], ['stkAntithromboticDischarge', 'STK-2 Discharged on antithrombotic therapy', ['ischemic']],
      ['stkAfAnticoagulation', 'STK-3 Anticoagulation therapy for atrial fibrillation/flutter', ['ischemic']], ['stkAntithromboticDay2', 'STK-5 Antithrombotic therapy by end of hospital day two', ['ischemic']],
      ['stkStatin', 'STK-6 Discharged on statin medication', ['ischemic']], ['stkEducation', 'STK-8 Stroke education', ['ischemic', 'ich']], ['stkRehab', 'STK-10 Assessed for rehabilitation', ['ischemic', 'ich']]]
      .map(([key, label, types]) => choice(key, `Quality measure: ${label}`, [['Met', 'Met'], ['Not applicable', 'Not applicable / exclusion (reason documented)'], ['Open', 'Open — not yet met or documented']], { when: and(dischargeEntered, diagnosis(...types)), flag: state => state.details?.[key] === 'Open' ? ' [open quality-measure item]' : '' }))
  ] }
];

function hasValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}
// Proposed vs done: a post-treatment review that names IVT or EVT, or an EVT result, without the matching recorded
// administration or puncture (review: what is missing; evt: what was recorded). Flagged, never inferred.
export function treatmentGaps(state) {
  const a = state.actions || {}, review = state.details?.reperfusionReview || '';
  return { review: [/thrombolysis/.test(review) && !(a.administered && state.drug && a.administrationTime) && 'IVT administration', /EVT/.test(review) && !a.punctureTime && 'EVT puncture'].filter(Boolean).join(' or '),
    evt: a.punctureTime ? '' : [a.reperfusionTime && 'reperfusion time', state.note?.ticiScore && `mTICI ${state.note.ticiScore}`].filter(Boolean).join(' and ') };
}

export function getEncounterDetailGroups(state, section) {
  return ENCOUNTER_DETAIL_GROUPS.filter(group => (!section || group.section === section) && (!group.when || group.when(state)))
    .map(group => ({ ...group, fields: group.fields.filter(field => !field.when || field.when(state))
      .map(field => field.type === 'worksheet' ? { ...field, result: worksheetResult(state, field.calculator) } : field) }));
}

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 1000) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

function formatField(field, value, values, now) {
  const source = String(value).trim();
  if (field.type === 'select') {
    const option = field.options.find(([key]) => String(key) === source);
    return option ? option[1] : `${source} (unrecognized selection; review)`;
  }
  if (field.type === 'number') {
    const numeric = numericInput(source, { min: field.min, max: field.max, integer: field.step !== 'any' });
    return numeric !== null ? source : `${source} (invalid value; review)`;
  }
  if (field.type === 'date') {
    if (!validDate(source)) return `${source} (invalid date; review)`;
    const todayDate = new Date(now), pad = v => String(v).padStart(2, '0');
    const today = `${todayDate.getFullYear()}-${pad(todayDate.getMonth() + 1)}-${pad(todayDate.getDate())}`;
    if (field.actual && source > today) return `${source} (future actual-event date; review)`;
    if (field.after && validDate(values[field.after]) && source < values[field.after]) return `${source} (precedes ${field.afterLabel}; review)`;
  }
  return source;
}

// Entries the app keeps acting on after the field that shows them has gone. Clearing or switching the select that
// governs them left the note silent about something the screen or the clinician was still acting on, so a retained
// entry travels with the note, marked as retained, rather than disappearing from it:
//  - a post-lytic hemorrhage grade or angioedema, which the Encounter alerts on unconditionally once an administration
//    is recorded (Encounter.jsx postLyticComplication) although both fields are shown only for an IV-thrombolysis review;
//  - a recorded anticoagulant reversal, which is a drug given: it survives a change of working diagnosis the way a
//    recorded reperfusion treatment does (encounter-timeline.js reversalRecorded).
const RETAINED_ENTRY_SETS = [
  { keys: ['hemorrhagicTransformation', 'postTreatmentAngioedema'], when: state => administrationRecorded(state),
    note: 'retained from an earlier post-treatment review; the Encounter still acts on it' },
  { keys: ['ichReversalStatus', 'ichReversalDetails'], when: reversalRecorded, note: RETAINED_REVERSAL_NOTE }
];
// Field definitions by key, built once: the group listing filters them per state, and a retained entry is one the
// filtered listing dropped, so it has to come from the unfiltered definitions.
const DETAIL_FIELDS_BY_KEY = new Map(ENCOUNTER_DETAIL_GROUPS.flatMap(group => group.fields.map(field => [field.key, { group: group.id, field }])));
const administrationRecorded = state => Boolean(state.actions?.administered && state.drug && state.actions?.administrationTime);
export function formatEncounterDetails(state, now = Date.now(), { omit = [] } = {}) {
  const values = state.details || {};
  const visible = new Map(getEncounterDetailGroups(state).map(group => [group.id, group]));
  // With none of these entries recorded — the ordinary case — the retained-entry lookup is skipped entirely.
  const candidates = RETAINED_ENTRY_SETS.filter(set => set.when(state))
    .flatMap(set => set.keys.filter(key => !omit.includes(key) && hasValue(values[key])).map(key => ({ key, note: set.note })));
  const shown = candidates.length ? new Set([...visible.values()].flatMap(group => group.fields.map(field => field.key))) : null;
  const retained = shown ? candidates.filter(({ key }) => !shown.has(key)).map(entry => ({ ...entry, ...DETAIL_FIELDS_BY_KEY.get(entry.key) })) : [];
  const retainedLine = ({ field, note }) => `${field.label}: ${formatField(field, values[field.key], values, now)} [${note}]`;
  // Walked in canonical order, not in the order of the visible groups, so a retained entry whose own group is hidden
  // for the current diagnosis (an ICH reversal in an ischemic encounter) still reaches the note, in its usual place.
  return ENCOUNTER_DETAIL_GROUPS.map(({ id, title }) => {
    const group = visible.get(id);
    return { id, title, lines: [
      ...(group ? group.fields.filter(field => !omit.includes(field.key)).flatMap(field => {
        if (field.type === 'worksheet') return field.result ? [`${field.label}: ${field.result.score}/${field.result.max}${worksheetCautions(field.result).map(text => ` [${text}]`).join('')}`] : [];
        return hasValue(values[field.key]) ? [`${field.label}: ${formatField(field, values[field.key], values, now)}${field.flag?.(state) || ''}`] : [];
      }) : []),
      ...retained.filter(entry => entry.group === id).map(retainedLine)
    ] };
  }).filter(group => group.lines.length);
}

// Scan retained hidden entries too, including fields not recognized by the UI.
// Only genuine calendar dates in known date fields bypass the text scan.
export const encounterDetailWarnings = (state, scanFn) => [...new Set(encounterDetailWarningSources(state, scanFn).map(source => source.label))];
// The detail field behind each flag, and whether it is hidden (retained from an earlier diagnosis,
// context or plan, so the user cannot see it). Same scan scope as encounterDetailWarnings.
export function encounterDetailWarningSources(state, scanFn) {
  const fields = new Map(ENCOUNTER_DETAIL_GROUPS.flatMap(group => group.fields.map(field => [field.key, field])));
  const visible = new Set(getEncounterDetailGroups(state).flatMap(group => group.fields.map(field => field.key)));
  const texts = value => Array.isArray(value) ? value.flatMap(texts) : value && typeof value === 'object' ? Object.values(value).flatMap(texts) : hasValue(value) ? [String(value)] : [];
  return Object.entries(state.details || {}).flatMap(([key, value]) => {
    if (fields.get(key)?.type === 'date' && validDate(value)) return [];
    const labels = [...new Set(texts(value).flatMap(scanFn))];
    return labels.map(label => ({ label, key, field: fields.get(key)?.label || key, hidden: !visible.has(key) }));
  });
}
