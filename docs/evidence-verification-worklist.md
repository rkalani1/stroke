# Maintained evidence verification

The broad trial/guideline/teaching verification backlog is retired at `archive/pre-encounter-first-20261001-4f8e99d`. It is not a current maintenance obligation or public API.

Current obligations are the Evidence records in `src/reference`, the trial records in `src/evidence`, the `src/guidelines` projections, the canonical clinical claims and the calculator source identities in `src/clinical`. See `CONTRIBUTING-content.md`, `docs/maintained-source-projections.json` and `docs/source-limits.md` for exact dependencies and unresolved access/correction limitations. Missing clinical review dates remain explicit.

Before changing a retained claim, verify its primary publication/label, population, endpoints, recommendation context, units and exclusions, then reconcile every mapped consumer. Identifier/schema validation alone cannot establish clinical correctness. Do not clear source limitations or advance lastReviewed because a build, metadata lookup, retirement or test ran.

Run `npm run content:validate`, `npm run content:currency`, `npm run check:clinical-claims` and every affected arithmetic, state and browser test.
