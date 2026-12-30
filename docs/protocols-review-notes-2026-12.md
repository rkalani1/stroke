# Protocols tab: statements to review after the December 2026 guideline change

> **Historical.** The Protocols tab was removed on 2026-12-30 (8.0.0). These notes describe content that is no longer on the site and need no decision.

The Protocols tab is frozen. Nothing below was changed. Each item needs a decision by the protocol owner.

On December 17, 2026 the AHA/ASA published a new guideline for spontaneous intracerebral hemorrhage (Ziai et al., Stroke, PMID 43202381, https://doi.org/10.1161/STR.0000000000000541). It replaces the 2022 edition that the ICH protocol cites. The rest of the site now follows the 2026 edition, so the two disagree on the points marked "differs".

What was read: the PubMed abstract and the two slide sets published by the AHA (the clinical set gives the class; the nursing set gives class and level). The full text was not readable. Confirm every line against the full text before changing a protocol.

## ICH protocol

| Topic | Protocols now | 2026 AHA/ASA | Status | Where |
| --- | --- | --- | --- | --- |
| SBP target, presenting 150–219 | Target 140, keep 130–150 (quick reference: 2b, B-R) | Presenting 140–220: 130 to 140 within 30–60 min of starting treatment (1, A); 130 is the threshold for stopping treatment | Differs | `src/ProtectedProtocols.jsx` 719, 830, 1178, 1377; `src/components/QuickReference.jsx` 168 |
| Presenting SBP ≥220 | Lower about 20% (never more than 25%) in the first hour, then 140–160 | Above 220: slower titration to 130–140, or a first drop of less than 30%, to about 160–180 (2a, B-NR) | Differs | `src/ProtectedProtocols.jsx` 719, 830, 1178, 1378 |
| Presenting SBP 140–149 | Do not actively lower below 150 | Included in the range to treat (140–220) | Differs | `src/ProtectedProtocols.jsx` 719, 830, 1178 |
| Large or severe ICH, or surgery | Benefit of intensive lowering not established (2b, C-LD) | 130–140 can be reasonable (2a, C-LD) | Differs | `src/components/QuickReference.jsx` 168 |
| SBP below 130 | 3: Harm (B-R) | The slide sets do not repeat this grade | Check full text | `src/components/QuickReference.jsx` 168 |
| Time goals | Start within 2 h of onset, target within 1 h (2a) | From arrival: CT ≤25 min, first antihypertensive ≤60 min, reversal ≤60 min, neurosurgical consultation ≤60 min; SBP target ≤30 min from starting treatment (2a, C-EO) | Differs | `src/components/QuickReference.jsx` 168 |
| Warfarin, INR ≥2.0 | 4F-PCC plus vitamin K (1, B; vitamin K 1, C-LD) | 4F-PCC 25–50 IU/kg (1) plus IV vitamin K (1) | Same class; edition label is old | `src/ProtectedProtocols.jsx` 1261; `src/components/QuickReference.jsx` 179 |
| Warfarin, INR 1.3–1.9 | Fixed 4F-PCC 2,000 units (2b) | 4F-PCC 10–20 IU/kg (2b) | Dose differs from the fixed local dose | `src/ProtectedProtocols.jsx` 1262–1263; `src/clinical/reversal-dose.js` 20–30 |
| Dabigatran | Idarucizumab (2a) | Idarucizumab (2a) | Same | `src/ProtectedProtocols.jsx` 1277 |
| Factor Xa inhibitors | 4F-PCC (2b, B-NR) | 4F-PCC or activated PCC (2b) | Same class; edition label is old | `src/ProtectedProtocols.jsx` 1288 |
| Heparins | Protamine: UFH 2a, LMWH 2b | UFH 2a, LMWH 2b | Same | `src/ProtectedProtocols.jsx` 1303, 1305 |
| Platelets, desmopressin | 2022 classes | Not in the slide sets | Check full text | `src/ProtectedProtocols.jsx` 1363–1365; `src/components/QuickReference.jsx` 184 |
| Cerebellar ICH | Evacuation ± EVD if ≥15 mL, deterioration, compression or hydrocephalus (1, B-NR) | Same criteria, urgent evacuation ± EVD (1) | Same class; edition label is old | `src/ProtectedProtocols.jsx` 838, 1196, 1399, 1411; `src/institutional-protocols.js` 90; `src/components/QuickReference.jsx` 190 |
| Large IVH, impaired consciousness | EVD (1, B-NR) | EVD (1, B-NR); new: EVD plus thrombolytic within 72 h for mortality (2a, B-R), within 48 h for function (2b, B-R) | New option missing | `src/ProtectedProtocols.jsx` 1398; `src/components/QuickReference.jsx` 191 |
| Lobar ICH 30–80 mL | Local screen: age 18–80, NIHSS >5, GCS 5–14 | GCS 5–14, mRS 0–1, age <80, moderate to severe deficit: minimally invasive evacuation within 24–48 h (1), or stereotactically guided craniotomy within 24 h (1) | Class is higher than in 2022 | `src/ProtectedProtocols.jsx` 1212, 1225; `src/institutional-protocols.js` 94; `src/components/QuickReference.jsx` 192 |

Two smaller points on the same protocol:

- The evacuation screen asks for NIHSS >5. ENRICH excluded NIHSS below 5, so a score of 5 was eligible (NCT02880878). The Encounter uses NIHSS ≥5.
- The protocol calls for more PCC when INR stays above 1.5. The ESO/EANS 2025 consensus aims for INR below 1.3 within 1 h; the 2026 AHA/ASA bundle notes use below 1.5.

## Ischemic stroke

- **DOAC within 48 h:** the protocol treats it as an exclusion for thrombolysis (`src/institutional-protocols.js` 719) and links the 2019 AHA/ASA guideline. The 2026 edition (PMID 41582814) replaced it. Peer-reviewed papers report that it now classes DOAC use within 48 h as a relative contraindication (for example PMID 43168464); the guideline's own table was not readable. The Encounter keeps the local rule and says that the 2026 class is different.
- **Bleeding after thrombolysis:** the quick reference cites the 2019 guideline (`src/components/QuickReference.jsx` 14, 218).
- **Early aspirin:** Protocols do not state aspirin within 48 h of ischemic stroke (AHA/ASA 2026, 1, A).

## Evidence records locked together with Protocols

`src/evidence/recommendations.js`, `claims.js` and `citations.js` share the Protocols source lock, so they were left as they are. They still hold the 2022 ICH classes, the 2021 ticagrelor criterion of ≥30% stenosis (the 2026 stroke guideline uses ≥50%) and an andexanet note that describes the US withdrawal as unfinished (the FDA license was revoked as of December 23, 2025; Federal Register, December 4, 2026, 91 FR 79711). No Protocols card shows these records today, but the public files under `data/atlas/` are built from them.

Updating them needs the owner's approval, a new source lock and a new rendered snapshot.
