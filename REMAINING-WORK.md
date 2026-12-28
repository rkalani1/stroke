# Remaining work

Open items only, checked against the code on December 26, 2026. Finished work is in the [changelog](CHANGELOG.md). Remove a line when it is done.

## Owner decisions

Each item below carries a recommendation from the review of December 2026. They are recommendations, not
decisions: every one of these is the owner’s call, and four of them concern the Protocols tab, which this
review did not change.


- **Protocols and the 2026 ICH guideline:** the tab, the evidence records locked with it (`src/evidence/`) and `src/guidelines/ich-2022.json` still follow the 2022 AHA/ASA edition, replaced on December 17, 2026. The [December notes](docs/protocols-review-notes-2026-12.md) list the differences found and a few ischemic stroke points.
  Recommendation (2026-12-28): the most clinically significant open item in this repository. Authorise a scoped update to the ICH content alone, reviewed before it ships; the December notes list every difference found.
- **Protocols, earlier observations:** the [October notes](docs/protocols-review-notes-2026-10.md) list content and behavior points that still need a decision.
  Recommendation (2026-12-28): work the October notes as one pass once the ICH decision above is made, so the tab is opened once rather than twice.
- **Protocols and the new Encounter checks:** some checks added in 7.16.0 show only in the case bar, the Encounter and its notes: the dose hold by time since LKW, the BP cues for low values and beyond 24 h, glucose below 60 mg/dL, more anticoagulant names and the check of the recorded dose.
  Recommendation (2026-12-28): mirror them on the tab. A check that fires in the case bar and the note but not on the tab a clinician is reading is a disagreement between two screens about the same patient.
- **Calculated dose in the copied note (task-flow-13):** before treatment the note says "Recommended" without agent or dose, so that a calculated dose cannot read as given. The owner can decide otherwise.
  Recommendation (2026-12-28): keep as released. A calculated dose that reads as an administered one is the more dangerous error, and that is the reasoning already applied to the dose hold.
- **Two Encounter rules (encounter-07, -08):** a head CT timed before the LKW shows a caution but does not hold the IVT screen. The words "DOAC", "NOAC", "LMWH" and "blood thinner" in the medication list hold nothing, because "no DOAC" would then hold the dose.
  Recommendation (2026-12-28): keep both as they are. A mistyped date is far commoner than a genuinely impossible scan, and a hold that fires on a typo teaches people to override holds; "no DOAC" in a medication list would hold the dose for a patient who is not anticoagulated.
- **Protocols copy buttons (ENG-10):** a blocked clipboard fails without a message for the extended-window script and the safety pause (`src/pocket-cards.jsx`, locked).
  Recommendation (2026-12-28): give them the same clipboard fallback the Encounter has. A copy that fails silently is worse on a card meant to be carried than anywhere else in the app.
- **Content-Security-Policy (PWA-04):** none is set, because a page-wide policy would also govern Protocols.
  Recommendation (2026-12-28): add one. It constrains where scripts may load from, not what the page says, so the tab’s content and behaviour are unaffected — but it is a Protocols-touching change, so it needs the owner’s word.
- **Shared origin (PWA-03):** other pages on `rkalani1.github.io` can write to this site's caches; only a separate domain would prevent that.
  Recommendation (2026-12-28): only worth a separate domain if anything else will be hosted on this GitHub Pages account. If this stays the only site there, the risk is theoretical.
- **mRS wording (copy-05, copy-07):** Encounter, notes, Trials and Calculators use five names and three sets of descriptors. One agreed wording is needed first, because it changes note output.
  Recommendation (2026-12-28): standardise on the modified Rankin 0–6 descriptors as the AHA publishes them, propagated to the Encounter, the notes, Trials and Calculators together. It changes note output, which is why one agreed wording is needed before any of it.
- **Old GitHub items:** issues #28, #30, #32, #109, #114, #215, #263, #271, #282 and #285 and pull requests #26, #113, #137, #141, #191, #194, #196, #214, #270 and #284 are already covered or were written for the app before the 7.0.0 redesign. The owner can close them.

  Recommendation (2026-12-28): close them with a one-line note naming what superseded each. They predate the 7.0.0 redesign and describe an app that no longer exists.
## Decisions already made

Kept here so a later pass does not reopen them.

- **Dose beside a value that needs correction — settled on December 26, 2026, leave as released:** the case bar holds the IVT dose for a BP of 185/110 or more, a glucose outside 50–400 mg/dL or a non-disabling deficit only once the other IVT entries are complete, as in earlier releases. Until then the dose stands beside the value; BP and glucose are flagged there, a non-disabling deficit is not. The safety reviewer had recommended holding it at once; the owner kept the released behaviour. Do not change this without asking the owner again.
- **BP after the reperfusion window:** when no reperfusion treatment is open any more, only 220/120 or above is flagged, as in AHA/ASA 2026; earlier releases also flagged 185/110.

## Verified by enumeration

- **What two windows of the app do to each other (2026-12-27):** all five storage keys in both storage areas, two
  tabs in one context and in two, a window opened from a link, a duplicated tab with its original open and closed,
  both windows keeping at once, one discarding while the other holds, the twelve-hour limit expiring in one, a
  storage event mid-edit, a version change between them, private browsing where storage throws, and storage full.
  Three defects, all fixed in 7.26.0; the first was the most serious of the whole review.
- **What a screen reader announces, step by step (2026-12-27):** the announcement stream through a full encounter —
  diagnosis, demographics, times, the NIHSS item by item, the safety checklist, a dose appearing, changing and held,
  a caution, an applied score, the note, a surface change — read from accessibility snapshots after each action.
  Seven defects fixed in 7.26.0; two claims were refuted on the evidence that the dose figure is announced correctly.
- **The generated note as a document (2026-12-27):** all 224 diagnosis × context × format combinations, twice each
  (fully and minimally populated), each note checked against the state that produced it. Nine defects, all fixed in
  7.26.0.
- **Every empty, no-result and failed state (2026-12-27):** about 700 reached, including 146 zero-result screener
  combinations. Six defects, all fixed in 7.26.0.

- **What comes out of the printer (2026-12-27):** every surface outside Protocols printed at A4 and US Letter,
  portrait and landscape, in both themes, with the text of each page extracted and checked for content lost,
  clipped, garbled, duplicated at a page join or printed as a meaningless control. Eight faults, all fixed in
  7.25.1.

- **Every way a number reaches the app (2026-12-27):** all 44 numeric fields outside Protocols × 10 locales
  (en-US, en-GB, de-DE, fr-FR, es-ES, pt-BR, ru-RU, pl-PL, hi-IN, ar-EG) × comma and point decimals, grouped
  thousands, signs, spaces, Arabic-Indic, Devanagari and fullwidth digits, paste, autofill and trailing units —
  624 entries, plus the kilogram/pound toggle on every path that reads a weight. Nine defects, five of them
  safety, all fixed in 7.25.0.
- **Operating the app by keyboard alone (2026-12-27):** every flow completed without a pointer at two sizes — a
  full encounter to a copied note, a trial screen to a study dialog, search, Evidence, every disclosure, the
  install sheet and a theme change. Three faults, two confirmed and fixed in 7.25.0; every flow completed.
- **A page left open for a shift (2026-12-27):** a twelve-hour session of 180 interaction cycles crossing
  midnight. No measure grew without bound — listeners, timers, observers, heap and DOM nodes all steady — and
  the app still computed correctly at the end. Two displayed ages were wrong; both fixed in 7.25.0.

- **Every sequence of actions (2026-12-27):** 470 random sequences, 25,177 steps, 35,062 applied actions, plus 3,922
  mechanically enumerated, each asserting after every step that the case bar and the Encounter agree, that no dose
  shows while a hold is in force, that every value shown was entered or derived, and that the route, the rendered
  surface and the address bar agree. A clean sweep: no defect found, in the class that produced the two-tap bug.
- **Every surface at every width (2026-12-27):** 220 views × 67 widths × 2 themes × 2 text sizes = 60,112 rendered
  and checked combinations. Eleven faults, all fixed in 7.24.1; ten appeared only at 200% text.

- **Every clock, across zones and daylight-saving transitions (2026-12-27):** every clock surface the app computes,
  driven across a dozen zones including half-hour and 45-minute offsets, both hemispheres' transitions, the hour that
  repeats and the hour that does not exist, midnight, month and year ends and a leap day. Two defects, both fixed in
  7.24.0; every other elapsed time, window verdict and printed timestamp was right.
- **Every shape a saved encounter can take (2026-12-27):** every top-level and note key missing in turn and holding
  the wrong kind of value, malformed nested structures, a future and a boundary saved time, unparseable JSON. Eight
  defects, all fixed in 7.24.0.

- **Every scoring function (2026-12-27):** 53 of them, each compared with an implementation written from its published
  definition alone, over 6,076,300 inputs — the whole space where it is finite, a dense grid where it is not. One
  disagreement was reported (modified Fisher for no visible subarachnoid blood with IVH) and refuted against Frontera
  2006 and Claassen 2001: the scale is built from two findings, not five named pictures, so the app's grade 2 is right.
- **Every claim that cites a source (2026-12-27):** 2,484 citation-bearing statements outside Protocols, each checked
  against the paper or registry record it names. One finding, refuted. The 11 evidence items below remain unverifiable
  for want of a reachable full text, not because a check failed.

## Evidence

- **2026 ICH guideline (PMID 43202381):** only the abstract and two AHA slide sets were readable. With the full text, check the paraphrased recommendations, the levels of evidence that the slides omit (14 items on reversal, seizures, surgery and prognosis), any harm class for SBP below 130, the footnote on aPCC in the reversal figure, and the points still marked 2022 on six cards.
- **2026 adult rehabilitation guideline (PMID 42657476):** only the abstract and AHA's summary for physical therapists were read, not the full text or its correction (PMID 42932410). Three cards (motor recovery, poststroke primary care, rehabilitation access) use the summary, without classes or levels.
- **IVT contraindications in AHA/ASA 2026 (Table 8):** the table was not readable. The class for DOAC use within 48 h comes from two peer-reviewed papers; compare the whole Encounter checklist with the table.
- **New documents not reviewed:** the recommendations of the 2026 ACC/AHA primary-prevention guideline (PMID 43165698) and the stroke advice in the September 2026 AHA endocarditis statement (PMID 42708190). SNIS 2026 on unruptured aneurysms (PMID 43212077) and the French 2026 CNS vasculitis guideline (PMID 42562678) were read as abstracts only.
- **Follow-up reports not readable:** ANGEL-TNK at 1 year, BASIS at 3 years and REDUCE at 5 years. The cards name them without figures.
- **Advice taken from other papers:** ELAN's infarct-size classes (AF timing), the ASH 2020 transfusion advice (sickle cell disease), KDIGO 2025 aneurysm screening and the AHA/ACC 2024 surgery interval (perioperative stroke; a 2026 edition exists, PMID 42804570) need a check in the original documents.
- **Awaiting full publication:** ENRICH-AF (presented in August 2026), LIBREXIA-STROKE (missed its primary end point, by a sponsor announcement without figures in December 2026) and Sleep SMART (completed in July 2026) had no peer-reviewed report when last searched in December 2026.
- **Unread corrections:** several study cards (for example PRESTIGE-AF, SWITCH, TEMPO-2, CHARM and BASIS) and guideline records cite a correction whose text could not be opened, so its effect is unknown. Two matter most: the AHA/ASA 2026 ischemic stroke guideline (PMID 42507797, applied only in part) and MEMBRANE (PMID 42574002), whose original figures the subdural hematoma card quotes. For earlier releases the SELECT2 notice was read and the EXTEND notice was seen through a web search; neither could be opened again on December 25, 2026. Search for "correction" in `src/reference/`.
- **Drug labels:** US label pages could not be opened on December 25, 2026. Check the label dates in the DOAC dose check and the asundexian label (last read on December 10, 2026).
- **Scale definitions:** the HAS-BLED and modified Fisher full texts are still unread, but their abstracts were read on December 26, 2026 and confirm what the app implements: HAS-BLED's elderly item is "> 65 years" (Pisters 2010, Chest, PMID 20299623) and the modified Fisher grades are built from cisternal blood and intraventricular hemorrhage, 0 to 4 (Frontera 2006, Neurosurgery, PMID 16823296). What the abstracts do not settle: the exact per-grade thickness wording and the HAS-BLED alcohol unit, which follows the 2023 AF guideline.
- **No recorded clinical review date:** NIHSS, GCS, creatinine clearance, ICH score, ICH volume and the mRS descriptors.

## From the review of December 26, 2026

Checked and left as they are:

- **Calculators unmounts on leave while Protocols, Trials and Evidence stay mounted** behind `hidden`. The asymmetry is real; the cost measured was about 13 ms of rendering when Calculators is reopened, and the mounted surfaces are what hold memory. No change made.
- **The unanswered Yes/No control in a worksheet** is drawn as a pale wash (`--paper-2` on `--card`, measured 1.11:1). Whether WCAG 1.4.11 applies to it is contested, and the project records an exemption for a control whose state is also named in text. Left for an owner decision.
- **The citation registry's `verificationNotes`** are empty on 34 of 43 records that assert a verified status (`src/evidence/citations.js`, locked with the Protocols tab).
- **Two findings were refuted** rather than fixed: the published calculator routes (`#/encounter/defuse3`, `#/encounter/tnk-dose`) all resolve, and they are gated on a diagnosis by design; and the creatinine-clearance display rounds across a threshold on purpose, with the unrounded value and a "below 30 before rounding" note beside it.

Everything else the review raised was closed in 7.18.0: the attestation now says when an examination cleared it; an
administration recorded without the agent is named on the case bar; a perfusion mismatch over a large core is no longer
read as imaging selection; the at-a-glance line reads as a hold whenever the case bar holds the dose; the STOP-BANG copy
carries its BMI and reads symmetrically at 35; the Canadian TIA score is shown on its own scale; every worksheet item
names the points it scores; mTICI 2b covers exactly half; the ABC/2 slice caution only fires where the unit is in doubt;
the disabled checkbox and the segmented control are drawn in both themes; the three count lines agree; the global search
no longer loads the eligibility engine; the precache row reports gzip; `benchmark_config.mjs` is gone; the copied
screening summary carries the Later detail (without a registry link, which stays a candidate's); and the closed group
says "not enrolling locally".

- **A second, independent review of 7.19.0** (five reviewers with no knowledge of the earlier rounds) found 14 defects; 13 were reproduced by a verifier and fixed in 7.20.0, and one — a claim that the SICAS card omits BASIS's corrections — was refuted. The earlier rounds had not covered the wake-up population limits, the ambiguous platelet band, glucose below 50 mg/dL, an applied score surviving unrelated edits, or the three layout faults; they are closed now with 65 new tests.

- **A second independent review of 7.20.0** (five reviewers, fresh angles: the written note, state and routing, cross-surface agreement, assistive-technology semantics, the offline and update path) found 15 defects, every one reproduced by a verifier and fixed in 7.21.0. The offline and update dimension returned none. Three were safety: cautions the screen showed that no note carried, and a frozen door clock. Closed with 20 new tests.

- **Five exhaustive sweeps of 7.21.0** replaced sampling with enumeration: every caution-shaped message against every note variant (134 enumerated, 129 triggered), 21,811 generated encounters against cross-surface invariants, every interactive control's semantics, 4,232 quantity statements, and every clipboard and URL path. 29 findings, 22 confirmed, all fixed in 7.22.0 with 60 new tests. The three blood-pressure cue families now live in one module both surfaces read, which closes the shape the sweeps kept finding rather than its instances.

## Engineering

- **The scroll-restore test on build runners — diagnosed and closed (7.22.2).** It failed about one run in three
  since 2026-12-26 and would not reproduce under CPU throttling, artificial load or a slow chunk. Pinning the suite
  to two cores, as those runners have, reproduced it on the second attempt, and the scrolls the test recorded ended
  in a scroll to the top that the restore had not asked for: "tapping the tab you are already on returns to the top"
  compared the tapped link against the rendered route, which lags the address bar, so the second of two quick taps
  read as a tap on the tab already open. The check reads the address bar now. Two earlier fixes stand on their own
  merits: the retry no longer depends on animation frames (7.22.0), and it has one thirty-second budget rather than
  a shorter one whenever nothing is being observed (7.22.1).

- **Size budgets:** 7.20.0 raised the ceilings again (initial 148 to 152 KB gzip, all JavaScript 306 to 312 KB gzip and 996 to 1008 KB raw) for the thirteen fixes of the December 26 review; `scripts/check-asset-budget.mjs` records the reason. Before the next raise, two parts could load later, neither for free: the note builder (6.7 KB less at first load, 2 KB more offline, and Copy waits for a second file) and the Encounter worksheets (up to 6.8 KB, but the identifier check before Copy reads them).
- **Latency limits (engineering-19):** the browser smoke test allows 40–46 s per run and 15–22 s per section; measured times are under 8 s and 4 s. Left loose on purpose: on December 26, 2026 a cold browser cache added twelve minutes to a build-runner job, and a tight limit would have turned that into a failed release rather than a slow one.
- **Real devices:** the recorded checks of install, launch and offline use ran in headless Chromium, not on a phone.
- **Unused code (ENG-7, ENG-8):** four scripts (`codemod-v7.mjs`, `crop-assets.mjs`, `lighthouse-pwa.sh`, `review-responsive.mjs`) and the export `TELESTROKE_MAP_LINK` in the locked `src/ProtectedProtocols.jsx` are used nowhere.
