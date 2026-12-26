# Release 7.16.0: what shipped, what is open for the owner (2026-12-25)

Live: https://rkalani1.github.io/stroke/ · commit `ade90c3c` on `main` · [PR #288](https://github.com/rkalani1/stroke/pull/288)

## Verified on the public site after the deployment

- 44 published files identical to the merged commit.
- The pages open, no page error, and a typed "0615AM" over an evening time stores 06:15, "2359" stores 23:59.
- Evidence shows the 2026 ICH target (130–140 within 30–60 min, AHA/ASA ICH 2026 · COR 1); the Protocols tab still shows the 2022 range (target 140, keep 130–150), unchanged.
- Live Smoke Audit passed by hand after the deployment: 38 of 38 browser checks, 86 of 86 citation identifiers, 43 citation rows. It closed the open alert, [issue #286](https://github.com/rkalani1/stroke/issues/286). One advisory warning: link.springer.com answered 503 for one citation, which the audit reports as a warning and not a failure.
- Every check on `main` is green, the Protocols tab preservation lock included.

## The Protocols tab

No file of the Protocols tab was changed. Its source lock, its example-content snapshot and the rendered comparison all pass: 26 of 26 states on desktop, phone and tablet, 46 captures each.

## Decisions for you

1. **Decided on December 26, 2026: leave as released.** The case bar holds the dose only once the other IVT entries are complete. Until then a dose stands beside a BP of 185/110 or more, a glucose outside 50–400 mg/dL or a deficit recorded as non-disabling. BP and glucose are flagged in their own cells; a non-disabling deficit is not. The safety reviewer had recommended holding the dose at once; the owner chose to keep the released behaviour, so no change was made and the question is closed.
2. **After the reperfusion window** (no treatment open any more) only 220/120 or above is flagged. This follows AHA/ASA 2026 and is the one place where the bar warns less than 7.15.3 did.
3. **A head CT timed before the LKW** shows a caution but does not hold the IVT screen.
4. **"DOAC", "NOAC", "LMWH" and "blood thinner"** typed in the medication list hold nothing, because a "no DOAC" would then hold the dose as well.
5. **The copied note does not carry the calculated dose** before treatment, so that a calculated dose cannot be read as a given one.
6. **The 10% tolerance** for a recorded dose, and the prompts at ASPECTS 5 or less and baseline mRS 2 or more, are the audit's proposals, not guideline numbers.
7. **Evidence records locked together with Protocols** (`src/evidence/recommendations.js`, `claims.js`, `citations.js`) still hold 2022 ICH classes, 2021 DAPT text and the old andexanet status. Correcting them needs your approval because they are inside the lock.
8. **Protocols does not know the new Encounter checks:** the dose hold by time since LKW, the BP cues for low values and beyond 24 h, glucose below 60 mg/dL, the extra anticoagulant and anti-amyloid names, and the check of a recorded dose.

## What could not be read, and what rests on it

- The full text of the 2026 AHA/ASA ICH guideline: only the abstract and the two AHA slide sets. Recommendations are paraphrased, and a level of evidence appears only where a slide shows one.
- The 2026 rehabilitation guideline, Table 8 of the 2026 ischemic stroke guideline, the 2026 primary-prevention recommendations and several correction notices.
- US drug label pages, and the original HAS-BLED and modified Fisher papers.

`REMAINING-WORK.md` lists these with what depends on each.
