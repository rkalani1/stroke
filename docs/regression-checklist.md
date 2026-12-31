# Regression checks

Before merge or deployment, run the required commands in [CONTRIBUTING.md](../CONTRIBUTING.md) and read their results.

- **Pages.** The site opens on Calculators. Trials and Evidence are one tap away, FTE is under More, and Map and OpenEvidence open new browser tabs. Navigation, back and forward keep entries. Links to a worksheet open it and focus its first field. Links to an old Encounter calculator open the same worksheet. Protocol links and other old Encounter links open "Page retired".
- **Unknown stays unknown.** An empty or invalid entry never becomes a negative or a zero, and a partial score is never shown as a total. The NIHSS needs every item; untestable items are counted, not scored. Clearing a field clears the result.
- **Shared entries.** Age, sex, weight and height are the same in every worksheet. New patient clears them and every answer after a confirmation. Cancelling keeps everything. The caution for old entries appears two hours after the first one, at the top, in every open worksheet and in the phone's result bar, and stays until New patient or Same patient.
- **Doses and screens.** Dose, population, units, cap and rounding stay as published. The dose names its weight. The same weight in kg and lb gives the same dose. A trial screen is not treatment eligibility, and a severity score is not a prognosis.
- **Copy.** Copied text matches the result on screen and carries its cautions, limits and source. An edit withdraws an earlier copy message. A blocked clipboard offers the text to select.
- **Trials.** Classification and onset start unknown. Unmodeled criteria stay listed to confirm. A study that is closed or not verified cannot become a candidate. Screener, Tables and Database use the same records. A `verificationDate` changes only when that record was read again.
- **Privacy.** The public build is synthetic on every host. No entry reaches a URL, the network, a cache, a log or browser storage. An encounter kept by a version up to 7.27.0 is deleted at the next start. Private builds stay outside the deployed tree.
- **Retired content.** Retired source and download URLs are absent from the staged site. Retired JSON endpoints return null data and `_meta.status: "retired"`.
- **Offline and updates.** A complete online installation makes every page work offline. An update waits for the user. A failed, interrupted or mixed download keeps the working version. A second open tab blocks activation. Other caches of the origin are left alone.
- **Layout.** Check 360, 390, 768 and 1440 px, light and dark, focus, labels, 44 px touch targets and simulated 200% zoom. Chromium simulations do not establish physical-device behavior or accessibility certification.

After publication, live parity and the live smoke test must pass; an open PR is not a live release.

Before a release, set the rollback line in README.md to the release that this one replaces, with its commit.
