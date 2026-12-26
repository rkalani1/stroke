# Evidence ledger: release 7.16.0 (2026-12-25)

This ledger lists the changes to evidence, trial, calculator and Encounter statements that followed the audit of 7.15.3 (`7ba8552`) on December 25, 2026. Each row gives what the site said, what it says now, the source, what was read of it, and the verdict of a second check.

- **Look up a card:** search for its id (for example `af-prevention`) in the Record column.
- **Look up a finding:** search for its id (for example `topics-acute-03`). Ids come from the audit files of this release, which are not in the repository.
- **Not changed, and why:** section 3. **For the owner:** section 4.
- **Protocols:** no Protocols file was changed. Points for its owner are in [protocols-review-notes-2026-12.md](protocols-review-notes-2026-12.md).
- Interface, accessibility and engineering changes are in the [changelog](../CHANGELOG.md), not here.

Tables: [2.1 Acute](#21-acute) · [2.2 Hemorrhage and the ICH guideline](#22-hemorrhage-and-the-ahaasa-ich-guideline-of-december-17-2026) · [2.3 Vascular and prevention](#23-vascular-and-prevention) · [2.4 Clinic, hospital and recovery](#24-clinic-hospital-and-recovery) · [2.5 Study cards](#25-study-cards) · [2.6 Recommendations and superseded guidelines](#26-recommendations-and-superseded-guidelines) · [2.7 Trials](#27-trials) · [2.8 Calculators and Encounter](#28-calculators-and-encounter-statements) · [2.9 Changes without a finding id](#29-changes-without-a-finding-id) · [2.10 Corrections from the second review of the Encounter](#210-corrections-from-the-second-review-of-the-encounter)

## 1. Scope, method and access

### What was audited

| Area | Checked | Findings | Confirmed | Confirmed, reworded | Rejected | Not verifiable | Added by verifier |
|---|---|---|---|---|---|---|---|
| Study cards 1–56 | 56 cards | 19 | 9 | 8 | 0 | 2 | 7 |
| Study cards 57–111 | 55 cards | 39 | 29 | 8 | 2 | 0 | 3 |
| New literature | about 1,075 PubMed titles screened; 48 papers or groups of papers assessed | 10 | 2 | 7 | 0 | 1 | 8 |
| Guideline currency | 157 documents | 35 | 14 | 21 | 0 | 0 | 3 |
| Recommendations, grades and tables | 375 entries | 42 | 17 | 21 | 4 | 0 | 3 |
| Acute topics | 27 cards | 31 | 7 | 23 | 1 | 0 | 2 |
| Vascular and specialty topics | 31 cards | 77 | 28 | 46 | 3 | 0 | 6 |
| Clinic, hospital and recovery topics | 38 cards | 39 | 27 | 11 | 0 | 1 | 8 |
| Trials | 24 registry records | 26 | 20 | 5 | 1 | 0 | 2 |
| Calculators and scales | 33 tools | 17 | 7 | 7 | 1 | 2 | 2 |
| Encounter | 68 synthetic cases | 53 | 28 | 23 | 2 | 0 | 7 |
| **Total** | | **388** | **188** | **180** | **14** | **6** | **51** |

No finding was rated critical; 12 were rated high, 151 medium and 276 low. Ten of the 12 high findings concern the change of ICH guideline (table 2.2; the interim warning is in section 3.1). The other two: the Encounter’s DOAC note cited the replaced 2019 guideline (superseded-guidelines-19), and the case bar showed a ±10 kg dose range instead of the dose that had been given (encounter-01).

### How it was checked

- One audit per area compared the text of 7.15.3 with its sources. A separate verification then opened the sources again, where that was possible, and gave each finding a verdict. It also rechecked a sample of the items that the audit had passed.
- **Confirmed:** right as proposed. **Confirmed, reworded:** right, with the text corrected. **Added by verifier:** missed by the audit. **Not verified in audit:** the source could not be opened at that time.
- After the changes, a second review compared the changed study cards, topic cards, ICH content and trial profiles with their sources again, except where a source could not be opened.
- The changed Encounter logic had its own second review: 825 synthetic case states were replayed against 7.15.3 on the case bar, both Encounter views, the study prompt and seven note formats, and random case states were searched for a dose or a met screen that 7.15.3 had held. None was found. The review led to the 12 corrections in table 2.10.
- The tables have 348 rows. Findings with the same change share a row. A script compared 473 phrases from the “Now says” column with the working tree on December 25, 2026 at 11:17 UTC.
- The longest cards were shortened in the same release. A fact may therefore stand in the table, a bullet or a linked study card.

### What was read

| Source | Form |
|---|---|
| Trials, reviews, society papers | PubMed abstract, unless the row says full text (PubMed Central) |
| 2026 AHA/ASA ICH guideline ([PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/)) | PubMed abstract and the two AHA slide sets, with Figures 2 and 3. The clinical set gives classes; the nursing set gives classes and levels. Recommendations are paraphrased. A level appears only where a slide shows one. |
| Other AHA, ACC, ESC, ESO, AAN, NCS and ICAA/WSO guidelines | The repository’s archived transcriptions (`archive/pre-encounter-first-20261001-4f8e99d`). They are close renderings, not the journal text. |
| Trial registry | ClinicalTrials.gov records, read 2026-12-25: all 24 profiles of the Trials tab and the trial records named in the rows |
| FDA | Andexanet safety page and GLP-1 safety communication, read in full; list of 2026 approvals |
| Federal Register, 91 FR 79711 | Title, abstract and dates |
| LIBREXIA-STROKE | Registry record; sponsor announcement only as search extracts |

### What could not be opened

- The full text of the 2026 ICH guideline.
- Table 8 (thrombolysis contraindications) of the 2026 ischemic stroke guideline and part of its July 2026 correction (PMID 42507797).
- The 2026 rehabilitation guideline (PMID 42657476), the 2026 ACC/AHA primary-prevention recommendations (PMID 43165698), the September 2026 AHA endocarditis statement (PMID 42708190) and the 2024 and 2026 perioperative guidelines.
- US drug labels, ELAN’s own infarct-size table, and the text of most correction notices.
- ANGEL-TNK 1-year, BASIS 3-year and REDUCE 5-year results.

Section 4 says what depends on each of them.

## 2. Applied changes

CIs are 95% unless a row says otherwise. COR and LOE are the guideline’s class and level.

### 2.1 Acute

#### Medium findings

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-acute-06, recommendations-30 | `inpatient-care` | No card stated early aspirin | Aspirin within 48 h of onset for ischemic stroke (COR 1); not instead of IVT or EVT (COR 3: Harm); usually not in the first 24 h after IVT | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| topics-acute-03 | `large-core-evt` | Symptomatic ICH from one trial only (6.1 vs 2.7%) | Any ICH 49.1 vs 17.3%; sICH in six RCTs 5.5 vs 3.2% (RR 1.73; 1.01–2.95), but 1.1 vs 1.0% within 36 h in ATLAS | [PMID 36762852](https://pubmed.ncbi.nlm.nih.gov/36762852/) and [PMID 42107392](https://pubmed.ncbi.nlm.nih.gov/42107392/), abstracts; [PMID 41585380](https://pubmed.ncbi.nlm.nih.gov/41585380/), full text (PMC12778521) | Confirmed, reworded |
| topics-acute-05 | `basilar-occlusion` | No bleeding or mortality figures | VERITAS: sICH 5 vs <1% but 90-day mortality 36 vs 45%; BASICS alone neutral (RR 1.18; 0.92–1.50) | [PMID 39674187](https://pubmed.ncbi.nlm.nih.gov/39674187/) and [PMID 34010530](https://pubmed.ncbi.nlm.nih.gov/34010530/), abstracts | Confirmed, reworded |

#### Low findings

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-acute-09, recommendations-13 | `acute-bp` | At ≥220/120, lowering “still generally done, starting with about a 15% reduction” (no source found) | “A 15% reduction in the first 24 h may be reasonable” (AHA/ACC 2025, 2b) | [PMID 40811516](https://pubmed.ncbi.nlm.nih.gov/40811516/), archived transcription | Confirmed, reworded |
| topics-acute-10 | `retinal-ischemia`, `study-source-crao-ivt-ipd-meta-2025` | Meta-analysis “of nonrandomized studies” | 35 studies, 783 patients, searched to June 2023; the abstract does not state the designs | [PMID 40832714](https://pubmed.ncbi.nlm.nih.gov/40832714/), abstract | Confirmed, reworded |
| topics-acute-11 | `retinal-ischemia` | No carotid imaging or warning on eye maneuvers | Urgent carotid imaging; ocular massage, paracentesis and hemodilution have no proven benefit and may be harmful (AHA 2021 statement) | [PMID 33677974](https://pubmed.ncbi.nlm.nih.gov/33677974/), archived transcription | Confirmed, reworded |
| topics-acute-12 | `neurointerventional-care` | Anesthesia choice without outcome data | General anesthesia: more reperfusion (OR 1.73) and hypotension (OR 4.28), mRS 0–2 OR 1.24 (0.94–1.66); PROTECT-MT: worse mRS with a balloon guide (acOR 0.66) | [PMID 42462185](https://pubmed.ncbi.nlm.nih.gov/42462185/) and [PMID 39579782](https://pubmed.ncbi.nlm.nih.gov/39579782/), abstracts | Confirmed, reworded |
| topics-acute-13 | `neurointerventional-care` | Avoiding SBP drops was “prior ESO advice” | ESO 2025: strong recommendation, very low certainty | [PMID 42095756](https://pubmed.ncbi.nlm.nih.gov/42095756/), archived transcription | Confirmed |
| topics-acute-15 | `malignant-edema` | Late surgery not covered | After 48 h the benefit is unproven (HAMLET), but ESO consensus would still consider it when death from herniation appears likely | [PMID 19269254](https://pubmed.ncbi.nlm.nih.gov/19269254/), abstract; [PMID 34414308](https://pubmed.ncbi.nlm.nih.gov/34414308/), abstract and archived transcription | Confirmed, reworded |
| topics-acute-16 | `medium-distal-evt` | No pooled estimate | December 2026 meta-analysis: no significant gain in mRS 0–2 (RR 1.05; 0.92–1.20), more sICH (RR 1.98; 1.25–3.13) | [PMID 42946475](https://pubmed.ncbi.nlm.nih.gov/42946475/), abstract | Confirmed, reworded |
| topics-acute-17 | `extended-window-ivt` | TRACE-5 listed as a source, result missing | Basilar occlusion within 24 h: 38 vs 29%, sICH 2 vs 3%; 49% also had EVT, and 35% of controls had alteplase | [PMID 41655588](https://pubmed.ncbi.nlm.nih.gov/41655588/), abstract | Confirmed, reworded |
| topics-acute-18 | `minor-stroke-antiplatelets` | “A loading dose”, no amount | Clopidogrel 300 mg (CHANCE) or 600 mg (POINT); ticagrelor 180 mg | [PMID 23803136](https://pubmed.ncbi.nlm.nih.gov/23803136/), [PMID 29766750](https://pubmed.ncbi.nlm.nih.gov/29766750/) and [PMID 32668111](https://pubmed.ncbi.nlm.nih.gov/32668111/); abstracts | Confirmed, reworded |
| topics-acute-19 | `dizziness` | “Any vertical misalignment is central” | Counts as a central sign, though seen in 4% of peripheral lesions in the 2009 cohort | [PMID 19762709](https://pubmed.ncbi.nlm.nih.gov/19762709/), abstract | Confirmed, reworded |
| topics-acute-20 | `dizziness` | No advice when HINTS does not apply | GRACE-3: without nystagmus, grade gait unsteadiness; for spontaneous episodes, CTA or MRA if TIA is a concern | [PMID 37166022](https://pubmed.ncbi.nlm.nih.gov/37166022/), abstract | Confirmed, reworded |
| topics-acute-25 | `code-stroke-activation` | No link to the field scales | Links to RACE, LAMS and FAST-ED | Site tools | Confirmed, reworded |
| topics-acute-27 | `large-core-evt` | Note: the 6–24 h table did not render | Note: table read on 2026-12-25 (ASPECTS 0–2: uncertain, 2b, B-R) | [PMID 41573174](https://pubmed.ncbi.nlm.nih.gov/41573174/), full text | Confirmed |
| topics-acute-28 | `study-source-dawn`, `study-source-select2`, `study-source-trace-iii` | Trials named on the CT perfusion card, missing from its sources | Added to that card’s source list | [PMID 29129157](https://pubmed.ncbi.nlm.nih.gov/29129157/), abstract | Confirmed |
| topics-acute-29 | `study-source-act`, `study-source-attest-2`, `study-source-trace-2`, `study-source-original` | Trials named on the reperfusion card, missing from its sources | Added to that card’s source list | Site text | Confirmed |
| topics-acute-31 | `study-source-sahara`, `study-source-angel-reboot` | Trials named on the SAH and basilar cards, missing from their sources | Added to those source lists | [PMID 39655786](https://pubmed.ncbi.nlm.nih.gov/39655786/), abstract | Confirmed |
| topics-acute-v01 | `study-source-action-cvt`, `study-source-hamlet`, `study-source-identify-post-evt-bp` | Wrong study type or “outcomes not reviewed” | Types and notes corrected; 17 other study records were relabeled by design | [PMID 35143325](https://pubmed.ncbi.nlm.nih.gov/35143325/), abstract | Added by verifier |
| topics-acute-v02 | `tia-evaluation` | 48 h clinic target without a source | AHA 2023 named; ESO 2021 specialist review within 24 h of onset added | [PMID 36655570](https://pubmed.ncbi.nlm.nih.gov/36655570/), archived transcription; [PMID 34414299](https://pubmed.ncbi.nlm.nih.gov/34414299/), abstract | Added by verifier |
| cards-a-x7 | `medium-distal-evt` | ORIENTAL-MeVO “the only positive trial” | “The only trial positive on a functional primary outcome” | [PMID 42758257](https://pubmed.ncbi.nlm.nih.gov/42758257/), full text (PMC13588861) | Added by verifier |
| new-literature-04 | `cvt` | Limits of D-dimer and plain CT not stated | A negative D-dimer or plain CT does not exclude CVT; get venography at intermediate or high suspicion (D-dimer sensitivity 91.1%; 85.9–94.6) | [PMID 43217901](https://pubmed.ncbi.nlm.nih.gov/43217901/), abstract | Confirmed, reworded |
| new-literature-v03 | `acute-reperfusion` | 2025 meta-analysis only | 2026 network meta-analysis added (IVT vs DAPT: mRS 0–1 OR 0.89; 0.75–1.04; death OR 1.74; 1.08–2.68) | [PMID 43111812](https://pubmed.ncbi.nlm.nih.gov/43111812/), abstract | Added by verifier |

### 2.2 Hemorrhage and the AHA/ASA ICH guideline of December 17, 2026

The 2026 guideline replaced the 2022 edition. “AHA slide sets” means the clinical and nursing sets that the AHA published with it, read 2026-12-25 with Figures 2 and 3.

#### The 2026 AHA/ASA ICH guideline (PMID 43202381)

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| superseded-guidelines-01 | `ich-2026`, `ich-2022` | Only the 2022 edition had a record | New record for the 2026 edition; the 2022 record says it was replaced on December 17, 2026 (PMID 43202381) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-04, recommendations-01, topics-acute-02 | `ich-management` | SBP 150–220: target 140, keep 130–150 (AHA 2022, 2b) | SBP 140–220: 130–140 within 30–60 min of starting treatment (COR 1, A); stop lowering at 130 | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-02, recommendations-37, encounter-02, encounter-31 | `src/components/CaseBar.jsx` | “SBP 150–220 → target 140 (keep 130–150)”; 220 called outside the range | SBP 140–220 → 130–140 within 30–60 min (COR 1), or more than 1 h when a reason to go slower is recorded; the 2022 range of the example protocol is named | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-x3, encounter-32 | `src/components/CaseBar.jsx` | SBP ≥220: local 20% rule only | SBP >220: titrate to 130–140 or keep the first drop <30% (2a), over more than 1 h; the draft that joined the two options as steps was corrected | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Added by verifier; Confirmed |
| superseded-guidelines-03 | `src/Encounter.jsx` | 2022 classes; lobar line without a class | Cerebellar ICH of ≥15 mL, or with deterioration, brainstem compression or hydrocephalus: urgent evacuation ± EVD (COR 1); selected lobar ICH of 30–80 mL: minimally invasive within 24–48 h or stereotactically guided craniotomy within 24 h (COR 1) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-05, topics-acute-22 | `ich-surgery` | Supratentorial >20–30 mL, GCS 5–12: evacuation can lower mortality (2a) | Lobar 30–80 mL, moderate to severe deficit, GCS 5–14, age <80, mRS 0–1: evacuation COR 1; deep >20–30 mL: benefit of minimally invasive evacuation for function uncertain (2b) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-06 | `antithrombotic-reversal` | 2022 classes and doses | Stop and reverse at once (COR 1), start within 60 min of arrival (2a); INR ≥2.0: 4F-PCC 25–50 IU/kg (1); INR 1.3–1.9: 10–20 IU/kg (2b); factor Xa inhibitor: 4F-PCC or aPCC (2b) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-07 | `vte-prevention` | AHA 2022 classes | Same classes, 2026 edition: IPC from the day of diagnosis (COR 1); UFH or LMWH to lower PE risk (2a), start at 24–48 h (2b); stockings alone, no benefit | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-08 | `caa-ich-recurrence` | 2022 classes; three newer studies “ungraded” | Valve or LVAD: restart at 6–14 days (2a); AF: DOAC 2b; appendage closure 2b; antiplatelet 2b; statin 2b; long-term NSAIDs COR 3: Harm | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-09 | `poststroke-seizures` | 2022 edition cited for every ICH statement | Treat seizures (COR 1); no prophylaxis without seizures or a high-risk EEG (COR 3: No Benefit); may be considered at higher risk (2b) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-10 | `neuroprognostication`, `goals-of-care` | No new DNAR order “until at least the second full hospital day” | No new DNAR order or withdrawal for at least 48 h without earlier documented limits (2a); a DNAR order should not limit other care (COR 3: Harm) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-11, recommendations-03 | `bp-prevention`, `lipid-management` | <130/80 after ICH (AHA 2022, 2a); TRIDENT ungraded | Control BP intensively (COR 1); <130/80 (2a); SBP 130–160: low-dose triple pill (COR 1); statin after ICH uncertain (2b) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-12, topics-vascular-30 | `ich-expansion-ivh` | EVD and thrombolytic grades from 2022; no first step against growth | Opens with BP and reversal; EVD for large IVH (COR 1), function not established (2b); EVD thrombolytic within 72 h (2a), within 48 h for function (2b) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-13, new-literature-v02, recommendations-41, topics-acute-30 | `imaging-follow-up`, `anticoagulant-labels`, `post-ivt-complications` | All ICH imaging and reversal points cited 2022 | Repeat CT, ARIA MRI and “do not delay reversal” cite 2026; CTA, DSA and MRI criteria stay, marked 2022 with a caution | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded; Added by verifier |
| superseded-guidelines-14 | `src/clinical/claims.json` | Score limits cited the 2022 guideline | Cites 2026: look beyond baseline severity (2a); no score as the sole basis; states that the full text was not read | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-16 | `aha-ich-performance-measures-2024`, `aha-mis-ich-evacuation-2026` | Notes silent on the replacement | Notes say that both documents predate the 2026 guideline | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-17 | `docs/source-limits.md` | Tests and notes pinned 2022 text | Limits note added; the test files that pinned 2022 text were updated | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| superseded-guidelines-18 | `ich-management`, `bp-prevention`, `caa-ich-recurrence` | 2025 BP and 2023 AF guidelines not used | BP floor from AHA/ACC 2025; ACC/AHA 2023 restart window of 4–8 weeks (2b) | [PMID 40811516](https://pubmed.ncbi.nlm.nih.gov/40811516/) and [PMID 38033089](https://pubmed.ncbi.nlm.nih.gov/38033089/), archived transcriptions | Confirmed, reworded |
| superseded-guidelines-x1 | `poststroke-seizures` | High SeLECT or CAVE score “not an indication for prophylaxis” | Preventing later epilepsy is unproven even at high risk; this no longer conflicts with the 2026 2b option | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Added by verifier |
| recommendations-02 | `ich-management` | “AHA 2022 grades unchanged” | Removed; the slides give no separate target by hematoma location | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| recommendations-04, topics-acute-04 | `ich-management` | INR <1.5 under an ESO/EANS grade | INR <1.5 within 1 h (AHA/ASA 2026); ESO/EANS <1.3 named beside it | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets; [PMID 40401775](https://pubmed.ncbi.nlm.nih.gov/40401775/), archived transcription | Confirmed, reworded |
| recommendations-38 | `src/clinical/workspace-sources.json`, `src/evidence/guidelines.js` | ICH score source and guideline record: 2022 | Source is the 2026 guideline; the 2022 record says that it was replaced. The locked evidence files were not changed (section 4) | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| recommendations-x1 | `ich-management` | DNAR advice without its condition | “Unless limits were already documented” | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Added by verifier |
| encounter-20 | `src/workspace-state.js` | Notes silent when reversal was not recorded | ICH on an anticoagulant: the note says that the reversal status is not documented | [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), abstract; AHA slide sets | Confirmed, reworded |
| encounter-23 | `src/Encounter.jsx` | Cerebellar evacuation line shown for a brainstem ICH | Shown for cerebellar ICH, or as “if cerebellar” while the site is open | [PMID 35579034](https://pubmed.ncbi.nlm.nih.gov/35579034/), archived transcription; [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), AHA slide sets | Confirmed, reworded |

#### Reversal, imaging and sources

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| cards-a-06, recommendations-19 | `annexa-i`, `antithrombotic-reversal` | Andexanet “withdrawn from the US market effective December 22, 2025” | Not available in the US: sales ended by December 22, 2025; the FDA revoked the license for reasons of safety, purity or potency | [FDA safety page](https://www.fda.gov/vaccines-blood-biologics/safety-availability-biologics/update-safety-andexxa), read in full; [91 FR 79711](https://www.federalregister.gov/documents/2026/12/04/2026-24603/astrazeneca-ab-determination-that-the-license-for-andexxa-coagulation-factor-xa-recombinant), title, abstract and dates only | Not verified in the audit; confirmed later from these pages |
| topics-acute-01 | `antithrombotic-reversal` | “No recommendation” on desmopressin or small ICH, society not named | NCS/SCCM 2026 named; the AHA/ASA recommendation to reverse has no size limit | [PMID 42786382](https://pubmed.ncbi.nlm.nih.gov/42786382/), full text; [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), AHA slide sets | Confirmed, reworded |
| topics-acute-08 | `ich-surgery` | Cochrane 2025: 24 RCTs credited to the minimally invasive comparison | Function 10 RCTs, mortality 14 RCTs; at low risk of bias both effects are compatible with no effect | [PMID 40673401](https://pubmed.ncbi.nlm.nih.gov/40673401/), full text | Confirmed, reworded |
| topics-acute-21, recommendations-05 | `antithrombotic-reversal` | Grades “not re-verified” | Full text read: grades confirmed; for one item the text says low certainty and Table 1 very low | [PMID 42786382](https://pubmed.ncbi.nlm.nih.gov/42786382/), full text | Confirmed |
| recommendations-28 | `antithrombotic-reversal` | No warning on combining agents | Do not combine andexanet with PCC (NCS/SCCM 2026) | [PMID 42786382](https://pubmed.ncbi.nlm.nih.gov/42786382/), full text | Confirmed |
| new-literature-06, superseded-guidelines-33 | `antithrombotic-reversal` | CHEST 2026 not cited | PCC rather than plasma also in CHEST 2026 (any major bleeding on a VKA, conditional) | [PMID 43228259](https://pubmed.ncbi.nlm.nih.gov/43228259/), abstract | Confirmed, reworded |
| recommendations-08, topics-acute-07 | `imaging-follow-up` | First DSA after a negative CTA and MRI missing | DSA when both are negative, for lobar ICH <70 y, or deep or posterior fossa ICH <45 y or 45–70 y without hypertension (2022, 2a); repeat DSA at 3–6 months if no cause is found (2b) | [PMID 35579034](https://pubmed.ncbi.nlm.nih.gov/35579034/), archived transcription | Confirmed, reworded |
| topics-acute-24 | `anticoagulant-labels` | No link to the dose tool | Link to the DOAC label dose check | Site tool | Confirmed |
| topics-acute-26 | `post-ivt-complications` | Heidelberg criteria named, not linked | Link and bibliographic source added | [PMID 26330447](https://pubmed.ncbi.nlm.nih.gov/26330447/), PubMed record only | Confirmed, reworded |
| topics-vascular-68 | `ich-expansion-ivh` | No vascular work-up for IVH without a clot | Catheter angiography to exclude a vascular cause (2022, COR 1) | [PMID 35579034](https://pubmed.ncbi.nlm.nih.gov/35579034/), archived transcription | Confirmed |

#### CAA and recurrence

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-vascular-02, recommendations-21 | `caa-ich-recurrence` | CAA-related inflammation only as a keyword | When to suspect it; contrast MRI, CSF, early corticosteroids, biopsy if in doubt (ICAA/WSO 2025) | [PMID 40721902](https://pubmed.ncbi.nlm.nih.gov/40721902/), archived transcription | Confirmed, reworded |
| topics-vascular-03 | `caa-ich-recurrence` | No reperfusion advice in CAA | LVO: EVT without thrombolysis preferred; otherwise consider IVT if no prior ICH (weak) | [PMID 40721902](https://pubmed.ncbi.nlm.nih.gov/40721902/), archived transcription | Confirmed, reworded |
| topics-vascular-04 | `caa-ich-recurrence` | PRESTIGE-AF and pooled data only | ENRICH-AF stopped edoxaban in lobar ICH and convexity SAH for excess recurrent bleeding (not peer-reviewed) | [PMID 41446322](https://pubmed.ncbi.nlm.nih.gov/41446322/), full text | Confirmed, reworded |
| topics-vascular-37 | `caa-ich-recurrence` | No advice for acute convexity SAH | Manage as acute ICH; no antithrombotics for 24–48 h, then reassess (weak) | [PMID 40721902](https://pubmed.ncbi.nlm.nih.gov/40721902/), archived transcription | Confirmed, reworded |
| topics-vascular-38, cards-b-x1 | `caa-ich-recurrence`, `restart` | RESTART: 4 vs 9%, not significant | RESTART at 3 years (8.2 vs 9.3%) and STATICH (69 patients; 15 vs 3%, inconclusive) are on the linked RESTART study card | [PMID 42312355](https://pubmed.ncbi.nlm.nih.gov/42312355/) and [PMID 34477823](https://pubmed.ncbi.nlm.nih.gov/34477823/), abstracts | Confirmed; Added by verifier |
| topics-vascular-83 | `caa-ich-recurrence` | Restart at 7–8 weeks (AHA 2022) | 4–8 weeks may be considered (ACC/AHA 2023, 2b); appendage closure when recurrence risk is high, as in CAA (2b) | [PMID 38033089](https://pubmed.ncbi.nlm.nih.gov/38033089/), archived transcription | Added by verifier |

#### Seizures and goals of care

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-vascular-05 | `poststroke-seizures` | Early and late seizures not separated | Early seizure recurs in 10–20%, no routine prophylaxis; one unprovoked seizure recurs in about 70%, consider treatment (ESO 2017) | [PMID 31008306](https://pubmed.ncbi.nlm.nih.gov/31008306/), abstract and archived transcription | Confirmed, reworded |
| topics-vascular-40 | `poststroke-seizures` | Five deaths “judged unrelated” | “Judged unrelated or unlikely to be related” | [PMID 41722592](https://pubmed.ncbi.nlm.nih.gov/41722592/), abstract | Confirmed |
| topics-vascular-41, recommendations-15 | `poststroke-seizures` | NCS 2024 not cited | NCS 2024 suggests no prophylaxis after ICH; levetiracetam ≤7 days if used (weak, very low certainty) | [PMID 39707127](https://pubmed.ncbi.nlm.nih.gov/39707127/), archived transcription | Confirmed, reworded |
| topics-vascular-06 | `goals-of-care` | Consent rules “depend on the setting” | Presumed consent for emergency IVT or EVT without capacity or surrogate (AAN 2022); otherwise discuss when feasible | [PMID 35312627](https://pubmed.ncbi.nlm.nih.gov/35312627/), archived transcription | Confirmed, reworded |

#### Subarachnoid hemorrhage and other bleeding

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-vascular-35 | `thunderclap-sah-evaluation` | Summary without a first step | CT first; LP if CT is negative and >6 h or a new deficit (COR 1); CT alone within 6 h (2a); DSA if CTA is negative (COR 1) | [PMID 37212182](https://pubmed.ncbi.nlm.nih.gov/37212182/), archived transcription | Confirmed, reworded |
| topics-vascular-76 | `thunderclap-sah-evaluation` | ACEP 2019 on LP or CTA only | Also a normal CT within 6 h with a normal examination (Level B); LP or CTA when SAH risk remains after a negative CT (Level C) | [PMID 31944291](https://pubmed.ncbi.nlm.nih.gov/31944291/), full text that restates the policy; the policy itself was not opened | Confirmed, reworded |
| topics-vascular-29 | `sah-critical-care` | Nimodipine missing | Opens with enteral nimodipine (AHA 2023, COR 1, A; ESO 2026, strong) | [PMID 37212182](https://pubmed.ncbi.nlm.nih.gov/37212182/) and [PMID 42095754](https://pubmed.ncbi.nlm.nih.gov/42095754/), archived transcriptions | Confirmed |
| topics-vascular-60 | `sah-critical-care` | One line on drainage | Obstructive: EVD; communicating without major mass effect: lumbar drainage or punctures first (ESO 2026) | [PMID 42095754](https://pubmed.ncbi.nlm.nih.gov/42095754/), archived transcription | Confirmed, reworded |
| topics-vascular-61 | `sah-critical-care` | No advice for an unexaminable patient | CT plus CT perfusion at least once between days 4 and 14 (ESO 2026); mineralocorticoid for natriuresis (AHA 2023, 2a); no routine antifibrinolytic | [PMID 42095754](https://pubmed.ncbi.nlm.nih.gov/42095754/) and [PMID 37212182](https://pubmed.ncbi.nlm.nih.gov/37212182/), archived transcriptions | Confirmed, reworded |
| topics-vascular-80 | `sah-critical-care`, `sah` | Liberal transfusion “did not improve 12-month outcome” (SAHaRA) | Threshold unsettled: SAHaRA and pooled SAH trials not significant; pooled brain-injury trials favor it (RR 0.89; 0.84–0.95) | [PMID 39655786](https://pubmed.ncbi.nlm.nih.gov/39655786/), abstract; [PMID 41412628](https://pubmed.ncbi.nlm.nih.gov/41412628/) and [PMID 41573325](https://pubmed.ncbi.nlm.nih.gov/41573325/), full texts | Added by verifier |
| topics-acute-23 | `sah` | Anticoagulant reversal missing | Reverse urgently (AHA 2023, COR 1); link to the thunderclap card | [PMID 37212182](https://pubmed.ncbi.nlm.nih.gov/37212182/), archived transcription | Confirmed, reworded |
| topics-vascular-31, new-literature-v06 | `chronic-subdural-hematoma` | Single trials, no pooled result | Nine RCTs pooled: treatment failure RR 0.50 (0.32–0.77), reoperation RR 0.46 (0.28–0.75), symptomatic recurrence not significant | [PMID 43130876](https://pubmed.ncbi.nlm.nih.gov/43130876/) and [PMID 42617993](https://pubmed.ncbi.nlm.nih.gov/42617993/), abstracts | Confirmed, reworded; Added by verifier |
| topics-vascular-70 | `chronic-subdural-hematoma` | “At least seven” trials | Summary rewritten around the nine-trial pooled result | [PMID 43130876](https://pubmed.ncbi.nlm.nih.gov/43130876/), abstract | Confirmed |
| topics-vascular-71, superseded-guidelines-22 | `chronic-subdural-hematoma` | No society grades | SNIS 2026 (adjunct to surgery, Class I, A) and SVIN 2025 (Class 1, B-R); no consensus on antithrombotics | [PMID 42055825](https://pubmed.ncbi.nlm.nih.gov/42055825/) and [PMID 41981236](https://pubmed.ncbi.nlm.nih.gov/41981236/), abstracts; [PMID 41608698](https://pubmed.ncbi.nlm.nih.gov/41608698/), full text | Confirmed, reworded |
| topics-vascular-81 | `chronic-subdural-hematoma` | MEMBRANE’s weaknesses not listed | One-sided test; primary outcome imputed in 26% | [PMID 42295790](https://pubmed.ncbi.nlm.nih.gov/42295790/), full text (PMC13270299) | Added by verifier |

### 2.3 Vascular and prevention

#### Medium findings

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-vascular-01 | `endocarditis` | No antithrombotic advice | Do not start an antithrombotic for endocarditis itself; with intracranial hemorrhage, interrupt it (ESC 2023, class I); mechanical valve: consider restarting heparin after team discussion (IIa) | [PMID 37622656](https://pubmed.ncbi.nlm.nih.gov/37622656/), archived transcription | Confirmed, reworded |
| topics-vascular-17 | `endocarditis` | “Clarify the neurologic complication and any hemorrhage or infective aneurysm concern” | CTA or MRA, then catheter angiography if suspicion persists; treat large, ruptured or growing aneurysms (class I) | [PMID 37622656](https://pubmed.ncbi.nlm.nih.gov/37622656/), archived transcription | Confirmed, reworded |
| recommendations-07, topics-vascular-50 | `endocarditis` | Surgery after ICH: wait >1 month | Exception added: consider urgent surgery if unstable (ESC 2023, IIa) | [PMID 37622656](https://pubmed.ncbi.nlm.nih.gov/37622656/), archived transcription | Confirmed, reworded |
| topics-vascular-07, recommendations-06 | `moyamoya` | ESO “recommends direct bypass for adults with hemorrhagic presentation” | Graded only with hemodynamic impairment and choroidal collaterals (weak, low certainty); ischemic advice marked expert consensus | [PMID 37021176](https://pubmed.ncbi.nlm.nih.gov/37021176/), archived transcription | Confirmed, reworded |
| topics-vascular-08 | `moyamoya` | No perioperative advice | Avoid hypotension, dehydration, fever and hyperventilation; no stenting or angioplasty for ischemic moyamoya (AHA 2023, ungraded) | [PMID 37021176](https://pubmed.ncbi.nlm.nih.gov/37021176/) and [PMID 37609846](https://pubmed.ncbi.nlm.nih.gov/37609846/), archived transcriptions | Confirmed, reworded |
| topics-vascular-09 | `cns-vasculitis` | “Discuss the roles” of imaging, CSF and biopsy | No routine MRA in place of DSA (ESO 2023, strong; very low certainty); when to use CSF, DSA and biopsy; IVT and EVT in known PACNS | [PMID 37903069](https://pubmed.ncbi.nlm.nih.gov/37903069/), archived transcription | Confirmed, reworded |
| topics-vascular-10 | `rcvs-pres` | RCVS2 items without points | Points given (+5, +3, +1, +1, −2); 3–4 is indeterminate | [PMID 40022870](https://pubmed.ncbi.nlm.nih.gov/40022870/), full text (PMC13846756) | Confirmed |
| topics-vascular-11 | `spinal-cord-infarction` | IVT not addressed | IVT is unproven: matched cohort, mortality 29.2 vs 13.5% against antiplatelet therapy (hypothesis-generating) | [PMID 42544504](https://pubmed.ncbi.nlm.nih.gov/42544504/), abstract | Confirmed, reworded |
| topics-vascular-12, recommendations-39 | `inherited-arteriopathy` | No practical advice in known CADASIL | Avoid catheter angiography; decide IVT or EVT case by case; no antiplatelet for primary prevention (AHA 2023, ungraded) | [PMID 37602377](https://pubmed.ncbi.nlm.nih.gov/37602377/), archived transcription | Confirmed, reworded |
| topics-vascular-13 | `lacunar-small-vessel` | Opened with antiplatelets | Opens with “do not withhold IVT … because the stroke looks lacunar” (ESO 2024) | [PMID 38380638](https://pubmed.ncbi.nlm.nih.gov/38380638/), full text | Confirmed, reworded |
| topics-vascular-14 | `lacunar-small-vessel` | Harm of long-term DAPT missing | SPS3: stroke not significantly reduced (HR 0.92), more major hemorrhage (2.1 vs 1.1% per year) and death (HR 1.52) | [PMID 22931315](https://pubmed.ncbi.nlm.nih.gov/22931315/), abstract | Confirmed |
| topics-vascular-15 | `cardiac-sources` | Assist device: warfarin plus aspirin only | Dabigatran is harmful with an assist device (AHA 2021, 3: Harm) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription | Confirmed |
| topics-vascular-16 | `cardiac-sources` | No INR targets after stroke; no restart time after ICH | Aortic: INR 3.0 (2.5–3.5) or added aspirin (2a); mitral: aspirin plus INR 3.0 (COR 1); after ICH, restart at 6–14 days (AHA/ASA 2026, 2a) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription; [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), AHA slide sets | Confirmed, reworded |
| topics-vascular-19 | `primary-prevention` | Aspirin for a first stroke not graded | No benefit at age ≥70 with a risk factor or with CKD (3: No Benefit); uncertain with diabetes (2b); exception for a high-risk antiphospholipid profile | [PMID 39429201](https://pubmed.ncbi.nlm.nih.gov/39429201/), archived transcription | Confirmed, reworded |
| topics-vascular-20, recommendations-35 | `primary-prevention` | GLP-1 only as a keyword | Diabetes with HbA1c ≥7% and high risk: GLP-1 receptor agonist to lower stroke risk (COR 1, A) | [PMID 39429201](https://pubmed.ncbi.nlm.nih.gov/39429201/), archived transcription | Confirmed, reworded |
| topics-vascular-23 | `lipid-management` | Icosapent ethyl 2a (AHA 2021) as current | ACC/AHA 2026: lower LDL further first (COR 1); icosapent ethyl 2b; the older 2a is named | [PMID 41824552](https://pubmed.ncbi.nlm.nih.gov/41824552/), archived transcription | Confirmed, reworded |
| topics-vascular-24 | `lipid-management` | Lp(a) testing and ApoB missing | Measure Lp(a) once in every adult (COR 1); add a PCSK9 antibody when Lp(a) is high and goals are unmet (COR 1); ApoB (2a) | [PMID 41824552](https://pubmed.ncbi.nlm.nih.gov/41824552/), archived transcription | Confirmed |
| topics-vascular-25 | `bp-prevention` | Target from AHA 2021 only, drug class not named | <130/80 from AHA/ACC 2025 (COR 1), also after ICH; thiazide-type diuretic, ACE inhibitor or ARB (COR 1) | [PMID 40811516](https://pubmed.ncbi.nlm.nih.gov/40811516/), archived transcription | Confirmed, reworded |
| topics-vascular-26 | `bp-prevention`, `lacunar-small-vessel` | “SPS3 (<130) reduced ICH” | Now on the lacunar card: all stroke not significantly reduced; ICH reduced (HR 0.37) | [PMID 23726159](https://pubmed.ncbi.nlm.nih.gov/23726159/), abstract | Confirmed |
| topics-vascular-27 | `brain-avm` | No angiography advice or bleeding rates | ICH with a suspected malformation: catheter angiography (AHA/ASA 2022, COR 1); 4.5% per year after a bleed, 2.2% if unruptured | [PMID 35579034](https://pubmed.ncbi.nlm.nih.gov/35579034/), archived transcription; [PMID 23198804](https://pubmed.ncbi.nlm.nih.gov/23198804/), abstract | Confirmed, reworded |
| topics-vascular-28 | `cavernous-malformation` | “Compare intervention risks” | Untreated 5-year ICH risk by presentation and site (3.8, 8.0, 18.4, 30.8%); graded resection advice | [PMID 26654287](https://pubmed.ncbi.nlm.nih.gov/26654287/), abstract; [PMID 40396744](https://pubmed.ncbi.nlm.nih.gov/40396744/), full text (PMC12680281) | Confirmed, reworded |
| topics-vascular-33 | `antiphospholipid-syndrome` | “This card does not choose a drug, INR target or duration” | Sentence removed; INR 2–3 rather than above 3 (AHA 2021, 2a) added | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription | Confirmed |
| topics-vascular-34 | `antiphospholipid-syndrome` | DOAC evidence not given | 4 RCTs: arterial thrombosis 10.3 vs 1.3% with a DOAC vs VKA (OR 5.43; 1.87–15.75) | [PMID 36328154](https://pubmed.ncbi.nlm.nih.gov/36328154/), full text (PMC9812926) | Confirmed |
| topics-vascular-36, recommendations-22 | `fibromuscular-dysplasia` | Stroke treatment missing | Antiplatelet, BP control, lifestyle (COR 1); antiplatelet after a dissection without thrombus (2a); carotid angioplasty after recurrence (2b) (AHA 2021) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription | Confirmed |
| topics-vascular-78 | `af-prevention` | Rhythm control: one small neutral trial | AF within a year: rhythm control can be useful (ACC/AHA 2023, 2a); EAST-AFNET 4 prior-stroke subgroup HR 0.52 (0.29–0.93), exploratory | [PMID 38033089](https://pubmed.ncbi.nlm.nih.gov/38033089/), archived transcription; [PMID 36517170](https://pubmed.ncbi.nlm.nih.gov/36517170/), abstract | Added by verifier |
| topics-vascular-79 | `research-adjuncts` | RESCUE BT2 linked, result missing | mRS 0–1 29.1 vs 22.2%; sICH 1.0 vs 0% | [PMID 37256974](https://pubmed.ncbi.nlm.nih.gov/37256974/), abstract | Added by verifier |
| new-literature-03, superseded-guidelines-20 | `unruptured-aneurysms` | Only KDIGO’s narrow screening view | SNIS 2026: screen with ≥2 affected first-degree relatives or ADPKD (Class 1); selected connective-tissue disease and FMD (2a) | [PMID 43212077](https://pubmed.ncbi.nlm.nih.gov/43212077/), abstract | Confirmed, reworded |

#### Low findings

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-vascular-18 | `endocarditis` | September 2026 AHA update not mentioned | “Its stroke advice has not been reviewed here” | [PMID 42708190](https://pubmed.ncbi.nlm.nih.gov/42708190/), abstract | Confirmed |
| topics-vascular-39 | `unruptured-aneurysms` | KDIGO advice incomplete | Prior SAH and fitness for treatment added as conditions (1D) | [PMID 42065712](https://pubmed.ncbi.nlm.nih.gov/42065712/), full text | Confirmed |
| new-literature-05, new-literature-v01 | `unruptured-aneurysms` | “Treat hypertension”, no target | <130/80 (ESO 2022, consensus); ChATIA-1: SBP <120 vs <140 not significantly better (10.7 vs 11.7%) | [PMID 43217416](https://pubmed.ncbi.nlm.nih.gov/43217416/), full text; [PMID 36082246](https://pubmed.ncbi.nlm.nih.gov/36082246/), archived transcription | Confirmed, reworded; Added by verifier |
| topics-vascular-42 | `functional-seizures` | Video or EEG “when feasible” | Smartphone video; brief ictal examination in the ED (AAN 2025, Level B) | [PMID 41370742](https://pubmed.ncbi.nlm.nih.gov/41370742/), archived transcription | Confirmed |
| topics-vascular-43 | `neuroprognostication` | No recovery times | After severe stroke, recovery can continue to 6 months or longer; tube removal is likely but not certain (NCS 2026) | [PMID 41942818](https://pubmed.ncbi.nlm.nih.gov/41942818/), archived transcription | Confirmed, reworded |
| topics-vascular-44 | `brain-death` | “Plan clear communication” | What to tell surrogates, who handles objections, New Jersey law (AAN 2025) | [PMID 41187308](https://pubmed.ncbi.nlm.nih.gov/41187308/), archived transcription | Confirmed, reworded |
| topics-vascular-45, recommendations-26 | `cns-vasculitis` | No treatment | Induction and steroid-sparing maintenance reasonable (AHA 2021, 2a); drugs and duration from ESO 2023 and the French 2026 guideline | [PMID 42562678](https://pubmed.ncbi.nlm.nih.gov/42562678/), abstract; [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/) and [PMID 37903069](https://pubmed.ncbi.nlm.nih.gov/37903069/), archived transcriptions | Confirmed, reworded |
| topics-vascular-46 | `inherited-arteriopathy` | When to test not stated | Small-vessel stroke before age 55 with few risk factors or a family history of CADASIL | [PMID 37602377](https://pubmed.ncbi.nlm.nih.gov/37602377/), archived transcription | Confirmed, reworded |
| topics-vascular-47 | `lacunar-small-vessel` | Progressive lacunar syndrome missing | ESO 2024 found no evidence favoring any strategy | [PMID 38380638](https://pubmed.ncbi.nlm.nih.gov/38380638/), archived transcription | Confirmed, reworded |
| topics-vascular-48 | `cardiac-sources` | “Clarify the suspected source” | LV thrombus: contrast echo, then cardiac MRI; apixaban or rivaroxaban if anticoagulating without thrombus (ungraded) | [PMID 42389837](https://pubmed.ncbi.nlm.nih.gov/42389837/) and [PMID 36106537](https://pubmed.ncbi.nlm.nih.gov/36106537/), archived transcriptions | Confirmed, reworded |
| topics-vascular-49 | `cardiac-sources` | TAVR only as a keyword | Embolic protection did not significantly reduce stroke within 72 h (2.3 vs 2.9%; 2.1 vs 2.2%) | [PMID 36121045](https://pubmed.ncbi.nlm.nih.gov/36121045/) and [PMID 40162661](https://pubmed.ncbi.nlm.nih.gov/40162661/), abstracts | Confirmed, reworded |
| topics-vascular-51 | `primary-prevention` | “Sex-specific risk factors” not named | Pregnancy outcomes and early menopause (COR 1), endometriosis (2a); contraception with migraine with aura; estrogen harm (3: Harm) | [PMID 39429201](https://pubmed.ncbi.nlm.nih.gov/39429201/), archived transcription | Confirmed |
| topics-vascular-52 | `af-prevention` | Aspirin instead of anticoagulation not addressed | Do not give aspirin ± clopidogrel instead (ACC/AHA 2023, 3: Harm) | [PMID 38033089](https://pubmed.ncbi.nlm.nih.gov/38033089/), archived transcription | Confirmed, reworded |
| topics-vascular-53 | `af-prevention`, `left-atrial-appendage-closure` | Closure after breakthrough stroke: “one retrospective study” | Eight pooled studies (1,091 patients, no comparator): 3.1% ischemic stroke per year; unproven | [PMID 42796092](https://pubmed.ncbi.nlm.nih.gov/42796092/), abstract | Confirmed, reworded |
| topics-vascular-54 | `lipid-management` | Timing of statins not covered | INSPIRES: immediate vs delayed atorvastatin, 90-day stroke 8.1 vs 8.4% | [PMID 38805216](https://pubmed.ncbi.nlm.nih.gov/38805216/), abstract | Confirmed, reworded |
| topics-vascular-55 | `bp-prevention` | Goal <120 not in context | AHA/ACC 2025 encourages <120 at increased risk (COR 1, A), but keeps <130/80 after stroke | [PMID 40811516](https://pubmed.ncbi.nlm.nih.gov/40811516/), archived transcription | Confirmed |
| topics-vascular-56 | `bp-prevention` | PROGRESS subgroup without the overall result | 14 to 10% overall; 43% with both drugs, no clear reduction with perindopril alone | [PMID 11589932](https://pubmed.ncbi.nlm.nih.gov/11589932/), abstract | Confirmed |
| topics-vascular-57 | `bp-prevention` | TRIDENT benefit only | More early stops for adverse events (13.6 vs 6.0%), most often a creatinine rise | [PMID 42019018](https://pubmed.ncbi.nlm.nih.gov/42019018/), abstract | Confirmed |
| topics-vascular-58 | `bp-prevention` | “Targets do not apply in the acute phase” | Ischemic stroke with BP <220/120 and no IVT, EVT or other urgent reason: starting drugs in the first 48–72 h does not prevent death or dependency (AHA 2026, COR 3: No Benefit) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| topics-vascular-59 | `bp-prevention` | Secondary hypertension missing | When to screen for primary aldosteronism (AHA/ACC 2025, COR 1) | [PMID 40811516](https://pubmed.ncbi.nlm.nih.gov/40811516/), archived transcription | Confirmed, reworded |
| topics-vascular-62 | `research-adjuncts` | Remote conditioning: RICAMIS and SERIC-IVT missing | Positive and neutral trials listed; not recommended in the ambulance (AHA 2026, COR 3: No Benefit) | [PMID 35972485](https://pubmed.ncbi.nlm.nih.gov/35972485/) and [PMID 39772709](https://pubmed.ncbi.nlm.nih.gov/39772709/), abstracts; [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| topics-vascular-63 | `research-adjuncts` | ReCCLAIM II “more serious adverse events” | “Numerically more” (45.5 vs 24.2%; P=0.12; not powered) | [PMID 42852505](https://pubmed.ncbi.nlm.nih.gov/42852505/), abstract | Confirmed |
| topics-vascular-64 | `research-adjuncts` | Cooling: no guideline position | AHA 2026 advises against it in normothermic patients (COR 3: No Benefit) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| topics-vascular-65 | `research-adjuncts` | Asundexian: major bleeding only | Lower GI bleeding 1.7 vs 1.0% added | [PMID 42866879](https://pubmed.ncbi.nlm.nih.gov/42866879/), abstract | Confirmed, reworded |
| topics-vascular-66 | `research-adjuncts` | ASSET-IT without its subgroup | NIHSS <6: no significant benefit, more intracranial hemorrhage (exploratory) | [PMID 43018049](https://pubmed.ncbi.nlm.nih.gov/43018049/), abstract | Confirmed, reworded |
| topics-vascular-67 | `research-adjuncts` | Steroids not covered | Not for infarct swelling (COR 3: Harm); MARVEL: mRS not significantly better, lower mortality | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription; [PMID 38329440](https://pubmed.ncbi.nlm.nih.gov/38329440/), abstract | Confirmed, reworded |
| topics-vascular-72 | `antiphospholipid-syndrome` | High-risk profile without stroke missing | Aspirin 75–100 mg daily (AHA/ASA 2024, COR 1, B-NR) | [PMID 39429201](https://pubmed.ncbi.nlm.nih.gov/39429201/), archived transcription | Confirmed |
| topics-vascular-73 | `young-stroke-testing` | “Confirm positive results” | SECRETO: 37% abnormal at admission, 8% persistent (22% retested) | [PMID 41834722](https://pubmed.ncbi.nlm.nih.gov/41834722/), abstract | Confirmed |
| topics-vascular-74 | `young-stroke-testing` | Vitamins without homocystinuria not covered | Folate, B6 and B12 do not prevent recurrence (AHA 2021, 3: No Benefit) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription | Confirmed |
| topics-vascular-75 | `young-stroke-testing` | Neck vessels not named | Dissection and carotid web named and linked | [PMID 42371034](https://pubmed.ncbi.nlm.nih.gov/42371034/), abstract | Confirmed, reworded |
| topics-vascular-77 | `carotid-web` | Timing of recurrence missing | 6 of 32 patients (19%) recurred on antiplatelets, at a median of 39 days | [PMID 42185143](https://pubmed.ncbi.nlm.nih.gov/42185143/), abstract | Confirmed, reworded |
| topics-vascular-82 | `af-prevention` | ARTESiA “reduced stroke”, NOAH-AFNET 6 “did not help” | The two trials were consistent: ischemic stroke RR 0.68 (0.50–0.92), major bleeding RR 1.62 (1.05–2.50) | [PMID 37952187](https://pubmed.ncbi.nlm.nih.gov/37952187/), abstract | Added by verifier |
| new-literature-v05 | `lacunar-small-vessel` | Cilostazol missing | Usefulness uncertain (AHA 2021, 2b); 34-RCT review: fewer strokes (ischemic OR 0.75, hemorrhagic OR 0.46), more side effects | [PMID 43099291](https://pubmed.ncbi.nlm.nih.gov/43099291/), abstract | Added by verifier |
| new-literature-v07 | `research-adjuncts` | Tirofiban around EVT not pooled | 5 RCTs: mRS 0–2 not significantly better (RR 1.12; 0.97–1.28), more ICH (RR 1.13; 1.01–1.27) | [PMID 43193741](https://pubmed.ncbi.nlm.nih.gov/43193741/), abstract | Added by verifier |
| new-literature-v08 | `af-prevention` | Dialysis: AHA 2021 2b only | UKKA 2026 accepts no anticoagulation or suggests apixaban 2.5 mg twice daily (2C); ESC 2026 IIb | [PMID 43035656](https://pubmed.ncbi.nlm.nih.gov/43035656/), full text (PMC13772389) | Added by verifier |

### 2.4 Clinic, hospital and recovery

#### Clinic cards

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-clinic-care-06, recommendations-16 | `dissection` | Only the features that favor antiplatelets | Severe stenosis, occlusion or thrombus with low bleeding risk: anticoagulation may be warranted (AHA 2024) | [PMID 38299330](https://pubmed.ncbi.nlm.nih.gov/38299330/), archived transcription | Confirmed, reworded |
| topics-clinic-care-07 | `dissection` | No acute reperfusion advice | IVT, and EVT for an LVO, are reasonable in cervical dissection; IVT with intracranial extension not well established (AHA 2024) | [PMID 38299330](https://pubmed.ncbi.nlm.nih.gov/38299330/), abstract and archived transcription | Confirmed |
| topics-clinic-care-20 | `dissection` | STOP-CAD missing | Fewer strokes only in occlusive dissection (HR 0.40; 0.18–0.88), more major hemorrhage by day 180 (HR 5.56; 1.53–20.13) | [PMID 38335240](https://pubmed.ncbi.nlm.nih.gov/38335240/), abstract | Confirmed |
| topics-clinic-care-21 | `dissection` | TREAT-CAD and CADISS counts without arms or the silent-MRI endpoint | Counts removed; both study cards carry them with their arms | [PMID 33765420](https://pubmed.ncbi.nlm.nih.gov/33765420/), abstract | Confirmed, reworded |
| topics-clinic-care-08 | `secondary-prevention` | One DAPT window (24 h) | Second window added: 24–72 h, or NIHSS 4–5 within 24 h, with a presumed atherosclerotic cause (AHA 2026, 2a) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| topics-clinic-care-09 | `secondary-prevention` | Asundexian missing | OCEANIC-STROKE 6.2 vs 8.4% (HR 0.74; 0.65–0.84), label population and the 24 h rule after thrombolysis | [PMID 41985132](https://pubmed.ncbi.nlm.nih.gov/41985132/), abstract; the US label was last read 2026-12-10 | Confirmed |
| topics-clinic-care-v6 | `secondary-prevention` | Draft named only nonsignificant bleeding trends | Lower GI bleeding 1.7 vs 1.0% (HR 1.75; 1.27–2.41) stated | [PMID 42866879](https://pubmed.ncbi.nlm.nih.gov/42866879/), abstract | Added by verifier |
| topics-clinic-care-37, superseded-guidelines-23 | `secondary-prevention`, `lipid-management` | Recheck lipids every 3–12 months | Every 6–12 months after the first check at 4–12 weeks (ACC/AHA 2026, COR 1) | [PMID 41824552](https://pubmed.ncbi.nlm.nih.gov/41824552/), archived transcription | Confirmed, reworded |
| new-literature-09 | `secondary-prevention`, `primary-prevention` | No warning on GLP-1 drugs and vision | FDA label warning on a potential increased risk of nonarteritic anterior ischemic optic neuropathy: sudden vision loss needs prompt eye care | [FDA communication, November 9, 2026](https://www.fda.gov/drugs/drug-safety-communications/fda-requires-safety-labeling-changes-glucagon-peptide-1-receptor-agonists-glp-1-ras-due-potential), read in full | Not verified in the audit; confirmed later from this page |
| topics-clinic-care-19 | `stroke-workup` | ESUS trials “neutral” | Rivaroxaban raised major bleeding (1.8 vs 0.7% per year) | [PMID 29766772](https://pubmed.ncbi.nlm.nih.gov/29766772/), abstract | Confirmed |
| topics-clinic-care-35 | `stroke-workup` | No link to the young-stroke card | Link added | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription | Confirmed |
| new-literature-07 | `stroke-workup` | Long-term risk missing | Recurrent stroke or TIA 7% at 1–2 years, 10% at >2–5 years | [PMID 43185222](https://pubmed.ncbi.nlm.nih.gov/43185222/), abstract | Confirmed, reworded |
| new-literature-08 | `pfo` | AF after closure: frequency only | PFO-AF: 27.7% within 2 months, 34.0% by 24 months, mostly early | [PMID 43231475](https://pubmed.ncbi.nlm.nih.gov/43231475/), abstract | Confirmed |
| topics-clinic-care-34 | `sicas` | CASSISS missing | No benefit from stenting after 3 weeks either (8.0 vs 7.2%) | [PMID 35943472](https://pubmed.ncbi.nlm.nih.gov/35943472/), abstract | Confirmed |
| topics-clinic-care-22 | `carotid` | CREST-2 benefit without early strokes | Stenting: 7 strokes and 1 death by day 44 (none medically); endarterectomy: 9 vs 3 strokes | [PMID 41269206](https://pubmed.ncbi.nlm.nih.gov/41269206/), full text (PMC13148431) | Confirmed |

#### Hospital cards

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-clinic-care-01 | `sickle-cell-stroke` | No first action | Start transfusion at once, ideally within 2 h, preferably by exchange; simple transfusion if exchange is delayed; IVT for eligible adults; look for moyamoya before EVT | [PMID 32298430](https://pubmed.ncbi.nlm.nih.gov/32298430/) (ASH 2020) and [PMID 43171219](https://pubmed.ncbi.nlm.nih.gov/43171219/), abstracts; [PMID 33586004](https://pubmed.ncbi.nlm.nih.gov/33586004/), [PMID 37082003](https://pubmed.ncbi.nlm.nih.gov/37082003/) and [PMID 39304580](https://pubmed.ncbi.nlm.nih.gov/39304580/), full texts; [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription (IVT) | Confirmed, reworded |
| topics-clinic-care-16 | `sickle-cell-stroke` | “Is the age- and disease-specific screening and follow-up plan clear?” | Transcranial Doppler at age 2–16 and, if velocities are elevated, transfusion to Hb S <30% (AHA 2024, COR 1 each) | [PMID 39429201](https://pubmed.ncbi.nlm.nih.gov/39429201/), archived transcription | Confirmed |
| topics-clinic-care-02 | `antiamyloid-vascular-risk` | Long text, first step unclear | Generally no IVT; an LVO goes straight to thrombectomy; without an LVO, MRI before any IVT (ARIA Summit 2026, ungraded) | [PMID 42622140](https://pubmed.ncbi.nlm.nih.gov/42622140/), full text | Confirmed, reworded |
| topics-clinic-care-03, recommendations-33 | `perioperative-stroke` | Surgery timing left to “procedure-specific multidisciplinary review” | Elective surgery: a delay of at least 3 months is reasonable (AHA/ACC 2024); the AHA 2021 statement suggested at least 6 | [PMID 43083048](https://pubmed.ncbi.nlm.nih.gov/43083048/), full text of a review (the 2024 guideline was not opened); [PMID 33827230](https://pubmed.ncbi.nlm.nih.gov/33827230/), archived transcription | Confirmed, reworded |
| topics-clinic-care-04, recommendations-34 | `cancer-stroke` | Acute treatment missing | Standard IVT criteria after blood count, coagulation and imaging; generally no IVT with brain metastases; EVT case by case (AHA 2026 statement) | [PMID 41623113](https://pubmed.ncbi.nlm.nih.gov/41623113/), archived transcription | Confirmed, reworded |
| topics-clinic-care-05 | `hyperperfusion-syndrome` | “Are post-procedure blood-pressure targets and monitoring documented …?” | Poor postoperative BP control was associated with ICH after CEA, not after CAS (61 patients) | [PMID 18077950](https://pubmed.ncbi.nlm.nih.gov/18077950/), abstract | Confirmed, reworded |
| topics-clinic-care-30 | `hyperperfusion-syndrome` | RR 5.18 and 0.20 without intervals | RR 5.18 (1.0–26.8) and 0.20 (0.07–0.59) | [PMID 30196814](https://pubmed.ncbi.nlm.nih.gov/30196814/), abstract | Confirmed |
| topics-clinic-care-v5 | `hyperperfusion-syndrome` | “ICH risk did not differ” | Difference in ICH not significant (OR 0.54; 0.11–2.66) | [PMID 28991720](https://pubmed.ncbi.nlm.nih.gov/28991720/), abstract | Added by verifier |
| topics-clinic-care-12 | `in-hospital-stroke` | Opened with staff training | Opens with the action: alert, last known well, CT and CTA, then IVT and EVT by the usual guidelines (AHA 2022) | [PMID 35137601](https://pubmed.ncbi.nlm.nih.gov/35137601/), archived transcription | Confirmed, reworded |
| topics-clinic-care-v8 | `in-hospital-stroke` | Mortality “adjusted OR 2.27” | Adds that strokes were more severe and that the abstract lists no adjustment for severity | [PMID 42145105](https://pubmed.ncbi.nlm.nih.gov/42145105/), abstract | Added by verifier |
| topics-clinic-care-13 | `stroke-unit-nursing` | Only the reduced schedule | Standard checks after IVT first: every 15 min for 2 h, every 30 min for 6 h, hourly for 16 h; BP <180/105 | [PMID 33691467](https://pubmed.ncbi.nlm.nih.gov/33691467/), archived transcription | Confirmed |
| topics-clinic-care-17 | `preexisting-disability` | “Usually excluded from reperfusion trials” | A prestroke mRS cutoff alone probably should not exclude a patient (AHA 2022 statement) | [PMID 35343235](https://pubmed.ncbi.nlm.nih.gov/35343235/), archived transcription | Confirmed, reworded |
| topics-clinic-care-18 | `rural-telestroke` | “What imaging, specialist and treatment capabilities are available …?” | Transfer protocols (COR 1); door-in-door-out goals 60 to 120 min; US median 174 min | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription; [PMID 41111412](https://pubmed.ncbi.nlm.nih.gov/41111412/), full text (PMC12616356); [PMID 37581671](https://pubmed.ncbi.nlm.nih.gov/37581671/), abstract | Confirmed, reworded |
| topics-clinic-care-24 | `maternal-stroke` | Severe hypertension without a target or drugs | <160/110 within 30–60 min (COR 1); labetalol, hydralazine or nifedipine; drugs to avoid (COR 3: Harm) | [PMID 40811516](https://pubmed.ncbi.nlm.nih.gov/40811516/), archived transcription; [PMID 30575639](https://pubmed.ncbi.nlm.nih.gov/30575639/) (ACOG 2019), abstract | Confirmed, reworded |
| topics-clinic-care-25 | `poststroke-dysphagia` | “Before any oral intake” | Tablets count as intake; nutrition screen within 48 h of admission (COR 1) | [PMID 34746431](https://pubmed.ncbi.nlm.nih.gov/34746431/) and [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcriptions | Confirmed |
| topics-clinic-care-26 | `stroke-pneumonia` | Population not stated | Non-ventilated adults within 7 days of stroke | [PMID 42095755](https://pubmed.ncbi.nlm.nih.gov/42095755/), full text | Confirmed |
| topics-clinic-care-31 | `pediatric-stroke` | “Adult pathways cannot simply be transferred to neonates or children” | AHA 2026 advice starts at 28 days of age and does not cover neonates | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| topics-clinic-care-v2 | `inpatient-medical-complications` | No hypoglycemia threshold | Treat below 60 mg/dL (AHA 2026) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Added by verifier |

#### Recovery cards

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| topics-clinic-care-10 | `driving-work` | “Discuss driving” | No driving for at least 1 month after a stroke (CSBPR 2025, Canada, strong); US rules vary by state | [PMID 41258868](https://pubmed.ncbi.nlm.nih.gov/41258868/), full text | Confirmed |
| topics-clinic-care-11 | `recovery`, `motor-recovery`, `driving-work` | 2026 rehabilitation guideline “not reviewed” | Notes kept on `recovery` and `driving-work`; `motor-recovery` now uses AHA’s summary for physical therapists, without grades | [PMID 42657476](https://pubmed.ncbi.nlm.nih.gov/42657476/), abstract; AHA summary (table 2.9); the guideline text was not opened | Confirmed, reworded |
| topics-clinic-care-14 | `sleep-brain-health` | Pooled OR 0.45 suggested a benefit of PAP | Patient-level pooling with SAVE: no reduction (HR 1.01; 0.87–1.17); Sleep SMART completed, no results | [PMID 37787793](https://pubmed.ncbi.nlm.nih.gov/37787793/), abstract; [NCT03812653](https://clinicaltrials.gov/study/NCT03812653), registry record | Confirmed |
| topics-clinic-care-15 | `psychosocial-recovery` | Suicide risk missing | 11.1 vs 3.2 per 10,000 person-years (HR 2.87; 2.35–3.51); ask everyone, plan means safety, call or text 988 | [PMID 40913243](https://pubmed.ncbi.nlm.nih.gov/40913243/), full text (PMC13009222); [PMID 42084871](https://pubmed.ncbi.nlm.nih.gov/42084871/), abstract; [PMID 31940700](https://pubmed.ncbi.nlm.nih.gov/31940700/), full text | Confirmed |
| topics-clinic-care-39 | `psychosocial-recovery` | Modafinil “may be considered” | A 2026 meta-analysis found no significant effect on overall fatigue | [PMID 41724587](https://pubmed.ncbi.nlm.nih.gov/41724587/), abstract | Confirmed |
| topics-clinic-care-27 | `aphasia` | Therapy “in person with digital augmentation” | In person or digitally | [PMID 40401776](https://pubmed.ncbi.nlm.nih.gov/40401776/), full text | Confirmed |
| topics-clinic-care-28 | `spasticity` | Stretching not addressed | Passive stretching alone is not effective | [PMID 41608795](https://pubmed.ncbi.nlm.nih.gov/41608795/), full text | Confirmed |
| topics-clinic-care-29 | `poststroke-cognition` | No test named | No gold standard; MoCA generally preferred to MMSE (AHA 2023) | [PMID 37125534](https://pubmed.ncbi.nlm.nih.gov/37125534/), archived transcription | Confirmed |
| topics-clinic-care-32 | `sex-gender-stroke` | “Does the cited evidence actually address this patient population?” | Contraception: progestin-only or nonhormonal with age >35, tobacco or hypertension (2a), COR 1 with migraine with aura | [PMID 39429201](https://pubmed.ncbi.nlm.nih.gov/39429201/), archived transcription | Confirmed |
| topics-clinic-care-33 | `lifelong-brain-health` | Cannabis not covered | Observational link to stroke (OR 1.37; 1.14–1.65) | [PMID 41566428](https://pubmed.ncbi.nlm.nih.gov/41566428/), abstract | Confirmed |
| topics-clinic-care-38 | `lifelong-brain-health` | BP and cognition missing | Hypertension: SBP <130 to prevent cognitive impairment (AHA/ACC 2025, COR 1) | [PMID 40811516](https://pubmed.ncbi.nlm.nih.gov/40811516/), archived transcription | Confirmed |
| topics-clinic-care-36 | `rehab-access` | “Are the recommended setting and services linked to documented functional needs?” | Inpatient rehabilitation facility rather than skilled nursing if about 3 h of therapy a day is possible | [PMID 40740119](https://pubmed.ncbi.nlm.nih.gov/40740119/), archived transcription | Confirmed |
| topics-clinic-care-v1 | `transitions-care` | Handoff list credited to an AHA statement | Marked as practice points that the statement supports in general | [PMID 38557155](https://pubmed.ncbi.nlm.nih.gov/38557155/), abstract | Added by verifier |
| topics-clinic-care-v3 | `motor-recovery` | Levodopa “did not improve motor function” | “No evidence that” it does, with low to very low certainty (Cochrane 2026) | [PMID 42954433](https://pubmed.ncbi.nlm.nih.gov/42954433/), abstract | Added by verifier |
| topics-clinic-care-v4 | `stroke-program-quality` | “Without a difference” | “Without a significant difference” (GOLDEN BRIDGE II); the Target: Stroke goals on the card were confirmed | Wording only for the trial ([PMID 41862204](https://pubmed.ncbi.nlm.nih.gov/41862204/), abstract last read 2026-10-31); goals: [PMID 38324315](https://pubmed.ncbi.nlm.nih.gov/38324315/) and [PMID 41111412](https://pubmed.ncbi.nlm.nih.gov/41111412/), full texts | Added by verifier |

### 2.5 Study cards

Later results now have their own field (“Later data”) on the study cards.

#### Medium findings

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| cards-a-01 | `crest-2` | CREST-H read as a comparison in 392 patients | Primary analysis was in 51 with reduced baseline cognition; revascularization did not improve 1-year cognition, and the effect did not vary significantly with baseline hemodynamic impairment (interaction P=0.40) | [PMID 42747834](https://pubmed.ncbi.nlm.nih.gov/42747834/), abstract | Confirmed |
| cards-a-02 | `timeless` | Title “before planned EVT”, headline “with EVT” | “With or without EVT”; “most with EVT” (77.3% had it; the trial did not require it) | [PMID 38329148](https://pubmed.ncbi.nlm.nih.gov/38329148/), abstract | Confirmed |
| cards-a-03 | `sammpris` | 2011 early report only (1-year events 20.0 vs 12.2%) | Final report added (median 32.4 months): primary endpoint 23 vs 15% (P=0.025), major hemorrhage 13 vs 4% | [PMID 24168957](https://pubmed.ncbi.nlm.nih.gov/24168957/), abstract | Confirmed |
| cards-a-04 | `tension` | Early result only | 12-month result: mRS shift still favored EVT (adjusted cOR 2.39; 1.47–3.90); lower mortality only in the treatment-received analysis (HR 0.70; 0.50–0.99) | [PMID 39074480](https://pubmed.ncbi.nlm.nih.gov/39074480/), abstract | Confirmed, reworded |
| cards-a-05 | `ecass-3` | Baseline imbalances and later analyses not stated | Imbalances favored alteplase; a 2020 reanalysis found no significant benefit; nine-trial pooling favored alteplase at 3–4.5 h (OR 1.26; 1.05–1.51) | [PMID 32430395](https://pubmed.ncbi.nlm.nih.gov/32430395/), full text (PMC7548536); [PMID 25106063](https://pubmed.ncbi.nlm.nih.gov/25106063/), abstract | Confirmed, reworded |
| cards-a-x1 | `laste` | Age ≥80: ASPECTS 3–5 (registry) | Age ≥80: ASPECTS 4–5 (published protocol; registry 3–5); open-label design stated | [PMID 37462028](https://pubmed.ncbi.nlm.nih.gov/37462028/), abstract | Added by verifier |
| cards-b-01 | `escape-na1` | Alteplase interaction “needs confirmation” | Not confirmed: ESCAPE-NEXT (850 patients, no prior thrombolysis) found no benefit (mRS 0–2 45 vs 46%; OR 0.97; 0.72–1.30) | [PMID 39955119](https://pubmed.ncbi.nlm.nih.gov/39955119/), abstract | Confirmed, reworded |
| cards-b-02 | `restart` | Recurrent ICH 4 vs 9% at a median 2 years only | Extended follow-up added (median 3.0 years): 8.2 vs 9.3% (HR 0.87; 0.49–1.55); the headline shows both | [PMID 34477823](https://pubmed.ncbi.nlm.nih.gov/34477823/), abstract | Confirmed, reworded |
| cards-b-03 | `respect` | Primary 2013 result not stated | 2013 intention-to-treat analysis was not significant (HR 0.49; 0.22–1.11), in the headline and the limits | [PMID 23514286](https://pubmed.ncbi.nlm.nih.gov/23514286/), abstract | Confirmed |
| cards-b-04, new-literature-02 | `oceanic-stroke` | LIBREXIA-STROKE completed, no results posted or published | 12,523 participants; missed its primary end point, superiority not established (sponsor announcement, December 2026; no figures published) | [NCT05702034](https://clinicaltrials.gov/study/NCT05702034), registry record; [sponsor announcement](https://www.businesswire.com/news/home/20261213297901/en/Update-on-Phase-3-LIBREXIA-Stroke-Trial), search extracts only | Registry facts confirmed; result added later from the announcement |
| cards-b-05 | `most` | “Adaptive design” only | Stopped early for futility (514 of a maximum 1,200); single-blind; IVT within 3 h at 57 US sites; 44% had EVT | [PMID 39231343](https://pubmed.ncbi.nlm.nih.gov/39231343/), full text (PMC11528349) | Confirmed |
| cards-b-06 | `tapis` | Alone as evidence for early antiplatelets after IVT | EAST added: aspirin plus clopidogrel within 6 h after IVT gave no benefit (mRS 0–1 89.7 vs 89.6%; 995 analyzed) | [PMID 40973702](https://pubmed.ncbi.nlm.nih.gov/40973702/), abstract | Confirmed |
| cards-b-07 | `hope-post-evt-bp` | Exclusions, baseline imbalance and serious adverse events missing | Exclusions listed; controls had more terminal ICA occlusions (13.3 vs 7.0%) and a higher NIHSS (17 vs 15); serious adverse events 15.8 vs 12.0% (not significant) | [PMID 42258192](https://pubmed.ncbi.nlm.nih.gov/42258192/), full text (PMC13247842) | Confirmed, reworded |
| cards-b-08 | `angel-tnk` | Selection criteria missing | ASPECTS ≥6 and perfusion mismatch; patients given IVT were excluded | [NCT05624190](https://clinicaltrials.gov/study/NCT05624190), registry record | Confirmed |
| cards-b-09 | `basis` | AHA 2021: “stenting not first-line, COR 3: Harm” | AHA 2021: “angioplasty and stenting not first-line, COR 3: Harm” | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription (item 57) | Confirmed |

#### Low findings

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| cards-a-07 | `defuse-3` | Headline gave a secondary outcome only | Headline leads with the primary outcome (mRS shift OR 2.77) | [PMID 29364767](https://pubmed.ncbi.nlm.nih.gov/29364767/), abstract | Confirmed |
| cards-a-08 | `baoche` | Mortality and design not stated | Mortality 31 vs 42% (aRR 0.75; 0.54–1.04); open-label; stopped early for superiority; registry eligibility added | [PMID 36239645](https://pubmed.ncbi.nlm.nih.gov/36239645/), abstract; [NCT02737189](https://clinicaltrials.gov/study/NCT02737189), registry record | Confirmed, reworded |
| cards-a-09 | `avert` | “2015 correction effects remain unverified” | The 2017 full report gave the same primary estimate; a nonrandomized dose–response analysis favored shorter, more frequent sessions | [PMID 28967376](https://pubmed.ncbi.nlm.nih.gov/28967376/) and [PMID 26888985](https://pubmed.ncbi.nlm.nih.gov/26888985/), abstracts | Confirmed |
| cards-a-10 | `treat-cad` | No pooled result | Pooled with CADISS: 1.4 vs 4.4% (OR 0.33; 0.08–1.05, not significant); fewer strokes, but 2 vs 0 bleeding events | [PMID 38739383](https://pubmed.ncbi.nlm.nih.gov/38739383/), abstract | Confirmed |
| cards-a-11 | `crest-2` | Blinding and access route not stated | Patients and physicians not blinded; stenting was transfemoral, TCAR not tested | [PMID 41269206](https://pubmed.ncbi.nlm.nih.gov/41269206/), full text (PMC13148431) | Confirmed, reworded |
| cards-a-12 | `elan`, `close`, `select2`, `attention`, `distal`, `escape-mevo`, `prestige-af`, `mind`, `switch`, `defuse-3` | Open-label design not stated | Open-label design stated on all ten, with the blinded outcome assessment where reported | [PMID 37222476](https://pubmed.ncbi.nlm.nih.gov/37222476/), abstract, and the other nine primary reports | Confirmed, reworded |
| cards-a-13 | `trace-iii` | Open-label design not stated | Open-label (blinded endpoint), single-country trial | [PMID 43237123](https://pubmed.ncbi.nlm.nih.gov/43237123/), abstract | Confirmed, reworded |
| cards-a-14 | `ninds-tpa` | 3-month result only | 12-month benefit in both parts combined (global OR 1.7; 1.2–2.3); mortality 24 vs 28% (P=0.29) | [PMID 10362821](https://pubmed.ncbi.nlm.nih.gov/10362821/), abstract | Confirmed |
| cards-a-15 | `crystal-af` | Detection to 12 months only | 36 months: 30.0 vs 3.0% | [PMID 26763225](https://pubmed.ncbi.nlm.nih.gov/26763225/), abstract | Confirmed |
| cards-a-16 | `vns-rehab` | 2-year gains “uncontrolled”, no size given | 7.5 points above baseline (5.8–9.2) in the 49 of 108 assessed; no control group | [PMID 42447422](https://pubmed.ncbi.nlm.nih.gov/42447422/), full text (PMC13382849) | Confirmed |
| cards-a-17 | `trace-2` | Source note silent on a correction | Note names the indexed correction (Lancet 2023;401:1078; text not accessible) | [PMID 37003696](https://pubmed.ncbi.nlm.nih.gov/37003696/), PubMed record, title only | Confirmed, reworded |
| cards-a-18 | `treat-stroke-to-target` | No French-cohort result | French cohort (median 5.3 years): 9.6 vs 12.9% (HR 0.74; 0.57–0.94) | [PMID 32078484](https://pubmed.ncbi.nlm.nih.gov/32078484/), abstract | Confirmed, reworded |
| cards-a-x2 | `laste` | No result for ASPECTS 0–2 | Post hoc in 181 patients: shift favored EVT; mortality 38.4 vs 59.6%; sICH 12.9 vs 4.5% (RR 2.85; 0.94–8.60) | [PMID 41979451](https://pubmed.ncbi.nlm.nih.gov/41979451/), abstract | Added by verifier |
| cards-a-x3 | `mild-mt` | Rescue EVT not mentioned | Registry allowed rescue EVT in the medical arm for an NIHSS rise ≥4 within 24 h | [NCT06179017](https://clinicaltrials.gov/study/NCT06179017), registry record | Added by verifier |
| cards-a-x4 | `crest-2` | Fragility not mentioned | Tipping point: stenting result loses significance with three more events in the stenting group or four fewer in the medical group | [PMID 41269206](https://pubmed.ncbi.nlm.nih.gov/41269206/), full text (PMC13148431) | Added by verifier |
| cards-a-x5 | `annexa-i`, `dawn`, `direct-mt` | Open-label design not stated | Open-label with blinded adjudication or outcome assessment | [PMID 28569123](https://pubmed.ncbi.nlm.nih.gov/28569123/) and [PMID 31663831](https://pubmed.ncbi.nlm.nih.gov/31663831/), abstracts; [NCT03661528](https://clinicaltrials.gov/study/NCT03661528), registry record | Added by verifier |
| cards-a-x6 | `point` | When the benefit occurred not stated | Benefit mainly in the first 21 days (HR 0.65; 0.50–0.85; days 22–90 HR 1.38; 0.81–2.35) | [PMID 31238700](https://pubmed.ncbi.nlm.nih.gov/31238700/), abstract | Added by verifier |
| cards-b-12 | `angel-tnk` | Other intra-arterial tenecteplase trials not named | POST-TNK (mRS 0–1 49.1 vs 44.1%) and BRETIS-TNK2 (mRS 0–2 40.0 vs 46.8%) were neutral; BRETIS-TNK2 had more in-hospital deaths (11.5 vs 5.3%) | [PMID 39804681](https://pubmed.ncbi.nlm.nih.gov/39804681/), abstract; [PMID 42995186](https://pubmed.ncbi.nlm.nih.gov/42995186/), full text (PMC13743779) | Confirmed, reworded |
| cards-b-13 | `noah-afnet6` | “Edoxaban versus placebo” | Double-dummy; placebo patients with an indication took aspirin 100 mg daily | [PMID 37956458](https://pubmed.ncbi.nlm.nih.gov/37956458/), full text (PMC10919916) | Confirmed |
| cards-b-14 | `noah-afnet6` | No pooled or prior-stroke result | Pooled with ARTESiA: ischemic stroke RR 0.68 (0.50–0.92), major bleeding RR 1.62 (1.05–2.50); prior-stroke subgroup marked hypothesis-generating | [PMID 37952187](https://pubmed.ncbi.nlm.nih.gov/37952187/) and [PMID 39190564](https://pubmed.ncbi.nlm.nih.gov/39190564/), abstracts | Confirmed |
| cards-b-15 | `cadiss` | 3-month result only | 1-year recurrent stroke 2.4% (6/250), not significantly different; pooled result with TREAT-CAD added | [PMID 30801621](https://pubmed.ncbi.nlm.nih.gov/30801621/) and [PMID 38739383](https://pubmed.ncbi.nlm.nih.gov/38739383/), abstracts | Confirmed, reworded |
| cards-b-16, topics-clinic-care-v7 | `clots-3` | No 6-month result | 6 months: better survival with IPC (HR 0.86; 0.73–0.99); disability not significantly different (aOR 0.98; 0.80–1.19) | [PMID 25453458](https://pubmed.ncbi.nlm.nih.gov/25453458/) and [PMID 26418530](https://pubmed.ncbi.nlm.nih.gov/26418530/), abstracts | Confirmed; Added by verifier |
| cards-b-17 | `atach-2` | ICH <60 cm³, GCS ≥5 | Supratentorial ICH with at least one SBP ≥180; renal events labeled post hoc | [PMID 27276234](https://pubmed.ncbi.nlm.nih.gov/27276234/), full text (PMC5345109) | Confirmed |
| cards-b-18 | `chance-3` | Population and gut or liver effects incomplete | Noncardioembolic stroke or TIA; diarrhea 1.7 vs 0.7%, abnormal liver function 0.3 vs 0.1% | [PMID 38925803](https://pubmed.ncbi.nlm.nih.gov/38925803/), full text (PMC11200154) | Confirmed |
| cards-b-19 | `focus` | “Less depression” without its later course | Over 12 months the difference in new depression was no longer significant | [PMID 30528472](https://pubmed.ncbi.nlm.nih.gov/30528472/), full text (PMC6336936) | Confirmed |
| cards-b-20 | `affinity` | No 12-month result | 12 months: mRS similar (cOR 0.93; 0.76–1.14); falls, fractures and seizures no longer differed significantly | [PMID 34015940](https://pubmed.ncbi.nlm.nih.gov/34015940/), abstract | Confirmed |
| cards-b-21 | `effects` | No 12-month result | 12 months: neither mRS (cOR 0.92; 0.76–1.10) nor depression differed significantly | [PMID 34465201](https://pubmed.ncbi.nlm.nih.gov/34465201/), abstract | Confirmed, reworded |
| cards-b-22 | `interact2` | No pooled result | INTERACT1–4 pooled (11,312 patients): mRS 3–6 OR 0.85 (0.78–0.91) | [PMID 40541207](https://pubmed.ncbi.nlm.nih.gov/40541207/), abstract | Confirmed |
| cards-b-23 | `fastest` | “No difference”; no event counts | “No significant difference” with the mRS levels; thromboembolism 15 of 328 vs 4 of 298 | [PMID 41653933](https://pubmed.ncbi.nlm.nih.gov/41653933/), abstract | Confirmed |
| cards-b-24 | `earlydrain` | Design and adherence not stated | Open-label, blinded assessment; 75.7% drained as specified; other outcomes exploratory | [PMID 37330974](https://pubmed.ncbi.nlm.nih.gov/37330974/), full text (PMC10277935) | Confirmed |
| cards-b-25 | `embolise` | Noninferior, margin not given | Difference 2.1 points (−4.8 to 8.9), noninferior at a 15-point margin | [PMID 39565988](https://pubmed.ncbi.nlm.nih.gov/39565988/), abstract | Confirmed |
| cards-b-26 | `basis` | No ICH rate | Symptomatic ICH 1.2 vs 0.4% | [PMID 39235816](https://pubmed.ncbi.nlm.nih.gov/39235816/), abstract | Confirmed |
| cards-b-27 | `basis` | Composite not broken down | Beyond 30 days: revascularization 1.2 vs 8.3%, territory stroke 0.4 vs 7.5% | [PMID 39235816](https://pubmed.ncbi.nlm.nih.gov/39235816/), abstract | Confirmed, reworded |
| cards-b-28 | `stem` | Deaths to 180 days only | Registry: deaths through 1 year 13 of 144 vs 12 of 166, by treatment received | [NCT04410146](https://clinicaltrials.gov/study/NCT04410146), registry record | Confirmed |
| cards-b-29, cards-b-30, cards-b-31, cards-b-32, cards-b-33, cards-b-34 | `tempo-2`, `fastest`, `most`, `charm`, `basis`, `reduce` | Source notes silent on corrections | Each note names the indexed correction and says its text could not be read | PubMed records [PMID 38879259](https://pubmed.ncbi.nlm.nih.gov/38879259/), [PMID 42314714](https://pubmed.ncbi.nlm.nih.gov/42314714/), [PMID 41082210](https://pubmed.ncbi.nlm.nih.gov/41082210/), [PMID 39706639](https://pubmed.ncbi.nlm.nih.gov/39706639/), [PMID 39602302](https://pubmed.ncbi.nlm.nih.gov/39602302/), [PMID 40354164](https://pubmed.ncbi.nlm.nih.gov/40354164/), [PMID 32040904](https://pubmed.ncbi.nlm.nih.gov/32040904/); titles only | Confirmed |
| cards-b-35 | `reduce` | Five-year letter not mentioned | Five-year letter listed; its figures are not verified | [PMID 33704944](https://pubmed.ncbi.nlm.nih.gov/33704944/), PubMed record, title only | Confirmed |
| cards-b-36 | `most` | EVT cohort only | IVT-only cohort (260): no better outcome; mortality 14.3% argatroban, 11.4% eptifibatide, 3.4% placebo | [PMID 41071964](https://pubmed.ncbi.nlm.nih.gov/41071964/), abstract | Confirmed |
| cards-b-37 | `tempo-2` | No result by age | Age >80 (208 patients, post hoc): worse with tenecteplase (mRS 0–1 46.2 vs 59.8%; aRR 0.83; 0.72–0.97) | [PMID 41980227](https://pubmed.ncbi.nlm.nih.gov/41980227/), abstract | Confirmed |
| cards-b-38 | `thales` | Disability “did not differ significantly” | Exploratory: disabling stroke or death 4.0 vs 4.7% (HR 0.83; 0.69–0.99) | [PMID 33159526](https://pubmed.ncbi.nlm.nih.gov/33159526/), full text (PMC7648910) | Confirmed |
| cards-b-39 | `qasc` | 90-day mortality only | Median 4.1 years: mortality significantly lower only after adjustment (HR 0.77; 0.59–0.99; unadjusted 0.79; 0.58–1.07) | [PMID 28389609](https://pubmed.ncbi.nlm.nih.gov/28389609/), abstract | Confirmed |
| cards-b-x2 | `src/reference/study-sources.json` | 44 notes said “outcomes not reviewed here” for papers that have a study card | Notes corrected; most say “summarized in its study card” | Site text | Added by verifier |
| cards-b-x3 | `study-source-charm`, `study-source-reduce` | Notes silent on a correction | Standard correction notice added | [PMID 39706639](https://pubmed.ncbi.nlm.nih.gov/39706639/), [PMID 32040904](https://pubmed.ncbi.nlm.nih.gov/32040904/); PubMed records, titles only | Added by verifier |

### 2.6 Recommendations and superseded guidelines

Findings from the two guideline audits that share a row with a topic finding, or that concern ICH, are in tables 2.1 to 2.4.

#### Acute cards

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| recommendations-10 | `inpatient-care` | “Oxygen only for hypoxia” | Oxygen for hypoxia, SpO2 >94% (COR 1); without hypoxia no benefit if ineligible for EVT; hyperoxia before EVT may be reasonable in selected patients (2b) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| recommendations-20 | `retinal-ischemia` | Arteritis “needs its own pathway” | When to suspect it and what to do: steroids at once; stroke or TIA from giant cell arteritis, high-dose oral glucocorticoids (AHA 2021, COR 1) | [PMID 33677974](https://pubmed.ncbi.nlm.nih.gov/33677974/) and [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcriptions | Confirmed, reworded |
| recommendations-32 | `acute-bp`, `code-stroke-activation` | Prehospital nitroglycerin not mentioned | No prehospital nitroglycerin patch (AHA 2026, COR 3: Harm) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| recommendations-09 | `code-stroke-activation` | Direct transport 2b “where local systems are not well coordinated” | Both conditions given: poor coordination and no local hospital proficient in thrombolysis and transfer | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| recommendations-11 | `medium-distal-evt` | “Routine EVT not recommended” under COR 3 | “EVT not recommended” (AHA 2026, COR 3: No Benefit) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| recommendations-27 | `medium-distal-evt` | SVIN 2026 M2 rating missing | SVIN 2026 by site, with the M2 rating (COR 3: No Benefit, LOE A) | [PMID 42404835](https://pubmed.ncbi.nlm.nih.gov/42404835/), full text | Confirmed |
| recommendations-x2 | `minor-stroke-antiplatelets` | IV aspirin with IVT not mentioned | IV aspirin with IVT or within 90 min of its start: COR 3: Harm | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Added by verifier |

#### Vascular and prevention cards

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| superseded-guidelines-24 | `fibromuscular-dysplasia` | One corrigendum listed | Second corrigendum (2021) listed; its text was not read | [PMID 34318722](https://pubmed.ncbi.nlm.nih.gov/34318722/), PubMed record, title only | Confirmed |
| superseded-guidelines-25, superseded-guidelines-26 | `af-prevention`, `left-atrial-appendage-closure`, `scai-hrs-laao-2025` | Corrections not named | Notes name corrections 40622753 and 42790981 as not reconciled | [PMID 40622753](https://pubmed.ncbi.nlm.nih.gov/40622753/), PubMed record, title only | Confirmed |
| superseded-guidelines-27, recommendations-40 | `brain-death`, `af-prevention` | Corrections not named | Note names the 2024 correction (38175986), text not readable | [PMID 38175986](https://pubmed.ncbi.nlm.nih.gov/38175986/), PubMed record, title only | Confirmed |

#### Clinic and hospital cards

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| recommendations-24 | `stroke-workup` | “Not empiric anticoagulation”, no grade | DOACs and ticagrelor: COR 3: No Benefit (AHA 2021) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription | Confirmed, reworded |
| recommendations-36 | `stroke-workup` | Arch atheroma and vertebral stenosis missing | Antiplatelet and LDL <70; intensive medical therapy; stenting not well established (AHA 2021) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription | Confirmed, reworded |
| recommendations-25 | `pfo` | Shared decision and drugs after closure missing | Decide with a cardiologist and a neurologist (COR 1); DAPT 1–6 months, then one antiplatelet ≥5 years (ESO 2024 consensus) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/) and [PMID 38752755](https://pubmed.ncbi.nlm.nih.gov/38752755/), archived transcriptions | Confirmed |
| recommendations-23 | `sicas` | Base treatment missing | 50–99% stenosis: aspirin 325 mg/d rather than warfarin (AHA 2021, COR 1) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription | Confirmed |
| recommendations-31 | `carotid` | Emergency endarterectomy not covered | Not within 48 h for acute stroke without intracranial occlusion (AHA 2026, COR 3: No Benefit) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| superseded-guidelines-21, superseded-guidelines-x2 | `perioperative-stroke` | 2026 AHA/ACC edition not mentioned | Listed as published September 28, 2026 and not reviewed; an unread correction to the 2024 edition is named | [PMID 42804570](https://pubmed.ncbi.nlm.nih.gov/42804570/), abstract | Confirmed; Added by verifier |

#### Notes, records and source lists

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| superseded-guidelines-31 | `eso-anticoagulant-reversal-ich-2019`, `eso-esmint-mechanical-thrombectomy-2019`, `eso-ivt-2021` | “Interpret with newer evidence” | Each note names the newer ESO document | [PMID 35300256](https://pubmed.ncbi.nlm.nih.gov/35300256/) and [PMID 37021186](https://pubmed.ncbi.nlm.nih.gov/37021186/), abstracts; [PMID 38752743](https://pubmed.ncbi.nlm.nih.gov/38752743/) and [PMID 40401775](https://pubmed.ncbi.nlm.nih.gov/40401775/), PubMed records | Confirmed |
| superseded-guidelines-35 | `aha-clinical-performance-measures-2021`, `aha-standards-postacute-rehabilitation-2025` | Notes silent on the 2026 rehabilitation guideline | Notes say that both build on the 2016 guideline, replaced by the 2026 one | [PMID 42657476](https://pubmed.ncbi.nlm.nih.gov/42657476/), abstract | Confirmed |
| recommendations-42 | `ais-2026`, `cvt-2024`, `sah-2023`, `secondary-prevention-2021`, `tia-ed-2023` | Recommendation text “quoted in the topic cards” | “Closely rendered, not verbatim” | Site text | Confirmed, reworded |

### 2.7 Trials

All 24 registry records were read on 2026-12-25. No overall status changed. Local study statuses were not touched.

#### Screening rules

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| trials-registry-02 | `TESTED` | Used the current NIHSS (“NIHSS < 6”) | Uses the NIHSS at presentation; the current Encounter score does not supply it | [NCT05911568](https://clinicaltrials.gov/study/NCT05911568), registry record | Confirmed |
| trials-registry-03 | `src/evidence/screener-eval.js` | Recorded pregnancy, incarceration, mRS 5 or terminal illness did not exclude CLARITY, ASPIRE, SATURN or STEP | A recorded fact excludes each study whose record names it; an unanswered item stays “to confirm” | [NCT07174414](https://clinicaltrials.gov/study/NCT07174414), [NCT03907046](https://clinicaltrials.gov/study/NCT03907046), [NCT03936361](https://clinicaltrials.gov/study/NCT03936361), [NCT06289985](https://clinicaltrials.gov/study/NCT06289985); registry records | Confirmed |
| trials-registry-12 | `TESTED` | Asked to confirm presentation within 24 h even at 2 h from LKW | Met while the LKW is ≤24 h ago; a recorded “No” excludes when the LKW is unknown or older | [NCT05911568](https://clinicaltrials.gov/study/NCT05911568), registry record | Confirmed |
| trials-registry-13 | `INTERCEPT` | 30–180 days on an anticoagulant read as unknown | Third timing branch (within 52 weeks), accepted range unchanged | [NCT05723926](https://clinicaltrials.gov/study/NCT05723926), registry record | Confirmed, reworded |
| trials-registry-08 | `MINUTE` | A confirmation line repeated causes already answered | Line removed | [NCT07260916](https://clinicaltrials.gov/study/NCT07260916), registry record | Confirmed |
| trials-registry-x1 | `SATURN` | “ICH score > 3”, timing not stated | “On presentation” | [NCT03936361](https://clinicaltrials.gov/study/NCT03936361), registry record | Added by verifier |

#### Profiles

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| trials-registry-01 | `STEP`, `MINUTE`, `INTERCEPT`, `ReMEDy2`, `ROXI-INCLINE` | Registry last read 2026-12-10 | All 24 records read 2026-12-25, no status changed; new last-update dates for these five | All 24 registry records; exact-day index queries | Confirmed |
| trials-registry-04 | `ASPIRE` | 15 registry exclusions shown as three lines | Exclusions listed with their limits (creatinine, Child-Pugh, hemoglobin, platelets, SBP) | [NCT03907046](https://clinicaltrials.gov/study/NCT03907046), registry record | Confirmed, reworded |
| trials-registry-05 | `MINUTE` | “≤ 16 hours” | “≤ 16 hours; randomize ≤ 2 hours from arrival” | [NCT07260916](https://clinicaltrials.gov/study/NCT07260916), registry record | Confirmed |
| trials-registry-06 | `VERIFY` | Silent on ICH | Note: the record mentions ICH, but its criteria require ischemia; the screen follows the criteria | [NCT05338697](https://clinicaltrials.gov/study/NCT05338697), registry record | Confirmed |
| trials-registry-07 | `SATURN` | Two exclusions missing, two not in the confirm list | Noncompliance, concurrent protocol and statin contraindication added | [NCT03936361](https://clinicaltrials.gov/study/NCT03936361), registry record | Confirmed |
| trials-registry-14 | `PICASSO` | Note reported a conflict in the arms | 1:1 stenting or not; antiplatelet route follows site care | [NCT05611242](https://clinicaltrials.gov/study/NCT05611242), registry record | Confirmed |
| trials-registry-15 | `STEP` | Thrombectomy contraindication not shown | Shown | [NCT06289985](https://clinicaltrials.gov/study/NCT06289985), registry record | Confirmed |
| trials-registry-16 | `ReMEDy2` | Four criteria shortened | Occlusion sites, PCA stroke, angioedema and enzyme wording completed | [NCT05065216](https://clinicaltrials.gov/study/NCT05065216), registry record | Confirmed |
| trials-registry-17 | `ORION` | JX10 not explained; “recent” surgery | JX10 is a thrombolytic; the registry gives no time limit | [NCT06990867](https://clinicaltrials.gov/study/NCT06990867), registry record | Confirmed |
| trials-registry-18 | `MR-PICS` | Five exclusions shown | Six lines added, pregnancy included | [NCT06506279](https://clinicaltrials.gov/study/NCT06506279), registry record | Confirmed |
| trials-registry-19 | `VERIFY` | “Dense sensory loss of NIHSS=2” | “NIHSS sensory item = 2” on the paretic side; bilateral stroke clarified | [NCT05338697](https://clinicaltrials.gov/study/NCT05338697), registry record | Confirmed |
| trials-registry-20 | `ESTER-DOAC`, `EVEREST` | Any LMWH; INR and PTT limits without context | Therapeutic LMWH; limits apply on anticoagulants | [NCT07621796](https://clinicaltrials.gov/study/NCT07621796), [NCT07356284](https://clinicaltrials.gov/study/NCT07356284); registry records | Confirmed |
| trials-registry-21 | `BLOCK-SAH`, `HARNESS`, `ROXI-INCLINE` | Exclusions, crossover design and minimum age missing | Added | [NCT06008795](https://clinicaltrials.gov/study/NCT06008795), [NCT05591196](https://clinicaltrials.gov/study/NCT05591196), [NCT07430956](https://clinicaltrials.gov/study/NCT07430956); registry records | Confirmed |
| trials-registry-22 | `INTERCEPT` | Imaging and carotid criteria incomplete | Carotid diameter, depth and stenosis limits stated | [NCT05723926](https://clinicaltrials.gov/study/NCT05723926), registry record | Confirmed |
| trials-registry-23 | `REACT-AF` | “Willing to stop” the DOAC; three exclusions missing | Willing to stay on it and able to stop it; kidney disease, flutter and bleeding risk added | [NCT05836987](https://clinicaltrials.gov/study/NCT05836987), registry record | Confirmed, reworded |
| trials-registry-24 | `SCOUTS-3`, `TELE-REHAB-2` | 6 of 12 and 6 of 18 exclusions shown | Eight lines added | [NCT06722755](https://clinicaltrials.gov/study/NCT06722755), [NCT06682429](https://clinicaltrials.gov/study/NCT06682429); registry records | Confirmed |
| trials-registry-x2 | `VERIFY`, `PICASSO` | Follow-up and study-procedure limits missing | Added | [NCT05338697](https://clinicaltrials.gov/study/NCT05338697), [NCT05611242](https://clinicaltrials.gov/study/NCT05611242); registry records | Added by verifier |
| trials-registry-11 | `DISCOVERY` | Notes described the old catalog | Not modeled in the screener; aSAH is not screened | [NCT04916210](https://clinicaltrials.gov/study/NCT04916210), registry record | Confirmed, reworded |

#### Interface text and tools

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| trials-registry-09 | `src/components/TrialScreener.jsx` | “Criteria-table reference only” for five profiles that are in no table | “Reference only (not screened)” | Site text | Confirmed |
| trials-registry-10 | `src/components/EligibilityTables.jsx` | Intro promised every recruiting profile | Intro says which profiles are in Database only | Site text | Confirmed |
| trials-registry-26 | `scripts/watch/registry-diff.mjs` | Weekly check left out the four local studies | They are listed for a manual recheck with the study team | Site text | Confirmed, reworded |

### 2.8 Calculators and Encounter statements

“Site check” marks a row about the site’s own logic. The point was reproduced by running 7.15.3 with synthetic cases.

#### Calculators

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| calculators-01 | `src/clinical/nihss-items.js` | NIHSS 11: extinction not mentioned, so the total could be 1–2 points low | Extinction in one modality (1); in more than one (2) | [PMID 34879861](https://pubmed.ncbi.nlm.nih.gov/34879861/), full text | Confirmed, reworded |
| calculators-14 | `src/clinical/nihss-items.js` | NIHSS 3, score 3: “Bilateral hemianopia” | “Bilateral hemianopia, or blind from any cause (3)” | [PMID 34879861](https://pubmed.ncbi.nlm.nih.gov/34879861/), full text | Confirmed, reworded |
| calculators-v2 | `src/clinical/nihss-items.js` | NIHSS 2, score 2: “Forced deviation” | “Forced deviation or total gaze palsy (2)” | [PMID 33131321](https://pubmed.ncbi.nlm.nih.gov/33131321/), full text | Added by verifier |
| calculators-02 | `src/supplementary-calculators-extra.js` | Apixaban with the interaction answered Yes: 2.5 mg, clarithromycin not excepted | “Does not apply to clarithromycin” | [PMID 31030414](https://pubmed.ncbi.nlm.nih.gov/31030414/), full text | Confirmed |
| calculators-07 | `src/supplementary-calculators-extra.js` | Dabigatran, CrCl exactly 30 with interaction: contradictory text | CrCl 30–50 text for that case | [PMID 38043043](https://pubmed.ncbi.nlm.nih.gov/38043043/), full text | Confirmed |
| calculators-08 | `src/supplementary-calculators-extra.js` | Rivaroxaban and edoxaban ignored the interaction answer silently | Result says what the answer means for each drug | [PMID 38043043](https://pubmed.ncbi.nlm.nih.gov/38043043/), full text | Confirmed, reworded |
| calculators-16 | `src/supplementary-calculator-definitions.js` | Enzyme inducers, liver disease and exceptions missing | Limits rewritten; the question says that inducers are not checked | [PMID 38043043](https://pubmed.ncbi.nlm.nih.gov/38043043/), full text | Confirmed, reworded |
| calculators-17 | `src/supplementary-calculator-definitions.js`, `src/Encounter.jsx` | Adjusted-weight CrCl shown without saying which to use | “DOAC doses use actual weight” | [PMID 38043043](https://pubmed.ncbi.nlm.nih.gov/38043043/), full text | Confirmed |
| calculators-03 | `src/calculators-extended.js`, `src/Encounter.jsx` | DAPT screen without class or level | Class and level with every regimen, and what follows day 21 | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| calculators-05 | `src/supplementary-calculators-extra.js`, `src/supplementary-calculator-definitions.js` | Archive numbers (“ais-2026-114”) in results | The guideline’s own numbers (for example Table 25, recommendation 1) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| calculators-06 | `src/calculator-utilities.js` | Copied Heidelberg result ended in two periods | One period | Code run | Confirmed |
| calculators-09 | `src/supplementary-calculator-definitions.js` | SITS-MOST: PH2 and ≥4 points within 24 h | Scan at 22–36 h or earlier if clinically indicated; change from baseline or the lowest score; or death | [PMID 26608637](https://pubmed.ncbi.nlm.nih.gov/26608637/), full text | Confirmed, reworded |
| calculators-10 | `src/supplementary-calculator-definitions.js` | Canadian TIA cohort “patients” | “Patients with TIA or minor stroke” | [PMID 33541890](https://pubmed.ncbi.nlm.nih.gov/33541890/), full text | Confirmed |
| calculators-11 | `src/supplementary-calculator-definitions.js` | HAS-BLED alcohol “≥8 drinks/week” | “≥8 units/week”, source named | [PMID 38043043](https://pubmed.ncbi.nlm.nih.gov/38043043/), full text (PMC11104284); the 2010 paper was not opened | Confirmed, reworded |
| calculators-13 | `src/supplementary-calculator-definitions.js` | CHA₂DS₂-VA: “Prior ischemic stroke” | “Prior stroke, TIA or arterial thromboembolism” | [PMID 39716733](https://pubmed.ncbi.nlm.nih.gov/39716733/), full text | Confirmed |
| calculators-v1 | `src/supplementary-calculator-definitions.js` | mTICI 2b wording without its source | Zaidat 2013 cited for “more than half” | [PMID 23920012](https://pubmed.ncbi.nlm.nih.gov/23920012/) (Zaidat 2013, PMC4160883) and [PMID 23390038](https://pubmed.ncbi.nlm.nih.gov/23390038/) (Goyal 2014), full texts | Added by verifier |
| calculators-12 | `src/supplementary-calculator-definitions.js` | Modified Fisher IVH item | Item unchanged; limits add that some reports count IVH only when both lateral ventricles hold blood | [PMID 26330064](https://pubmed.ncbi.nlm.nih.gov/26330064/), full text; the original table was not opened | Not verified in audit |

#### Encounter: case bar and time

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| encounter-01 | `src/components/CaseBar.jsx` | After a dose was given, the bar showed a ±10 kg range | Shows the recorded dose | Site check | Confirmed |
| encounter-03 | `src/components/CaseBar.jsx` | No flag at any BP more than 24 h after EVT | At or above 220/120: asks for the current BP goal, names no target | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| encounter-04 | `src/components/CaseBar.jsx` | Upper limits only | ICH with SBP <130: stop active lowering; SBP <140 within 72 h of successful EVT: avoid active lowering (COR 3: Harm) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription; [PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/), AHA slide sets | Confirmed, reworded |
| encounter-05 | `src/components/CaseBar.jsx` | “Not below 185/110 (pre-IVT)” 50 h after onset | Ends when no reperfusion option is open; kept while recognition, sleep midpoint or a proximal occlusion leaves one open | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| encounter-06, encounter-10 | `src/components/CaseBar.jsx`, `src/Encounter.jsx` | A dose was shown with an unusable time, after 4.5 h or when IVT was “Not recommended” | Dose held with the reason; the dose card says “arithmetic only” | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| encounter-12, encounter-18 | `src/components/CaseBar.jsx` | “24 h checks done”; dose time without a date | “24 h schedule ended”; the date is shown for another day | Site check | Confirmed |
| encounter-28 | `src/components/CaseBar.jsx` | Glucose 50–59 mg/dL raised nothing | “Treat hypoglycemia”; COR 1 only in ischemic stroke | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| encounter-34, encounter-37 | `src/Encounter.jsx` | Countdown text and 4.5 h announcement after it no longer applied | Shown only during a countdown; not announced after IVT | Site check | Confirmed |
| encounter-33 | `src/encounter-clinical-review.js` | At 4 h 31 min: 4.5 h “from LKW is outside the standard 4.5 h window” | Hours rounded up (4.6 h) | Site check | Confirmed |

#### Encounter: screens and safety list

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| encounter-27, superseded-guidelines-19, recommendations-18 | `src/clinical/safety-items.js`, `acute-reperfusion` | DOAC rule cited AHA/ASA 2019 | “Local rule”; AHA/ASA 2026 classes DOAC use within 48 h as a relative contraindication | [PMID 43168464](https://pubmed.ncbi.nlm.nih.gov/43168464/), abstract; [PMID 43058480](https://pubmed.ncbi.nlm.nih.gov/43058480/), full text; the guideline’s own table was not read | Confirmed, reworded |
| encounter-53, recommendations-x3 | `src/encounter-clinical-review.js` | LVO with NIHSS <6: “benefit is uncertain” | No AHA/ASA 2026 recommendation; MILD-MT favored EVT (mRS 0–1 69.4 vs 50.0%; serious procedural complications 13.2%) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription; [PMID 42929671](https://pubmed.ncbi.nlm.nih.gov/42929671/), abstract | Confirmed; Added by verifier |
| encounter-17 | `src/encounter-clinical-review.js` | M2: later trial missing | ORIENTAL-MeVO added (mRS 0–2 58.6% with EVT vs 46.6% without, sICH 4.7 vs 2.2%); grades unchanged | [PMID 42127389](https://pubmed.ncbi.nlm.nih.gov/42127389/), abstract | Confirmed, reworded |
| encounter-16 | `src/encounter-clinical-review.js` | Distal MCA, ACA, PCA: no grade | COR 3: No Benefit (LOE A); SVIN 2026 named | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription; [PMID 42404835](https://pubmed.ncbi.nlm.nih.gov/42404835/), full text | Confirmed, reworded |
| encounter-15 | `src/encounter-clinical-review.js` | Recorded mass effect ignored | Outside the COR 1 or 2a criteria; individual review | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| encounter-v03 | `src/encounter-clinical-review.js` | Late IVT screen silent on EVT | Graded only for patients ineligible for EVT (COR 2a) | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Added by verifier |
| encounter-25, encounter-24 | `src/encounter-clinical-review.js`, `src/clinical/wake-up-documentation.js` | Age >80, NIHSS >25 or mRS >1 read as “incomplete” or “met” | Names the trial limit; AHA/ASA 2026 sets none, so individualize | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| encounter-26 | `src/encounter-clinical-review.js` | 3 days after LKW: “A complete imaging-selected, drug-specific pathway is required” | “More than 24 h from LKW: outside every AHA/ASA 2026 IVT window unless …” | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| encounter-45, encounter-v02 | `src/encounter-clinical-review.js` | “No occlusion explicitly documented”; more data requested | “Recorded as showing no occlusion … no EVT target”, tested first | Site check | Confirmed; Added by verifier |
| encounter-42, encounter-v06 | `src/encounter-clinical-review.js` | Asked for BP “or” glucose, or a complete NIHSS already entered | Names only what is open | Site check | Confirmed, reworded; Added by verifier |
| encounter-08, encounter-v01 | `src/encounter-clinical-review.js`, `src/clinical/safety-prefill.js` | Argatroban, lecanemab and others not recognized; “No” filled in beside a second anticoagulant | Recognized; “No” is not filled in | Site check | Confirmed, reworded; Added by verifier |
| encounter-14 | `src/encounter-clinical-review.js` | INR or DOAC line blamed the checklist | Says that the anticoagulant assessment is open | Site check | Confirmed, reworded |
| encounter-11, encounter-v04 | `src/Encounter.jsx`, `src/encounter-clinical-review.js` | “All items answered” beside contradicted answers | Contradictions counted; ASPECTS ≤5 and mRS ≥2 checked against “No” | Site check | Confirmed, reworded; Added by verifier |
| encounter-35 | `src/encounter-clinical-review.js` | Platelets 80: “exceeds” the thresholds | Says that the value needs review against the thresholds; unclear units named | Site check | Confirmed, reworded |
| encounter-50 | `src/encounter-clinical-review.js` | Pregnancy or postpartum context beside “No” | Asks for days since delivery and obstetric input | Site check | Confirmed |
| encounter-13, encounter-v05 | `src/Encounter.jsx` | Pre-treatment screens after treatment | “No longer applies” | Site check | Confirmed, reworded; Added by verifier |
| encounter-29 | `src/Encounter.jsx` | Red DAPT conflict without a conflict | Neutral note | Site check | Confirmed |
| encounter-v07 | `src/Encounter.jsx` | Bleeding instruction vanished once angioedema was recorded | Both stay visible | [PMID 29097489](https://pubmed.ncbi.nlm.nih.gov/29097489/), abstract | Added by verifier |
| encounter-44 | `src/calculators-extended.js` | Time since LKW shown as 5:30, like a clock time | Shown as 5 h 30 min ago | Site check | Confirmed |
| encounter-38 | `src/components/AcuteTrialPrompt.jsx` | “Time-critical studies” with a 30-day window | The line no longer says “time-critical”; it lists the studies not ruled out so far, with their enrollment windows | Site check | Confirmed |

#### Encounter: notes

| Finding | Record | 7.15.3 said | Now says | Source and what was read | Verdict |
|---|---|---|---|---|---|
| encounter-07 | `src/workspace-state.js` | CT or CTA before LKW printed without a mark | Marked “precedes LKW” | Site check | Confirmed |
| encounter-09 | `src/workspace-state.js`, `src/clinical/administered-dose.js` | A recorded dose far from the calculated one passed | Flagged when more than 10% off | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| encounter-21 | `src/workspace-state.js` | Sleep midpoint missing from the note | Printed | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| encounter-22 | `src/documentation-output.js`, `src/workspace-state.js` | Handoff left out the course, medications and risk factors | Included | Site check | Confirmed |
| encounter-30, encounter-51 | `src/workspace-state.js` | 90-day follow-up note: “reconcile” and the old check schedule | “From the index stroke”; schedule left out | Site check | Confirmed, reworded |
| encounter-36 | `src/workspace-state.js` | At 120 kg: 25 mg by 0.25 mg/kg, maximum not named | Names the maximum | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed |
| encounter-39, encounter-40, encounter-41 | `src/workspace-state.js` | Reminder ignored recorded AF; stray punctuation | Corrected | Site check | Confirmed, reworded |
| encounter-43, encounter-49 | `src/Encounter.jsx` | IVT late, before LKW or before the CT raised no item | Listed as open items | [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription | Confirmed, reworded |
| encounter-47, encounter-48 | `src/workspace-state.js`, `src/Encounter.jsx` | Location or CT entries that contradict the ICH diagnosis passed | Marked “reconcile” | Site check | Confirmed |

### 2.9 Changes without a finding id

These facts were added while the findings were applied or reviewed.

| Record | Change | Source and what was read |
|---|---|---|
| `af-timing` | No DOAC in the first 24 h after IVT (ESO 2021, strong, low certainty); in ELAN, an early start with a parenchymal hematoma was followed by more poor outcomes (+25.1 points; 0.2–50.0) | [PMID 33817340](https://pubmed.ncbi.nlm.nih.gov/33817340/), archived transcription; [PMID 38753452](https://pubmed.ncbi.nlm.nih.gov/38753452/), abstract; [PMID 40494580](https://pubmed.ncbi.nlm.nih.gov/40494580/), full text (PMC12152450) |
| `inpatient-care` | Early aspirin: 160–300 mg daily, about 13 fewer dead or dependent per 1,000 treated (OR 0.95; 0.91–0.99); in AF, no routine aspirin added to an anticoagulant (AHA 2026, COR 3: Harm) | [PMID 35028933](https://pubmed.ncbi.nlm.nih.gov/35028933/), abstract; [PMID 41582814](https://pubmed.ncbi.nlm.nih.gov/41582814/), archived transcription |
| `extended-window-ivt` | Trial mismatch limits: EXTEND core <70 mL, ratio >1.2, mismatch >10 mL; TRACE-III core <70 mL, ratio ≥1.8, mismatch ≥15 mL | [PMID 34786868](https://pubmed.ncbi.nlm.nih.gov/34786868/), full text (PMC8673699); [PMID 37247876](https://pubmed.ncbi.nlm.nih.gov/37247876/), full text (PMC10956103) |
| `minor-stroke-antiplatelets` | Table of drug pair, load, duration and class; first seen later: start within 7 days (AHA 2021, COR 1) | Trial abstracts; [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription |
| `tia-evaluation` | ABCD² <4 without symptomatic stenosis: aspirin or clopidogrel alone, started within 12–24 h (AHA 2023) | [PMID 36655570](https://pubmed.ncbi.nlm.nih.gov/36655570/), archived transcription |
| `primary-prevention` | SBP <120 is encouraged if the 10-year PREVENT risk is ≥7.5% (AHA/ACC 2025, COR 1) | [PMID 40811516](https://pubmed.ncbi.nlm.nih.gov/40811516/), archived transcription |
| `inherited-arteriopathy` | Fabry disease: the value of specific therapy for preventing recurrent stroke is uncertain (AHA 2021, 2b) | [PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/), archived transcription |
| `lipid-management` | Enlicitide: approved in the US in July 2026 to lower LDL-C; whether it prevents stroke or MI is not yet known | [FDA list of 2026 approvals](https://www.fda.gov/drugs/novel-drug-approvals-fda/novel-drug-approvals-2026), read; label not read; [PMID 43167180](https://pubmed.ncbi.nlm.nih.gov/43167180/), abstract |
| `left-atrial-appendage-closure` | New card: the closure evidence moved here from the AF card, without new sources beyond those in table 2.3 | Site text |
| `motor-recovery`, `rehab-access`, `poststroke-primary-care` | Points from AHA’s summary of the 2026 rehabilitation guideline for physical therapists, without classes or levels | [AHA summary](https://professional.heart.org/en/-/media/PHD-Files-2/Science-News/2/2026/Top-Take-Home-Messages-Stroke-Rehab-Physical-Therapists.pdf), three pages read |
| `pediatric-stroke` | Arteriopathy and heart disease were found in 53% and 31% of 676 children | [PMID 21280083](https://pubmed.ncbi.nlm.nih.gov/21280083/), abstract |
| `stroke-program-quality` | Two registry associations with shorter door-to-puncture time replace general questions | [PMID 41111412](https://pubmed.ncbi.nlm.nih.gov/41111412/), full text (PMC12616356) |
| `crest-2` | Absolute differences added: stenting 3.2 points (0.6–5.9), endarterectomy 1.6 points (−1.1 to 4.3) | [PMID 41269206](https://pubmed.ncbi.nlm.nih.gov/41269206/), full text (PMC13148431) |
| `trace-iii` | Wake-up versus witnessed onset: no significant difference in effect (interaction P=0.76), not significant in either subgroup alone | [PMID 43237123](https://pubmed.ncbi.nlm.nih.gov/43237123/), abstract |
| `arcadia` | Fewer intracranial hemorrhages with apixaban are reported with their small numbers and “do not establish a safety advantage” | [PMID 41741942](https://pubmed.ncbi.nlm.nih.gov/41741942/), full text (PMC13757971) |
| `ecst-2`, `sahara`, `ia-cooled-saline-2026` | Wording such as “no difference” or “no benefit” was replaced by “not significant” where the interval is wide | [PMID 40252662](https://pubmed.ncbi.nlm.nih.gov/40252662/) and [PMID 39655786](https://pubmed.ncbi.nlm.nih.gov/39655786/), abstracts; [FOCUS](https://doi.org/10.1001/jama.2026.23967), abstract |

### 2.10 Corrections from the second review of the Encounter

| Where | What was wrong in the new code or in 7.15.3 | Now |
|---|---|---|
| Safety list | “Mark unanswered as No” also answered the anticoagulant items when the medication record named an agent that the exposure entry does not cover | Those items stay open |
| Sleep midpoint | A midpoint before the LKW or after waking (2:30 PM typed for 2:30 AM) could open the 9 h perfusion window | A caution under the LKW; the dose is held (“check time”) and notes mark the time |
| Wake-up stroke outside the WAKE-UP population | The population sentence hid a BP, glucose or anticoagulant problem | The problem is named first |
| Unknown onset with a BP or glucose to correct | Read as if BP were the only obstacle | Adds that the MRI or perfusion pathway is also needed |
| Perfusion-selected IVT, unknown LKW | No mention of the EVT condition | Only for patients ineligible for EVT (AHA/ASA 2026, COR 2a, B-R) |
| MRI screen met, pre-stroke mRS blank or above 1 | “No imaging-selected screen met” beside a met screen | The hold names the mRS |
| Follow-up within 24 h after IVT | The emergency CT prompt was missing, and BP was not checked against 180/105 | Both are back and end with the 24 h schedule |
| BP cue more than 24 h after LKW with an ICA, M1, M2 or basilar occlusion | “pre-IVT” although only EVT was open | “before EVT”, same threshold |
| Reversal prompt | A second anticoagulant in the medication record was not named | Named |
| Head CT or CTA timed before LKW or discovery | Visible only in a closed section | Also flagged beside the CT review |
| ORIENTAL-MeVO in the EVT line | 58.6% and 46.6% without arms | “58.6% with EVT vs 46.6% without” |
| Neurosurgery call in ICH | COR 2a attached to the consultation | COR 2a, C-EO is for a Code ICH protocol with this 60-minute goal |

## 3. Not changed, or completed in the last merge

### 3.1 Rejected, not applied or not verifiable

| Finding | Record | Point | Reason |
|---|---|---|---|
| cards-a-19 | `select2`, `extend` | What two NEJM correction notices say | Not rechecked. PubMed holds no text for PMID 38265667 and 33789024. The cards rest on earlier readings, recorded in their source notes. |
| cards-b-10, new-literature-10 | `basis` | 3-year analysis | No change needed. The card already says that the figures are not verified. |
| cards-b-11 | `angel-tnk` | Date of the 1-year report | Rejected. The date on the card is right. |
| new-literature-01 | ICH cards | Interim warning that the 2022 grades were unchecked | Not needed. The cards were re-graded from the AHA slide sets (table 2.2). |
| new-literature-v04 | `primary-prevention` | Meta-analysis of 51 BP trials (PMID 43084787) | Optional and low. Left out for length. |
| superseded-guidelines-15, superseded-guidelines-32, superseded-guidelines-34 | `src/evidence/` | 2022 ICH classes, 2021 DAPT text, one incomplete citation | Confirmed, not applied. The files are locked with Protocols (section 4.1). |
| recommendations-12, recommendations-19, recommendations-29 | `src/evidence/` | Same files | Rejected as edits for the same reason. The facts are right; the andexanet fact is on the cards (table 2.2). |
| superseded-guidelines-28, superseded-guidelines-29 | `coverage.json` | Two Canadian guideline records (PMID 41257457, 42028654) | Optional. One has only an abstract, the other has none. No card depends on them. |
| superseded-guidelines-30, recommendations-14 | Recovery cards | 2026 rehabilitation guideline | No text change until the guideline and its correction are read. The cards say what was not reviewed. |
| topics-vascular-69 | `ich-expansion-ivh` | ESO/EANS 2025 on a thrombolytic through the EVD | Confirmed, left out for length. The 2026 AHA/ASA grades (2a and 2b) cover the same step. |
| topics-acute-14 | `neurointerventional-care` | SVIN advice on antiplatelets with stenting | Rejected. Its graded table could not be read, and leaving it out was a recorded decision (EV-CUR-08 in the [November 14 ledger](evidence-ledger-2026-11-14.md)). |
| topics-vascular-21 | `primary-prevention` | Unread 2026 ACC/AHA guideline | Rejected. It proposes no change; the card already says so. |
| topics-vascular-22, topics-vascular-32 | `af-prevention`, `antiphospholipid-syndrome` | Order and length | Rejected as errors: the facts were right. The AF card was shortened later, and the antiphospholipid card now opens with the treatment. |
| topics-clinic-care-23 | `af-timing` | ELAN’s definition of a major infarct | Not verifiable. The size classes come from the RAF-NOACs paper (PMID 29220330, full text); “more than one artery territory” errs toward the later start. |
| trials-registry-25 | Local status labels | Risk of an outdated “registry: recruiting” | Rejected. The labels are right, and tests fail if the stored registry status changes. |
| calculators-04 | mTICI worksheet | 2b as “more than half” | Rejected. The wording follows the consensus statement; the missing citation was added (calculators-v1). |
| calculators-15 | DOAC label check | Date of the Eliquis label | Not verifiable. The label could not be opened; the date rests on earlier direct readings. |
| encounter-46 | Encounter clock | Bar and screen disagree at 4 h 30 min | Rejected. The difference lasts one millisecond. Exactly 4.5 h now counts as inside the window. |
| encounter-52 | Copied note | Calculated dose missing | Rejected. This is an owner decision: a calculated dose can be read as given. |

### 3.2 Completed in the final merge

The tables compare 7.15.3 with the tree before the last merge. These confirmed points came with that merge:

- **encounter-19:** a recorded lobar, cerebellar or brainstem ICH is now imported into the Trials screener (`src/evidence/screener-prefill.js`), so it no longer prompts a study that its location rules out. A deep ICH stays “not recorded” for basal ganglia or thalamus.
- **calculators-05:** the “no match” result of the EVT map (`src/supplementary-calculators-extra.js`) and the lytic dose source label (`src/clinical/claims.json`) no longer show archive numbers.
- **recommendations-17:** the line numbers in `docs/clinical-claim-occurrences.json` are refreshed as the last build step.

## 4. Open points for the owner

### 4.1 Evidence records locked together with Protocols

`src/evidence/recommendations.js`, `claims.js` and `citations.js` share the Protocols source lock and were left as they are. No page shows these records, but the public files under `data/atlas/` are built from them. Changing them needs the owner’s approval, a new source lock and a new rendered snapshot.

| Record | Holds now | Should say | Finding |
|---|---|---|---|
| `rec-ich-bp-target`, `rec-ich-bp-smooth-control`, `rec-ich-bp-avoid-low`, `cl-ich-bp-intensive-target` | 2022 BP range and classes | 2026: SBP 140–220 to 130–140 (COR 1, A). The slides do not repeat the 2022 harm class for SBP <130. | superseded-guidelines-15, recommendations-38 |
| `rec-ich-anticoag-reversal-warfarin`, `cl-ich-warfarin-reversal-pcc-vk` | 2022 edition | 2026 edition and doses | superseded-guidelines-15 |
| `rec-ich-anticoag-reversal-fxa`, `cl-ich-andexanet-fxa` | US withdrawal of andexanet described as unfinished | License revoked as of December 23, 2025 (91 FR 79711) | recommendations-19 |
| `rec-dapt-minor-stroke` | DAPT within 7 days for 21–90 days (AHA 2021); ticagrelor with ≥30% stenosis | Within 24 h for 21 days; ticagrelor with ≥50% stenosis (AHA/ASA 2026) | superseded-guidelines-34, recommendations-29 |
| `cit-aha-mis-ich-2026` | No volume or pages; names a file that does not exist | Stroke 2026;57(10):e659–e669 (PMID 42634945) | superseded-guidelines-32, recommendations-12 |

### 4.2 Texts still to be read

| Source | What depends on it |
|---|---|
| 2026 AHA/ASA ICH guideline, full text (PMID 43202381) | Levels of evidence for reversal, seizures, surgery and prognosis; whether SBP <130 still has a harm class; the footnote to activated PCC in the reversal figure; every point still marked 2022 on `ich-management`, `ich-surgery`, `antithrombotic-reversal`, `ich-expansion-ivh`, `imaging-follow-up` and `brain-avm` |
| 2026 AHA/ASA ischemic stroke guideline, Table 8 and correction (PMID 41582814, 42507797) | The DOAC class (“relative contraindication within 48 h”), now taken from peer-reviewed reports, and the tiers of the Encounter safety list |
| 2026 AHA/ASA rehabilitation guideline and correction (PMID 42657476, 42932410) | Classes on the recovery cards |
| 2026 ACC/AHA primary-prevention guideline (PMID 43165698) | `primary-prevention` |
| AHA endocarditis statement, September 2026 (PMID 42708190) | `endocarditis` |
| AHA/ACC perioperative guidelines 2024 and 2026 (PMID 39316661, 42804570) | The 3-month wait before elective surgery on `perioperative-stroke`, now taken from a review |
| SNIS 2026 (PMID 43212077, 42055825), CHEST 2026 (PMID 43228259), KDIGO 2025 | `unruptured-aneurysms`, `chronic-subdural-hematoma`, `antithrombotic-reversal`: abstracts or a commentary only |
| ELAN infarct-size table (NEJM 2023 appendix) | Size classes on `af-timing` |
| US labels: Sunharbo (last read 2026-12-10) and the DOACs | Asundexian limits; DOAC label worksheet |
| LIBREXIA-STROKE and ENRICH-AF | Trial results known only from a sponsor announcement and a congress press release |
| ANGEL-TNK 1-year (PMID 42804200), BASIS 3-year (PMID 43131011), REDUCE 5-year (PMID 33704944) | Named on the study cards without figures |
| Correction notices without readable text | TEMPO-2, FASTEST, MOST, CHARM, BASIS, REDUCE, TRACE-2 and MEMBRANE, and from earlier releases PRESTIGE-AF, SWITCH, CADISS and CLOTS 3 (each source note says so); SELECT2 and EXTEND rest on earlier readings |

### 4.3 Choices to confirm

- **Trials:** a recorded exclusion now also rules out a study whose broader exclusion contains it. Earlier releases kept each study’s answer separate.
- **DOAC before thrombolysis:** the Encounter keeps the local rule (do not treat within 48 h unless assays or the local pathway allow it) and names the milder 2026 class beside it.
- **Limits that no guideline sets:** a recorded lytic dose is flagged when it is more than 10% off the calculated dose. An ASPECTS of 5 or less, or a baseline mRS of 2 or more, asks for an individual answer to the related items of the safety list (“Mark unanswered as No” leaves them open).
