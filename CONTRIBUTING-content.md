# Maintaining Encounter evidence

The maintained product contains a synthetic Encounter workflow held in memory
(an opt-in setting keeps it in the browser tab for up to 12 hours), embedded tools, protected example protocols, restored Trials, a comprehensive topic-organized Evidence library and source/limits access.
The old bulk recommendation extraction, Education and teaching PDFs remain retired. Their full committed history is at
`archive/pre-encounter-first-20261001-4f8e99d`.

Trials uses `src/evidence/screenerTrials.json`, its pure evaluator, and canonical reference-table projections. Original dated verification records and missing criteria remain visible; restoring a study does not verify present recruitment or local activation. `data/trials.json` is the maintained machine-readable projection.

Edit canonical records: `src/clinical/claims.json` for shared wording,
`src/clinical/workspace-sources.json` for tool identities/limits, retained
`src/evidence/{recommendations,claims,citations}.js` for their supporting closure,
and `content/calculators/registry.json` for retained tool contracts. The six
`src/guidelines/*.json` files are explicitly bounded projections. Their original
source review/correction warnings remain applicable; archived full-transcription
coverage is retained as provenance, never advertised as subset completeness.

Evidence topics live in `src/reference/*-topics.json` and `expanded-*.json`; completed study cards are in `studies.json`; their optional `later` line holds results published after the primary report (follow-up, secondary or pooled analyses), never the primary result. Maintain a clinical `category`, care settings, concise review questions, source access scope and applicability limits. `coverage.json` maps each archived document to current topic IDs. The shared reader merges bibliographic sources without importing historical recommendations. Add or correct publication identity from primary sources; retain older companion editions with explicit limits. Calculator presentation records are generated into the same offline resource; scoring helpers stay canonical JavaScript with independent boundary tests.

When a guideline is replaced as a whole, keep its record in `coverage.json` and
add `supersededBy` with the PMID or DOI of the new edition. Partial replacements
and corrections stay in the `access` note. The field is set by hand;
`npm run content:currency` then lists every topic recommendation and source
projection that still quotes the old edition. It does not read card prose, claims
or Protocols text, so search `src/` for the old edition's name too.

A moved file, generated endpoint or successful build is not a clinical review.
Preserve actual review dates, missing-date states, original applicability and
source-access/correction limitations. Verify any clinical change against the
primary source. Protected protocols require their existing unchanged locks and
release requirements. Do not silently rewrite their wording.

Run `npm run evidence:validate`, `npm run content:validate`,
`npm run validate:citations`, `npm run validate:pmids`,
`npm run validate:inline-citations`, and `npm run check:clinical-claims`.
`npm run content:currency` reports old review dates for the maintained Encounter
and protocol sources and lists superseded guidelines; it is advisory unless run
as `content:currency:strict`. It reads local files, so it cannot see a new edition
by itself: the `currency-watch.yml` workflow checks the trial registry weekly and
new stroke literature, retractions, drug labels and source links monthly, and
opens an issue for review. Metadata checks are not clinical validation. Run
focused calculator/state tests and the protected locks too.

Regenerate `npm run agent:assets` and verify `npm run agent:assets:check`.
It produces the maintained API, stable checksums and machine manifests plus
legacy retirement envelopes. Never restore broad corpora through a build.
Old JSON URLs contain `_meta.status: "retired"`, null `data`, and archive and
replacement pointers; clients must inspect that status even when Pages returns
HTTP 200. The MCP README records deliberate tool compatibility changes.

The clinical occurrence checker remains active. Reconcile moved or retired
occurrences with reasons and the archival ref; preserve canonical/source hashes
unless a reviewed source projection changed. Never blanket-reset baselines or
remove guard requirements to pass a build. Production publishing must use the
retained-output allowlist so raw source documents, historical downloads and
maintenance files do not become active public reference content.
