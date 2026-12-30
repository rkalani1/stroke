# Bounded clinical statement trace

`src/clinical/claims.json` and its registry retain existing shared dose and prognosis-safety statements. Original clinical review dates remain unchanged. The five source projections in `src/guidelines/` support the calculators. No individualized prognosis output is enabled.

`docs/clinical-claim-occurrences.json` maps four rule groups. Active occurrences preserve their exact excerpts/fingerprints and canonical, excluded or manual-review dispositions. Removed occurrences/PDF exports retain explicit archival provenance; their absence is checked against the retirement inventory rather than silently resetting fingerprints. The Telestroke Map is a separate site.

Run `npm run check:clinical-claims` and `npm run content:validate` after changes. The trace fails on an unexplained active occurrence/source change or invalid retirement. Review each affected consumer and primary source before changing fingerprints. Never regenerate every fingerprint at once, and never use a passing check as clinical validation. PDF generators and the broad seeded corpus are retired, preserved only at `archive/pre-encounter-first-20261001-4f8e99d`.

`docs/maintained-source-projections.json` records exact source selections and original review/correction provenance. `docs/source-limits.md` identifies unresolved corrections and access limits. Build/archival timestamps do not refresh clinical review dates. Arithmetic changes require independent expected-value tests and authoritative applicable source/label review; recommendation changes require population, missing-data and safety review as well.
