# Retained source limitations

Clinical review dates are copied from existing records. Pruning, metadata
lookup, arithmetic tests and a successful build do not constitute clinical
validation. `workspace-sources.json` leaves missing review dates null. Retained
AIS correction updates remain partially applied. The neuroprognostication
source retains its original body/table discrepancy for ASTRAL even though
individualized prognosis outputs are retired.

The source projections in `src/guidelines/` retain selected recommendation
records and their original review and correction provenance: AIS 2026, NCS AIS
neuroprognostication 2026, NCS reversal 2026, SVIN large-core 2025 and AHA/ASA
secondary prevention 2021. The last holds only DAPT population, duration and
harm qualifiers. They are not a guideline browser.

Retired public guideline URLs return a schema-2 retirement envelope with null
data. The full committed source corpus and teaching artifacts are preserved at
`archive/pre-encounter-first-20261001-4f8e99d`; they are not current API content.

The dated sections below are a record of each review as it was done. The
Encounter and Protocols tabs were removed on 2026-12-30 (8.0.0), so statements
about those tabs, protected protocol text, the case bar, notes and the Encounter
import no longer describe the site.

## Expanded Evidence source scope (7.4.0)

All 110 archived document PMID/DOI pairs matched live NLM bibliographic metadata on 2026-10-01. Cards distinguish that identity check from an abstract, official summary or selected full-text review. The source crosswalk retains companion guidance without reviving 3,547 historical extracted statements as current recommendations. Per-card scope and correction-access notes remain visible.

Two archive labels were misleading despite correct identifiers: `svin-dsa-collaterals-2025` concerns DSA determination of cerebral circulatory arrest, and `svin-lab-consensus-2025` concerns training/certification standards. Their source titles and topic destinations now reflect the actual publications. The 2026 rehabilitation archive was an access placeholder; its prior presence was not a full guideline extraction.

Modified Fisher and mTICI are source-specific grading/descriptor aids without individual prognosis. NASCET requires paired extracranial ICA measurements, explicit patency and exclusion of near-occlusion; it does not determine intervention. CHA₂DS₂-VA was not derived by subtracting sex from the original worksheet because the 2024 ESC clinical definitions differ.


## Clinical utility review (7.5.0)

On 2026-10-01, the completed-study library expanded from 16 to 29 using primary NLM abstracts and accessible corrections. Added areas include lipid/BP secondary prevention, ESUS/atrial cardiopathy, AF detection, carotid disease, rehabilitation and medium-vessel thrombectomy. Abstract verification is not full-text appraisal. Existing PRESTIGE-AF/SWITCH correction limits remain; inaccessible AVERT/PROGRESS correction bodies are disclosed on their new cards. Selected retinal ischemia, extended-window IVT and medium/distal-vessel cards distinguish trial populations, negative or underpowered results, hemorrhage findings and guidance search dates.

Calculator checks used the official GCS assessment aid, the original HAS-BLED definitions, the ABCD² first-recorded-BP definition and primary comparisons of ABC/2 methods. GCS leaves untestable components without a total. ABCD² first-TIA BP remains independent of current treatment BP. Simplified unweighted ABC/2 is explicitly distinguished from area-weighted counting. Cockcroft–Gault arithmetic exposes pre-rounding values and weight assumptions; it does not choose a drug, dose or weight convention. Source-specific documentation checks do not establish clinical validation.

Fourteen identified trial records (12 screening profiles and two table-only records) were checked against live ClinicalTrials.gov records. Selected automatic exclusions were narrowed or expanded to the actual registry definition. Old broader input flags are not silently reinterpreted. Manual protocol exceptions, site activation and PICASSO's conflicting intracranial-occlusion wording remain unresolved. Two profiles lacking verified identity remain withheld. Registry review does not establish enrollment eligibility.


## MRI selection precision (7.6.2)

The prior Encounter field “MRI lesion extent reviewed” did not document whether the lesion met the MRI source criterion. It can no longer satisfy that criterion alone. A separate three-state finding records whether the DWI lesion is smaller than one-third of MCA territory; the MRI partial screen requires explicit Yes, with the existing review and other gates. Existing reviewed flags are not converted. Generated documentation distinguishes the finding from the review attestation and does not imply that all imaging exclusions were reviewed.

This scoped repair was checked on 2026-10-01 against AHA/ASA 2026 AIS §4.6.3 recommendation 1, available in the [AHA guideline compendium](https://eguideline.guidelinecentral.com/i/1542862-aha-asa-early-management-of-acute-ischemic-stroke-2026/27) and selected publisher-indexed text of the [primary guideline](https://www.ahajournals.org/doi/10.1161/STR.0000000000000513). Direct publisher full-page access returned403. This is a selected recommendation check, not a complete review of the guideline or inaccessible corrections; unrelated review dates and protected protocols remain unchanged. The partial source screen is not treatment eligibility or a universal infarct-size cutoff.


## Displayed-claim and study-design review (7.6.3)

A further review compared the displayed population, comparison, numeric results and endpoint interpretations of all 58 study summaries with freshly retrieved primary abstracts. Selected official topic summaries and accessible correction passages were also read. Abstract support does not resolve unavailable correction bodies or constitute full guideline review; existing source-specific limits and unrelated review dates are preserved.

Source-precision repairs were established: the ICH surgery overview now distinguishes MIND’s 180-day disability outcome from its 30-day mortality outcome ([primary report](https://jamanetwork.com/journals/jamaneurology/fullarticle/2838201)); ACTION-CVT’s historical source label is observational rather than randomized ([primary abstract](https://pubmed.ncbi.nlm.nih.gov/35143325/)). The AVERT dose-response source is identified as an observational secondary analysis, not randomized dose assignment ([primary abstract](https://pubmed.ncbi.nlm.nih.gov/26888985/)). Selected primary ESC endocarditis sections 4 and 9.1 became accessible and support the card’s team/neurologic-imaging overview; its link and access scope now reflect that read, without implying complete corrected-table review. These changes create no new treatment rule and change no calculator.


## Correction-text recovery (7.6.4)

On 2026-10-02, publisher-indexed primary PDF text was read for six AHA corrections; direct PDF requests returned403. This resolves those correction-body review gaps at the indexed-text scope, not the full underlying guideline/statement review.

- AF guideline corrections [38153996](https://www.ahajournals.org/doi/pdf/10.1161/CIR.0000000000001207), [38408149](https://www.ahajournals.org/doi/pdf/10.1161/CIR.0000000000001218) and [38857333](https://www.ahajournals.org/doi/pdf/10.1161/CIR.0000000000001263) concern trial-name expansions/disclosures, an ATRIA table entry and a rate-control figure footnote. The overview does not reproduce these passages or provide ATRIA/rate-control dosing.
- The acute-hospital AF [correction37093973](https://www.ahajournals.org/doi/pdf/10.1161/CIR.0000000000001147) clarifies supplemental dabigatran renal/interaction conditions and apixaban dose-reduction criteria. No anticoagulant dose-selection rule is added or changed.
- Hypertension corrections [41259465](https://www.ahajournals.org/doi/pdf/10.1161/HYP.0000000000000257) and [42160500](https://www.ahajournals.org/doi/pdf/10.1161/HYP.0000000000000264) concern resistant-hypertension/table text and the labetalol repeat interval. The Evidence overview reproduces neither; the retained labetalol modal already states repeat intervals of10–20minutes, not the corrected guideline’s erroneous2-minute repeat interval. This is a scoped comparison, not complete protocol recertification.

Hypertension correction41984986 remains unreviewed. Complete corrected recommendation tables and the other source-specific access gaps remain outside this review. Only the three rechecked sources receive an updated access date; unrelated clinical review dates, all58study summaries and protected protocol literals are unchanged.

## Additional topic review — 2026-10-02

Three source-linked topic cards were added after selected primary-section review: BSH2024 APS guidance; AHA/ASA2023 SAH diagnostic recommendations and ACEP2019 acute-headache policy; and ESH/SVM2019 FMD consensus. Access notes identify exact sections and the full-document limits. The FMD corrigendum was read through publisher-indexed text; its corrected procedural wording is not reproduced. The previously indexed AHA/ASA SAH correction38011240 remains unreconciled. The ACEP2026 update was still a draft and was not used. These cards add no automated diagnostic or treatment rule. The prior80 topic records and58 study summaries retain their existing review scope.

## Protected protocol clinical-audit corrections — 2026-10-03

The protocol owner authorized these protected-content edits (`src/ProtectedProtocols.jsx`, `src/institutional-protocols.js`, `src/pocket-cards.jsx`, `src/management-guidance.js`). Grades were checked against the archived AHA/ASA AIS 2026, ICH 2022 and aSAH 2023 recommendation records at `archive/pre-encounter-first-20261001-4f8e99d` and the maintained NCS/SCCM 2026 projection. The protocol snapshot was deliberately re-baselined; its diff contains only these lines plus the new sr-only page heading.

- IVT safety: factor Xa inhibitor or dabigatran within 48 h or unknown timing added as an absolute IVT contraindication unless drug-specific assays are normal; EVT evaluated independently ([AHA/ASA 2019, PMID 31662037](https://pubmed.ncbi.nlm.nih.gov/31662037/); no graded DOAC recommendation in the AIS 2026 extract). Unresolved local source conflicts now render in the contraindication card. The Protocols IVT card is held whenever Encounter anticoagulant exposure is anything other than an explicit "none", or entered platelets, INR, aPTT or PT exceed IVT thresholds. Platelet wording now follows AIS 2026 (do not delay IVT for the count unless thrombocytopenia is suspected).
- Extended-window IVT: the 9-24 h branch now requires LVO on CTA and carries COR 2b, LOE B-R (AIS 2026; [TRACE-III, PMID 38884324](https://pubmed.ncbi.nlm.nih.gov/38884324/)). The institutional CTP thresholds (core <50 mL, ratio ≥1.2, mismatch ≥10 mL) are retained and labeled institutional; EXTEND and TRACE-III thresholds are named where shown. The consent script uses absolute effects from [EXTEND](https://pubmed.ncbi.nlm.nih.gov/31067369/), [WAKE-UP](https://pubmed.ncbi.nlm.nih.gov/29766770/) and TRACE-III (sICH 2-6 per 100 treated vs <1 per 100).
- EVT: codominant M2, distal MCA, ACA and PCA are COR 3: No Benefit, LOE A (AIS 2026; [ESCAPE-MeVO](https://pubmed.ncbi.nlm.nih.gov/39908448/), [DISTAL](https://pubmed.ncbi.nlm.nih.gov/39908430/)); dominant M2 at 6-24 h is labeled an institutional tier without an AIS 2026 grade. All-EVT BP ≤180/105 for 24 h (COR 2a, LOE B-NR) and post-mTICI ≥2b SBP <140 harm (COR 3: Harm, LOE A) were added; the intraprocedural goal now reads SBP 140-180. Post-lytic notification uses SBP >180 or DBP >105.
- Hemorrhage and reversal: cryoprecipitate is stated as 2 pre-pooled units (≈10 single-donor units); factor Xa reversal is triggered by last dose <24 h, unknown timing or renal impairment as well as an elevated assay; andexanet is noted as withdrawn from the US market (December 2025) with the [NCS/SCCM 2026](https://pubmed.ncbi.nlm.nih.gov/42786382/) 4F-PCC recommendation; INR 1.3-1.9 PCC is "may be reasonable" (COR 2b, LOE C-LD); the institutional fixed 2000-unit 4F-PCC dose carries a label-dosing caveat; protamine follows [NCS/SCCM 2016](https://pubmed.ncbi.nlm.nih.gov/26714677/) dose-proportional dosing; antiplatelet platelet-transfusion harm (COR 3: Harm, LOE B-R) and the emergency-neurosurgery exception (COR 2b, LOE C-LD) follow ICH 2022; cerebellar ICH ≥15 mL or with deterioration, brainstem compression or obstructive hydrocephalus → immediate evacuation ± EVD (ICH 2022, COR 1, LOE B-NR).
- Other: drug-aware safety-pause dose line; status-epilepticus levetiracetam load; glucose row LOE C-LD; uninterrupted 3-oz water swallow wording; ENRICH trial context labeled separately from the local MIE screen; pediatric moyamoya/arteriopathy row is ungraded.

These are guideline-alignment corrections, not certification of the full protocols. US TNKase label window (3 h) and andexanet market status were taken from the label/AABB notice cited by the owner and were not independently refetched (network access to DailyMed was blocked).

## Trials registry audit — 2026-10-03

All 16 stored trial records were re-read on ClinicalTrials.gov on 2026-10-03; recorded statuses were unchanged. The two profiles without a registry record (ESUS, MOCHA) were removed. FASTEST Part 2 (NCT07227246) and SISTER (NCT05948566) were added as screening profiles. PICASSO and CAPTIVA became reference-only profiles: neither is screened, and CAPTIVA (active, not recruiting) appears only in Database. CAPPRICORN-1 and CAPTIVA left the criteria tables. Registry exclusions added for MINUTE, STEP, SATURN and VERIFY are listed in each record. INTERCEPT timing is now modeled as two groups: under 6 weeks from the index stroke, or 6–52 weeks if on an oral anticoagulant at the index stroke. CAPTIVA arm-level changes are not verified. Preset onset bands that only touch a study limit at an endpoint now count as outside that window. The check did not return last-update-posted dates, so the dates recorded on 2026-10-01 are kept and labelled as such. Local activation is not assessed.

## Independent verification follow-up — 2026-10-03

A second reviewer re-checked the 2026-10-03 corrections, the quick reference, all 80 quoted recommendations and the new study summaries against the archived AIS 2026/ICH 2022/aSAH 2023 transcriptions, NCS/SCCM 2016/2026 and PubMed abstracts. No dose, window or grade was reversed. Follow-up edits: the corticosteroid/hypothermia/barbiturate row now shows COR 3: Harm, C-LD (ais-2026-187); the CT perfusion topic separates 4.5–9 h and unknown-onset (2a) from known-onset 9–24 h LVO-only IVT (2b); the factor Xa reversal trigger in the protected ICH protocol and quick reference is labeled institutional beside the NCS/SCCM 2016 rule (reverse within 3–5 half-lives of the last dose; PMID 26714677); the platelet item restores the AHA 2019 instruction to stop an alteplase infusion if platelets return <100,000/mm³; oxygen, temperature and ≥220/120 rows follow ais-2026-62/64, -78/79 and -70 with the ESO 2025 attribution; TAPIS, DISCOUNT and HOPE descriptions match their abstracts; the note's calculated thrombolytic dose names its method and states that the administered dose is not recorded. The protocol snapshot changed only in those three trigger lines and the platelet line.

## On-call simulation review — 7.7.3 (2026-10-03)

Scenario agents walked through hyperacute ischemic, hemorrhage and complication cases end to end, and skeptic agents then tried to refute each finding. Protected protocol text changed in two places, and the content lock was re-baselined deliberately:

- **Ischemic, wake-up / unknown onset:** the IVT card and guidance now require the full AHA/ASA 2026 criteria (ais-2026-100, COR 2a, B-R). These are MRI DWI-FLAIR mismatch with a DWI lesion smaller than one-third of the MCA territory, and treatment within 4.5 h of symptom recognition. The card previously accepted the mismatch checkbox alone. When Encounter holds the MRI attestations and a discovery time, the card's mismatch box is filled from them and is read-only.
- **ICH, IVH & hydrocephalus:** added "large IVH with impaired level of consciousness: EVD over medical management alone" (AHA/ASA 2022 ICH, COR 1, B-NR). The Evidence ich-surgery topic already lists it.
- **Ischemic, institutional BP table:** the "COR / LOE" header is no longer rendered while no institutional BP row carries a grade. The column was empty, and the row wording is unchanged.

Bedside additions, which are deferred and do not change protected text:

- **4F-PCC arithmetic:** computed from the doses the reversal card already states. These are the Kcentra label INR tiers with weight capped at 100 kg, and 50 units/kg for factor Xa inhibitors or dabigatran without idarucizumab. The local fixed dose is shown alongside.
- **ICH BP timing:** AHA/ASA 2022 grades — start ≤2 h, target ≤1 h (COR 2a, C-LD); smooth control (COR 2a, B-NR); large or severe ICH (COR 2b, C-LD).
- **ICH surgical-trigger card:** cerebellar evacuation (COR 1, B-NR), EVD for large IVH (COR 1, B-NR), minimally invasive evacuation (COR 2a, B-R).
- **aSAH first-hour card:** early securing (COR 1, B-NR), nimodipine (COR 1, A) with the US label dose (60 mg every 4 h for 21 days), and BP (COR 1, C-EO). The workup sequence is given ungraded because the archived 2023 aSAH records are retired.
- **Pre-IVT BP at administration:** when an administration is recorded, Section 4 shows the existing pre-IVT BP fields again. It cautions when the documented pre-IVT BP, or failing that the entered BP, is not below 185/110 (AHA/ASA 2026 ais-2026-72). The note's IVT administration line now carries the pre-IVT BP, or states it is not documented.
- **Case bar and Encounter:** phase-specific BP flags (AHA/ASA 2026 ais-2026-72 and -74; AHA/ASA 2022 ICH ich-2022-23), the next post-IVT neuro check, and links to the post-thrombolysis bleeding and angioedema protocols. ICH neurosurgery prompts reuse the local ≥15 mL and IVH triggers.

## Implementation review — 7.7.4 (2026-10-03)

Reviewers re-read the 7.7.3 code across four areas: clinical accuracy, logic, on-call UX and note output. Skeptic agents then tried to refute each finding. Protected protocol text is unchanged. Corrections:

- **4F-PCC is local-first.** v6.17.0 made the Protocols tab follow the Stroke Center folder, which uses a fixed 2000-unit dose, not weight- or INR-tiered. The 7.7.3 highlighted weight-based dose competed with that, so the reversal card and the acute ICH banner now lead with the local protocol:
  - **Warfarin:** 4F-PCC 2000 units with vitamin K 10 mg IV, and recheck INR at 30 min. INR 1.3–1.9 may be reasonable (COR 2b).
  - **Factor Xa inhibitors:** apply the institutional <24 h trigger to the recorded last dose. Unknown timing is treated as within the trigger. Beyond 24 h, reverse only with renal impairment or an elevated anti-Xa level.
  - **Dabigatran:** idarucizumab first. Beyond 24 h, reverse only if residual effect is likely (NCS/SCCM 2016: within 3–5 half-lives, renal impairment, or a prolonged thrombin time).
  - The label (Kcentra INR tiers) or NCS/SCCM 50 units/kg arithmetic stays only as a small "for comparison only" line on the card, mirroring the protocol's own fixed-dose caveat. Above 100 kg the dosing-weight cap is stated. The banner carries no weight-based dose, and the card shows the patient line only for acute ICH or SAH.
- **Protocol IVT card imaging:**
  - A 0 mL CTP core with a mismatch volume ≥10 mL meets the ratio, matching the Encounter EXTEND screen.
  - The ratio is no longer pre-filled blank and locked, and Encounter-filled CTP inputs are marked and disabled.
  - The WAKE-UP MRI rule (ais-2026-100) is pre-filled only where MRI is the route: unknown onset, or a known LKW of ≥9 h, with a recorded discovery time.
  - A known 4.5–9 h interval accepts MRI mismatch on the LKW clock, so its checkbox stays editable.
  - A known bedtime LKW ≥9 h with the attested WAKE-UP pattern now reaches the wake-up branch instead of "not supported".
- **Post-thrombolysis hemorrhage:** a recorded PH1, PH2 or other hemorrhage is often an asymptomatic 24 h imaging finding. The hemostatic protocol is therefore stated as conditional on symptoms or neurological worsening; PH2 keeps a critical tone. Recorded angioedema stays critical. The prompt now also appears beside the field that triggers it.
- **Smaller corrections:**
  - Nimodipine: the label text (60 mg every 4 h for 21 days; cirrhosis 30 mg every 4 h) is separated from the local split dose for hypotension.
  - DAPT exclusion: AF reads as an anticoagulation indication with the AF-timing link. Other cardioembolic sources ask for source-specific therapy.
  - ICH case-bar BP: SBP ≥220 gives the local first-hour rule (reduce about 20%, never more than 25%) instead of the 150–220 target.
  - Documented CT hemorrhage is stated before the time-window message. Past 4.5 h from a known LKW with no imaging-selected screen met, the hemorrhage and contraindication prompts keep their place (extended-window IVT needs them too) and add the window note.
  - "COR 3: No Benefit" chips return to the 7.7.2 neutral tone.
  - The contraindications deep link opens the IVT Contraindications card.
  - In acute ischemic stroke the anticoagulant badge opens IVT contraindications rather than reversal.

## Evidence, calculator and on-call sweep — 7.7.5 (2026-10-03)

Protected protocol text is unchanged. Source-checked corrections:

- **MeVO:** AHA/ASA 2026 ais-2026-120 (2a, B-NR) covers only the dominant proximal M2 division within 6 h, with NIHSS ≥6, ASPECTS ≥6 and prestroke mRS 0–1. ais-2026-121 (COR 3: No Benefit, A) covers nondominant or codominant M2, distal MCA, ACA and PCA. The broader "proximal and/or dominant M2" 2a is SVIN 2026 only.
- **Lipids:** ACC/AHA 2026 dyslipidemia section 4.2.6 was checked against the archived full-text transcription.
  - 4-2-6-4 and -5 (COR 1, A): very-high-risk ASCVD (ischemic stroke plus another major ASCVD event, or plus ≥2 high-risk conditions) has an LDL-C goal <55 and non-HDL-C <85 mg/dL, adding ezetimibe and/or a PCSK9 antibody as needed.
  - Other ASCVD: 4-2-6-1 sets LDL-C <70 (COR 1), and 4-2-6-3 makes adding a nonstatin toward <55 reasonable (2a).
  - The AHA 2021 <70 statement is kept and labelled 2021.
- **LAAO:** ACC/AHA 2023 AF guideline rec 38 (2a, B-NR) makes percutaneous LAAO reasonable for CHA₂DS₂-VASc ≥2 with a nonreversible contraindication to long-term anticoagulation. Rec 39 (2b) covers high bleeding risk on anticoagulation.
- **LV thrombus:** the 2022 AHA scientific statement (ungraded) considers a DOAC a reasonable alternative to warfarin. The AHA 2021 2b label is kept.
- **Basilar:** ais-2026-123 (2b, B-R) covers NIHSS 6–9 with pc-ASPECTS ≥6 within 24 h.
- **ICH:** neurosurgery prompts use the local any-size triggers (hydrocephalus, decline, mass effect, cerebellar), ich-2022-74 (EVD for hydrocephalus lowering consciousness, COR 1, B-NR) and ich-2022-11 (serial CT after deterioration, 2a, C-LD). The shown ABC/2 volume is truncated, not rounded, within 0.05 mL below the 2, 15, 20, 30 and 60 mL thresholds.
- **Checklist:** the surgery/trauma item now states the local list (<14 days) and notes that AHA/ASA also lists major non-CNS trauma up to 3 months as relative.
- **NIHSS:** limb-ataxia options use the NINDS wording (present in one limb / two limbs).

## Evidence quote and screener review — 7.7.6 (2026-10-03)

Protected protocol text is unchanged. Source-checked corrections:

- **Large core:** ais-2026-114 (COR 1, A; ICA/M1 within 6 h, NIHSS ≥6, prestroke mRS 0–1, ASPECTS 3–10, no age criterion) is quoted on the large-core card, copied verbatim from the EVT-selection card. SVIN 2025 (PMID 41573174) Class I covers ASPECTS 0–5 within 6 h, age 18–80, mRS 0–1, checked against the full-text recommendation table (PMC12671639). The summary keeps ais-2026-117's age <80, mRS 0–1 and mass-effect limits for ASPECTS 0–2.
- **MeVO:** SVIN MeVO/DVO 2026 recommendation 2 (2b, B-R) was checked word for word against the PMC full text (PMC13331429, doi:10.1161/SVIN.125.002314).
- **CVT:** cvt-2024-5 keeps the owner-approved "chronic major risk factors" wording (commit 3c48467) and now carries the archive's bracketed editorial note in the quoted text.
- **HERMES:** PMID 26898852 pooled five RCTs that randomized up to 12 h (ESCAPE ≤12 h, REVASCAT ≤8 h, the others ≤6 h). cOR 2.49 (1.76–3.53) and NNT 2.6 are unchanged.
- **Trial screener:** the extra pregnancy-related conditions come from each stored registry exclusion (SISTER breastfeeding, FASTEST-2 ≤12 weeks post-partum, INTERCEPT contraception, MINUTE pregnancy test).

## Trials catalog change — 2026-11-01

At the owner's request, the SISTER (NCT05948566) and FASTEST Part 2 (NCT07227246) profiles were removed from the screener, criteria tables, Database and global search. 14 profiles remain (12 screened, 2 reference-only). The exclusion questions that only these two studies asked were removed with them: IV thrombolysis given or planned, factor Xa or direct thrombin inhibitor within 48 h, oral anticoagulant within 7 days, and brainstem hemorrhage. The anticoagulant-at-onset answer and its Encounter import still set DOAC or LMWH at ICH onset (MINUTE) and oral anticoagulant at the index stroke (INTERCEPT) as before; an Encounter last-dose time still only bounds use at onset (48 h) and no longer answers a 7-day or 48-hour exclusion. The screener's "None" anticoagulant option no longer adds "or in the past 7 days", since no listed study reads that window. No other study's criteria changed. Earlier dated sections that name SISTER or FASTEST-2 describe the catalog at that time. The FASTEST Part 1 result remains an Evidence study summary.


## Trial criteria and reference update — 2026-11-04

Full ClinicalTrials.gov API v2 records for [STEP](https://clinicaltrials.gov/study/NCT06289985), [MINUTE](https://clinicaltrials.gov/study/NCT07260916), [CLARITY](https://clinicaltrials.gov/study/NCT07174414) and [DISCOVERY](https://clinicaltrials.gov/study/NCT04916210) were read November 4. Their last-update-posted dates are December 4, 2025; September 15, 2026; October 26, 2026; and September 14, 2026, respectively. Registry checks do not establish local participation or activation. Operational records remain private.

MINUTE’s stored full criteria include all eight current registry inclusions and 17 exclusion items. The platelet-count item retains the sources’ flattened notation with an explicit approved-protocol confirmation note rather than silently inferring an exponent. They were compared with the official WebDCU protocol training v1.1 ([current May 15, 2026 slide deck](https://dcu.musc.edu/campus/ProjectTraining/MINUTE_Protocol_Training_v1.1_Short_05_15_2026.pptx), [April 23, 2026 PDF](https://dcu.musc.edu/campus/ProjectTraining/MINUTE_Protocol_Training_v1.1_Short_04_23_2026.pdf)). Inclusion and exclusion details that are not modeled remain explicit manual confirmations. No treatment or eligibility rule is inferred from a background SCUBA study.

CLARITY remains recruiting on the maintainer’s explicit November 4 confirmation. Its separate current registry record remains NOT_YET_RECRUITING (last update posted October 26); the status label continues to disclose that the registry has not yet been updated. This does not identify any participating institution or publish local operational details. Current registry criteria permit single or dual antithrombotic therapy with aspirin, clopidogrel and/or ticagrelor; the older StrokeNet summary does not override that dated registry text.

DISCOVERY is a prospective observational cohort, RECRUITING in the current registry, with baseline assessment within six weeks after AIS, ICH or aneurysmal SAH. The [peer-reviewed design and rationale](https://doi.org/10.1161/STROKEAHA.120.031611) supports its cognitive-outcomes and nested imaging/biomarker design; current tier-specific eligibility comes from the current registry. It is reference-only, never an automated candidate. An older publication’s cognitive re-screening pathway is not imported as current eligibility.

STEP’s corroborated imaging requirements remain manual confirmations. The [official Domain A synopsis](https://www.nihstrokenet.org/trials/step-trial/domain-a-synopsis) and [V5.0 training, page 6](https://dcu.musc.edu/campus/ProjectTraining/STEPEVTIndicationExpansion-DomainAProtocolV5.0CompleteTraining.pdf) differ from the registry’s literal M2 boundary text; the source ADC unit notation also remains unresolved. At the owner’s explicit November 4 direction, those disputed numeric thresholds are omitted from the new criteria and manual-check text, with confirmation through the current approved domain protocol requested instead. The original late-window core requirement is independently corroborated and remains a manual check. No protected protocol content or automated screening rules change.

## Trial screener criteria coverage — 7.10.4 (2026-11-04)

The MINUTE and CLARITY registry eligibility modules were retrieved again and matched the records reviewed earlier on November 4. MINUTE now asks separately for NIHSS and GCS at presentation; current Encounter scores do not attest those historical scores. Missing or invalid presentation scores remain unknown. The remaining registry criteria are itemized in the screener's manual confirmations and copied summary, including IVH involving more than half of either lateral ventricle, coagulation/bleeding disorders, capacity, follow-up, concurrent intervention trials, pre-existing DNR/DNI and severe dementia. The ambiguous MINUTE platelet-count typography remains a protocol confirmation, with no guessed numerical rule.

CLARITY's manual confirmations now explicitly include the actual randomization deadline, investigator-assessed stability and follow-up, mailed-drug receipt/initiation, signed and dated consent, detention and surrogate or practitioner contact. STEP's complete ICA/M1 occlusion and remaining contrast/access/prognosis/assessment exclusions also appear as manual checks. Its unresolved M2 percentage and diffusion-MRI numeric thresholds remain omitted. DISCOVERY remains reference-only.

A potential match means only that all modeled facts were supplied and met. Manual confirmations remain visible and do not establish eligibility, local activation or consent. No private participation details or protected protocol content are added.

## Trials Encounter anticoagulant import — 2026-11-14

The Encounter import now sets the anticoagulant answer, "on oral anticoagulant" and DOAC or LMWH at ICH onset only from an acute Encounter. A follow-up Encounter records current therapy, not whether the "Patient was on OAC at time of index stroke" (INTERCEPT, NCT05723926, inclusion 2), so the banner reads, for example, "on DOAC now (follow-up; use at onset not imported)" and the three facts stay unknown. In an acute Encounter a recorded last-dose time establishes use at onset only when it is at or before the LKW and no more than 48 h before it. A dose after the LKW, or a dose with no LKW to place it, leaves use at onset unknown. The dose is no longer compared with the current time, so an unchanged Encounter never reads as a changed import as time passes. With no last-dose time, the acute-Encounter anticoagulant is still imported as use at onset.

## December 2026 guideline change — 2026-12-25

- **ICH:** the 2026 AHA/ASA ICH guideline ([PMID 43202381](https://pubmed.ncbi.nlm.nih.gov/43202381/)) replaced the 2022 edition on December 17, 2026. Its PubMed abstract and the two AHA slide sets were read; the full text was not readable. Classes come from the slides, and a level of evidence appears only where a slide shows one. Points that the slides do not cover keep the label AHA/ASA 2022, with a caution that the edition was replaced. Protocols still follow the 2022 edition and were not changed: see [protocols-review-notes-2026-12.md](protocols-review-notes-2026-12.md).
- **DOAC before thrombolysis:** the Encounter checklist names the AHA/ASA 2026 class (relative contraindication within 48 h) from peer-reviewed reports ([PMID 43168464](https://pubmed.ncbi.nlm.nih.gov/43168464/), [PMID 43058480](https://pubmed.ncbi.nlm.nih.gov/43058480/)); the guideline's own table was not readable. The item stays under "Generally contraindicated" because the local rule, shared with Protocols, excludes these patients.
- **Andexanet:** the FDA safety page was read in full. Of the Federal Register notice of December 4, 2026 (91 FR 79711) only the title, abstract and dates were read: the license was revoked as of December 23, 2025, for reasons of safety, purity or potency.
- **LIBREXIA-STROKE:** the result is known only from the sponsor's announcement of December 2026, seen through search extracts, not on the page itself. No event rates are published.

## Trials registry re-read — 2026-12-25

- **Records:** all 24 ClinicalTrials.gov records were re-read on December 25, 2026. No overall status changed. Local activation is not assessed; the dated local statuses come from the study team and were not changed.
- **Scores at presentation:** TESTED now uses the NIHSS at presentation, as its record says. The current Encounter NIHSS does not supply it.
- **Presentation within 24 h:** STEP and TESTED ask about presentation to the study hospital. A recorded No excludes the study, except when the LKW is within 24 h: the two entries then contradict each other, and the item stays to confirm.
- **Recorded exclusions:** pregnancy (CLARITY, ASPIRE, SATURN), incarceration and current mRS 5 (CLARITY) and terminal illness (STEP) now exclude once recorded. Unanswered, they stay to confirm. A recorded exclusion also rules out a study whose broader exclusion contains it: for example, a symptomatic ICH within 2 years excludes INTERCEPT.
- **VERIFY:** its registry summary mentions ICH, but its criteria require ischemia. The screen follows the criteria.

## Protocols tab corrections (tab removed on 2026-12-30)

### MIRROR enrollment closure (7.11.1)

On November 9, 2026, the maintainer requested removal of MIRROR from the IPH algorithm based on the study enrollment-closure notice. Active screening and new enrollment cease; already enrolled participants continue their protocol-guided follow-up. The reusable algorithm and public JSON no longer list a MIRROR research screen or compare its priority with MINUTE. MINUTE criteria are unchanged, and the existing dual-attending discussion safeguard is retained for deep IPH surgery outside MINUTE or beyond 24 hours from last known well. The visible research heading and affected ICH text baselines are deliberately updated for this requested Protocols change. This scoped update does not revalidate unrelated protocol content.

### Factor Xa drug removal (2026-10-01)

The two protected ICH factor-Xa drug-removal passages were corrected with
explicit owner authorization on 2026-10-01: "Yes, apply that correction, then
finish the checks, merge, and deploy." The accepted wording is:

> Rivaroxaban is not dialyzable. Hemodialysis does not appear to substantially
> affect apixaban exposure and does not significantly contribute to edoxaban
> clearance. Follow the approved agent-specific reversal pathway and specialist
> assessment.

Primary label evidence was rechecked for this scoped correction:
- [Xarelto prescribing information, revised March 2026](https://www.jnjlabels.com/package-insert/product-monograph/prescribing-information/XARELTO-pi.pdf), §§5.2/10: high protein binding prevents dialysis removal.
- [FDA Eliquis label, 2025](https://www.accessdata.fda.gov/drugsatfda_docs/label/2025/202155Orig1s039%2Cs040lbl.pdf), §5.2: hemodialysis does not appear to substantially affect exposure.
- [Savaysa prescribing information on DailyMed](https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e77d3400-56ad-11e3-949a-0800200c9a66), §§5.3/8.6/10/12.3: hemodialysis does not significantly contribute to edoxaban clearance.

Only the two approved passages and their four affected snapshot lines change.
The remaining protected protocol wording, rules, modals and Telestroke link
are preserved. Dabigatran is a separate branch and is unchanged. This resolves
the named release gate; it does not certify the entire reversal pathway or
refresh unrelated clinical review dates. No automatic PCC or dialysis action
is exposed through the MCP interface or Encounter.
