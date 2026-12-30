# Remaining work

Open items only, checked against the code on December 30, 2026. Finished work is in the [changelog](CHANGELOG.md). Remove a line when it is done.

## The Encounter and Protocols tabs were removed

Both tabs were removed on 2026-12-30 in 8.0.0 at the owner's request. Their open items went with them: the 2022 ICH text on the Protocols tab, the October and December Protocols notes, the Encounter checks that Protocols did not mirror, the calculated dose in the note, the head CT and medication-list rules, and the Protocols copy buttons. The calculators that lived only in Encounter are now in Calculators. The last release with the tabs is 7.27.0.

## Owner decisions

Each item carries a recommendation from the review of December 2026. A recommendation is not a decision.

- **Content-Security-Policy (PWA-04):** none is set. The earlier reason was that a page-wide policy would also govern Protocols, which no longer exists.
  Recommendation (2026-12-28): add one. It limits where scripts may load from, not what the page says.
- **Shared origin (PWA-03):** other pages on `rkalani1.github.io` can write to this site's caches; only a separate domain would prevent that.
  Recommendation (2026-12-28): only worth a separate domain if anything else will be hosted on this GitHub Pages account. If this stays the only site there, the risk is theoretical.
- **mRS wording (copy-05, copy-07):** Trials and Calculators use different names and descriptors for the same scale. One agreed wording is needed first, because it changes copied text.
  Recommendation (2026-12-28): standardise on the modified Rankin 0–6 descriptors as the AHA publishes them, in Trials and Calculators together.
- **Old GitHub items:** issues #28, #30, #32, #109, #114, #215, #263, #271, #282 and #285 and pull requests #26, #113, #137, #141, #191, #194, #196, #214, #270 and #284 are already covered or were written for the app before the 7.0.0 redesign. The owner can close them.
  Recommendation (2026-12-28): close them with a one-line note naming what superseded each. They predate the 7.0.0 redesign and describe an app that no longer exists.

## Verified by enumeration

Checks that ran before 8.0.0 and still describe surfaces the site has. Repeat one when the code it covers changes.

- **Every empty, no-result and failed state (2026-12-27):** about 700 reached, including 146 zero-result screener
  combinations. Six defects, all fixed in 7.26.0.
- **What comes out of the printer (2026-12-27):** every surface outside Protocols printed at A4 and US Letter,
  portrait and landscape, in both themes, with the text of each page extracted and checked for content lost,
  clipped, garbled, duplicated at a page join or printed as a meaningless control. Eight faults, all fixed in
  7.25.1.
- **Every way a number reaches the app (2026-12-27):** all 44 numeric fields × 10 locales
  (en-US, en-GB, de-DE, fr-FR, es-ES, pt-BR, ru-RU, pl-PL, hi-IN, ar-EG) × comma and point decimals, grouped
  thousands, signs, spaces, Arabic-Indic, Devanagari and fullwidth digits, paste, autofill and trailing units —
  624 entries, plus the kilogram/pound toggle on every path that reads a weight. Nine defects, five of them
  safety, all fixed in 7.25.0.
- **Operating the app by keyboard alone (2026-12-27):** every flow completed without a pointer at two sizes — a
  trial screen to a study dialog, search, Evidence, every disclosure, the install sheet and a theme change. Three
  faults, two confirmed and fixed in 7.25.0; every flow completed.
- **A page left open for a shift (2026-12-27):** a twelve-hour session of 180 interaction cycles crossing
  midnight. No measure grew without bound — listeners, timers, observers, heap and DOM nodes all steady — and
  the app still computed correctly at the end. Two displayed ages were wrong; both fixed in 7.25.0.
- **Every surface at every width (2026-12-27):** 220 views × 67 widths × 2 themes × 2 text sizes = 60,112 rendered
  and checked combinations. Eleven faults, all fixed in 7.24.1; ten appeared only at 200% text.
- **Every scoring function (2026-12-27):** 53 of them, each compared with an implementation written from its published
  definition alone, over 6,076,300 inputs — the whole space where it is finite, a dense grid where it is not. One
  disagreement was reported (modified Fisher for no visible subarachnoid blood with IVH) and refuted against Frontera
  2006 and Claassen 2001: the scale is built from two findings, not five named pictures, so the app's grade 2 is right.
- **Every claim that cites a source (2026-12-27):** 2,484 citation-bearing statements, each checked
  against the paper or registry record it names. One finding, refuted. The 11 evidence items below remain unverifiable
  for want of a reachable full text, not because a check failed.

## Evidence

- **2026 ICH guideline (PMID 43202381):** only the abstract and two AHA slide sets were readable. With the full text, check the paraphrased recommendations, the levels of evidence that the slides omit (14 items on reversal, seizures, surgery and prognosis), any harm class for SBP below 130, the footnote on aPCC in the reversal figure, and the points still marked 2022 on six cards.
- **2026 adult rehabilitation guideline (PMID 42657476):** only the abstract and AHA's summary for physical therapists were read, not the full text or its correction (PMID 42932410). Three cards (motor recovery, poststroke primary care, rehabilitation access) use the summary, without classes or levels.
- **IVT contraindications in AHA/ASA 2026 (Table 8):** the table was not readable. The class for DOAC use within 48 h, quoted in Evidence, comes from two peer-reviewed papers; compare it with the table.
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

- **Calculators unmounts on leave while Trials and Evidence stay mounted** behind `hidden`. The asymmetry is real; the cost measured was about 13 ms of rendering when Calculators is reopened, and the mounted surfaces are what hold memory. No change made.
- **The unanswered Yes/No control in a worksheet** is drawn as a pale wash (`--paper-2` on `--card`, measured 1.11:1). Whether WCAG 1.4.11 applies to it is contested, and the project records an exemption for a control whose state is also named in text. Left for an owner decision.
- **The creatinine-clearance display rounds across a threshold on purpose**, with a "below 30 before rounding" note beside it.

## Engineering

- **Latency limits (engineering-19):** the browser smoke test allows 40–46 s per run and 15–22 s per section; on December 30, 2026 the measured times were about 2 s and under 1 s. Left loose on purpose: on December 26, 2026 a cold browser cache added twelve minutes to a build-runner job, and a tight limit would have turned that into a failed release rather than a slow one.
- **Real devices:** the recorded checks of install, launch and offline use ran in headless Chromium, not on a phone.
- **Unused code (ENG-7, ENG-8):** four scripts (`codemod-v7.mjs`, `crop-assets.mjs`, `lighthouse-pwa.sh`, `review-responsive.mjs`) are run by nothing. `review-responsive.mjs` was updated for the current pages in 8.0.0 and can be run by hand.
