# Evidence ledger: release 7.14.0 (accessed 2026-12-10)

Every clinical addition in 7.14.0, with the primary source it was checked against on 2026-12-10. The Protocols tab, its locks and its snapshot are unchanged.

## Method

- **Guideline recommendations** come from the repository's archived, source-compared transcriptions (`archive/pre-encounter-first-20261001-4f8e99d`, `data/guidelines/*.json`, reviewed 2026-09-30). Class, level, strength and certainty are copied as transcribed; the archive's grading notes ("Quality of evidence…", "Source note…") are removed and never shown as guideline text. AHA class 3 keeps its archived note (Harm or No Benefit). ESO GRADE items show the strength ESO prints (Strong or Weak) with their certainty; ESO expert consensus statements are shown as "Ungraded statement · Expert consensus". ICAA/WSO 2025 items keep their native Strong/Weak strength with no certainty grade. As before, the stored wording is the transcription's close rendering of each recommendation, anchored by its ID and page; check the source before quoting it verbatim.
- **Study cards** use only numbers in the PubMed abstract (efetch, 2026-12-10).
- **Calculators** were checked against the primary publication, its published table or the current U.S. label, as listed below. Anything that could not be checked was not built.
- **Trials references** come from the full ClinicalTrials.gov API v2 record of each study, read 2026-12-10. Sponsors and site lists are not stored (institution-clean rule).

## Evidence

| Change | Source | What was read |
|---|---|---|
| ICH management, surgery, expansion/IVH and reversal cards: 18 ESO/EANS 2025 items (GRADE and expert consensus) | [ESO/EANS ICH guideline 2025, PMID 40401775](https://pubmed.ncbi.nlm.nih.gov/40401775/) | Archived transcription; PubMed record |
| CAA card: 7 ICAA/WSO 2025 items (Boston v2.0, antithrombotics, BP ≤130/80, NSAIDs) | [ICAA/WSO CAA statement 2025, PMID 40721902](https://pubmed.ncbi.nlm.nih.gov/40721902/) | Archived transcription |
| PFO, AF prevention, lipids, BP, sICAS, dissection, APS, sickle cell cards: AHA 2021 items | [AHA/ASA secondary prevention 2021, PMID 34024117](https://pubmed.ncbi.nlm.nih.gov/34024117/) | Archived transcription (full PDF reconciled) |
| PFO card: ESO 2024 PASCAL-based closure items | [ESO PFO guideline 2024, PMID 38752755](https://pubmed.ncbi.nlm.nih.gov/38752755/) | Archived transcription |
| aSAH critical care: 6 AHA 2023 items (euvolemia, hypervolemia harm, BP elevation, statin and magnesium no benefit, prophylactic augmentation harm) | [AHA/ASA aSAH 2023, PMID 37212182](https://pubmed.ncbi.nlm.nih.gov/37212182/) | Archived transcription |
| New topic: chronic subdural hematoma and MMA embolization | [EMBOLISE 39565988](https://pubmed.ncbi.nlm.nih.gov/39565988/), [MAGIC-MT 39565989](https://pubmed.ncbi.nlm.nih.gov/39565989/), [STEM 39565980](https://pubmed.ncbi.nlm.nih.gov/39565980/) | Abstracts |
| New topic: cerebral hyperperfusion syndrome | [CAS meta-analysis 30196814](https://pubmed.ncbi.nlm.nih.gov/30196814/), [CEA vs CAS meta-analysis 28991720](https://pubmed.ncbi.nlm.nih.gov/28991720/) | Abstracts |
| New topic: carotid web | AHA 2021 recs 136–137; [Ann Neurol 2025 meta-analysis 40503762](https://pubmed.ncbi.nlm.nih.gov/40503762/); [Stroke 2018 review 30571430](https://pubmed.ncbi.nlm.nih.gov/30571430/) | Transcription; abstracts |
| New topic: young or cryptogenic stroke testing | AHA 2021 recs 10, 119, 134, 135 | Transcription |
| Study cards (18) | [CHOICE-2](https://pubmed.ncbi.nlm.nih.gov/42096239/), [ANGEL-TNK](https://pubmed.ncbi.nlm.nih.gov/40616323/), [PEARL](https://pubmed.ncbi.nlm.nih.gov/42262770/), [PRISMS](https://pubmed.ncbi.nlm.nih.gov/29998337/), [ESCAPE-NA1](https://pubmed.ncbi.nlm.nih.gov/32087818/), [CONVINCE](https://pubmed.ncbi.nlm.nih.gov/38857611/), [CHANCE-3](https://pubmed.ncbi.nlm.nih.gov/38925803/), [SPS3](https://pubmed.ncbi.nlm.nih.gov/22931315/), [REDUCE](https://pubmed.ncbi.nlm.nih.gov/28902580/), [FOCUS](https://pubmed.ncbi.nlm.nih.gov/30528472/), [AFFINITY](https://pubmed.ncbi.nlm.nih.gov/32702334/), [EFFECTS](https://pubmed.ncbi.nlm.nih.gov/32702335/), [CHARM](https://pubmed.ncbi.nlm.nih.gov/39577921/), [BASIS](https://pubmed.ncbi.nlm.nih.gov/39235816/), EMBOLISE, MAGIC-MT, STEM, [SINGLE-AF](https://pubmed.ncbi.nlm.nih.gov/42663303/) | Abstracts |
| AF prevention summary: SINGLE-AF sentence (primary prevention only) | SINGLE-AF abstract | Abstract |

## Calculators

| Worksheet | Source checked |
|---|---|
| CHA₂DS₂-VA | [2024 ESC AF guidelines, PMID 39210723](https://pubmed.ncbi.nlm.nih.gov/39210723/) definition |
| Canadian TIA Score | [Perry et al., BMJ 2021](https://pubmed.ncbi.nlm.nih.gov/33541890/): Table 1 weights (total −3 to 23) and Table 4 bands, [PMC text](https://pmc.ncbi.nlm.nih.gov/articles/PMC7859838/) |
| RACE | [Pérez de la Ossa et al., Stroke 2014](https://pubmed.ncbi.nlm.nih.gov/24281224/): item ranges and ≥5 cut-point (abstract); descriptors from published RACE cards citing it |
| LAMS | [Llanes et al., 2004](https://pubmed.ncbi.nlm.nih.gov/14691787/); ≥4 threshold from [Nazliel et al., Stroke 2008](https://pubmed.ncbi.nlm.nih.gov/18556587/) |
| FAST-ED | [Lima et al., Stroke 2016](https://pubmed.ncbi.nlm.nih.gov/27364531/): ranges and ≥4 cut-point |
| Boston criteria v2.0 | [Charidimou et al., Lancet Neurol 2022](https://pubmed.ncbi.nlm.nih.gov/35841910/): probable and possible rules |
| AHA 2026 EVT recommendation map | Stored `src/guidelines/ais-2026.json` (ais-2026-114 to -123), pinned by test |
| DOAC label dose check (AF) | Current U.S. labels: Eliquis 08/2026 (2.1, 2.6), Xarelto 03/2026 (Table 1, 8.6), Pradaxa capsules 06/2025 (2, P-gp), Savaysa 10/2023 (1.1, 2.1, 8.6) |

**Not built.** SMASH-U: the original category definitions (the systemic-disease platelet cutoff, the hypertension definition and the assignment order) could not be read from the primary paper in this session, and a secondary source suggests an adapted order differs from the original. A structured mRS interview: no instrument's full questionnaire was available to verify against.

## Trials

Eleven reference-only profiles (not screened): ESTER-DOAC (NCT07621796, not yet recruiting), EVEREST (NCT07356284), autologous mitochondria (NCT04998357), ORION (NCT06990867), ReMEDy2 (NCT05065216), BLOCK-SAH (NCT06008795), HARNESS (NCT05591196), REACT-AF (NCT05836987), ROXI-INCLINE (NCT07430956), STAR (NCT04994756) and the CADASIL cohort (NCT05677880). Each records the overall registry status and last-update date as read on 2026-12-10; local activation is not assessed.

**Not built.** A "site listed on registry" field would name institutions, which the institution-clean rule and the leak guard forbid. A "recently closed" archive would restore CAPTIVA and CAPPRICORN-1, which the owner removed. An aSAH classification in the screener would need SAH facts and refiner items for every screened study; BLOCK-SAH stays a reference.

## Encounter

- Joint Commission STK measures at discharge use the names on [the Joint Commission stroke measure list](https://jointcommission.org/measurement/measures/stroke) (STK-1, -2, -3, -5, -6, -8, -10); the checklist is documentation, not abstraction.
- Asundexian plan checks follow the November 2026 U.S. label already cited on the OCEANIC-STROKE card.
- The post-thrombolysis neuro-check schedule reuses `computeNeurocheckSchedule` (q15 min × 2 h, q30 min × 6 h, hourly to 24 h).

## Verification pass (7.14.1, 2026-12-10)

Every 7.14.0 addition was re-checked against its primary source after release.

- **Recommendations:** all 73 archive-derived items on the site (the 63 new ones and 10 earlier AHA 2021/2023 items) match the archived transcription in text, class, level and page. ESO grades were compared with the printed tables ([ESO/EANS ICH 2025, Table 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC12098356/); [ESO PFO 2024, Table 12](https://pmc.ncbi.nlm.nih.gov/articles/PMC11569559/)): strength and certainty agree, but ESO prints "Weak", which 7.14.0 showed as "Conditional". **Corrected** to Weak (10 items).
- **Study cards and new topics:** every number in the 18 cards and the three trial-based topics was matched to its PubMed abstract by script; no mismatch (the only unmatched tokens were guideline years, "8 countries" written as "eight", and the derived "first 1–2 days" from an onset IQR of 8–36 h).
- **Calculators:** FAST-ED items ([PMC4961538](https://pmc.ncbi.nlm.nih.gov/articles/PMC4961538/)), LAMS items ([PMC2743906](https://pmc.ncbi.nlm.nih.gov/articles/PMC2743906/)), Boston v2.0 rules and thresholds ([PMC9389452](https://pmc.ncbi.nlm.nih.gov/articles/PMC9389452/)) and Canadian TIA weights and bands confirmed. **Improved:** the Boston white-matter thresholds (>20 CSO perivascular spaces in one hemisphere; >10 bilateral subcortical FLAIR dots) and the CHA₂DS₂-VA item definitions (ESC 2024 heart failure, hypertension, diabetes and vascular disease, including significant CAD on imaging and complex aortic plaque) are now in the field labels.
- **Trials:** all eleven profiles re-read from the live registry: status and last-update dates unchanged; every number in the stored criteria appears in the registry record.
- **Encounter:** STK names match the Joint Commission list; "STK-5 … day two" now matches its wording. The [Sunharbo label](https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/221291Orig1s000lbl.pdf) limits use to noncardioembolic stroke but states no separate AF restriction; **corrected** the asundexian check, which said "not for AF".
