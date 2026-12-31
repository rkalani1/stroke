# CHANGELOG

## v8.3.0 — 2026-12-31 — December device alerts and an evidence update

- **FDA device alerts now lead their cards.** The appendage closure card carries the December 2026 alerts on WATCHMAN FLX delivery sheaths and
  ECLIPTIS clips. The neurointerventional card carries two on Philips Allura and Azurion angiography systems.
- **Blood pressure**: two newly approved add-on drugs (baxdrostat and lorundrostat) and the approved triple pill, with
  potassium and sodium added to the monitoring advice.
- **Recovery**: swallowing therapy, supported communication, hearing checks and mirror therapy, from AHA summaries of the
  2026 rehabilitation guideline.
- **Chronic subdural hematoma**: the card now says that a correction to MEMBRANE exists and could not be read.

## v8.2.0 — 2026-12-31 — Drug doses in Evidence

- **Three cards now carry doses**: blood pressure drugs (labetalol, nicardipine, clevidipine), reversal of
  anticoagulants, and bleeding or angioedema after thrombolysis. Each dose shows its limits and links to its source.
- **The cards say what the doses rest on.** The blood pressure doses come from reviews and trial protocols, not a
  current guideline. Most reversal doses are 2016 recommendations that NCS/SCCM reprinted in 2026.
- **No epinephrine dose is given** for angioedema after thrombolysis, because no source for one could be verified.

## v8.1.0 — 2026-12-31 — A simpler top bar

- **Map is a tab, next to Calculators.** It opens the telestroke map in a new browser tab.
- **OpenEvidence has its own button in the top bar.** It opens in a new browser tab.
- **The FTE calculator moved under More.** Its address, `#/fte`, is unchanged.
- **The UpToDate Expert AI link is gone**, from the page and from search. The row of outside links under the bar is gone too.

## v8.0.0 — 2026-12-30 — The Encounter and Protocols tabs are removed

- **The Encounter and Protocols tabs are gone.** The Protocols tab still showed 2022 ICH guidance, and the Encounter
  tab cost more upkeep than its use justified. The site is now Calculators, Trials, Evidence and FTE.
- **The calculators that lived only in Encounter moved to Calculators**: NIHSS, GCS, ICH volume, ICH score, creatinine
  clearance, tenecteplase and alteplase dose, the DAWN and DEFUSE 3 criteria, the large-core trial criteria and the
  acute DAPT screen. Their arithmetic and thresholds are unchanged except for the fixes below.
- **Age, sex, weight and height are entered once** and shared by every calculator that asks for them. A reload clears all
  entries. Nothing is stored or sent.
- **Old entries carry a caution.** Two hours after the first entry the Calculators page asks whether this is a different
  patient, at the top and beside each open result. New entries do not dismiss it. New patient also clears the trial screener.
- **A dose names its weight**, on screen and in the copied text. No dose shows while a number is still being typed.
- **Removed with the tabs, and not replaced**: note generation, the case bar and time clocks, blood pressure targets,
  reversal dosing, the thrombolysis checklist, the wake-up stroke screen and the quick-reference cards.
- **The trial screener takes its own entries.** It no longer imports facts from Encounter.
- **Evidence cards no longer point to the removed pages.** They name the local protocol for contraindications and drug
  doses. Searches for thrombolysis contraindications open the reperfusion overview.
- **Fixes to the moved calculators**: a BMI of exactly 30 no longer adds an adjusted-weight estimate, the trial screens
  refuse a volume or age outside its field's range, and 350 kg shown in pounds is no longer marked invalid. Scrolling over
  a number field no longer changes the number.
- **Old links still work where they can.** Links to an Encounter calculator open it in Calculators. Links to a protocol
  open a page that says it was removed. An encounter that an earlier version kept in the browser is deleted.

## v7.27.0 — 2026-12-29 — An FTE calculator tab

- **A sixth tab, FTE, totals faculty effort for one year**: stroke/telestroke shifts, clinic half-day sessions
  (44 a year is 10%), inpatient weeks at three weights, consult weeks, protected or administrative time and research. The total updates as
  entries are typed. An entry out of range is marked and the total withheld, never computed without it.
- Services are named by their weight, not by site, so the public build stays institution-neutral. The page says it
  uses example weights and is not official staffing or finance guidance.
- It is a planning tool, separate from the Encounter: it reads and writes no encounter data. Entries stay in memory
  and are cleared by a reload. No clinical content changed.

## v7.26.0 — 2026-12-28 — A kept encounter belongs to one window

A seventh round enumerated four things nothing had looked at: what two windows of the app do to each other, what
a screen reader actually announces step by step, the generated note across all 224 diagnosis × context × format
combinations, and some 700 empty, no-result and failed states. Twenty-five defects.

- **A duplicated tab inherited the whole kept encounter.** Chromium clones a tab's storage into "Duplicate tab",
  "Reopen closed tab" and session restore, so a second window mounted with the previous patient's weight, blood
  pressure, glucose, last known well, CT review and history — announced as "restored from this tab", where nothing
  had been entered — and the tenecteplase dose was then computed on that weight. A kept copy must now prove it
  belongs to the window reading it: a single-use claim, checked between live windows, and a copy that cannot prove
  it is cleared and the reason given. Where nothing can settle it, the banner no longer claims provenance it does
  not have.
- **A copy confirmation no longer outlives the clipboard.** "Copied ✓" stood in one window while another window's
  note sat in the clipboard, so patient B's note could be pasted into patient A's chart.
- **A refused number keeps the value already recorded.** Typing something unreadable over a recorded blood
  pressure blanked it, leaving the pre-thrombolysis check with nothing to check.
- **A recorded anticoagulant reversal reaches the note**, and the team handoff carries the pre-thrombolysis blood
  pressure and the documenting clinician it was dropping.
- **Nine quieter announcements**, including a silent score withdrawal and an eight-message burst on choosing the
  diagnosis, and six empty or failed states that said nothing or named the wrong remedy.

## v7.25.1 — 2026-12-27 — What is on the screen is what comes out of the printer

A clinical note goes into a chart and a card gets carried, so every surface was printed at A4 and US Letter,
portrait and landscape, in both themes, and the text of each page extracted. Eight faults.

- **The Trials eligibility table printed no criteria at all.** Paper took the card list, whose criteria sit in a
  closed disclosure, instead of the table.
- **A note long enough to cross a page break printed garbled**, because a textarea does not fragment between
  pages. Every text field now prints a copy of its text that does.
- **An encounter restored after a reload printed without the entries it had restored**, because the sections
  holding them were collapsed. A collapsed section that holds an entry now opens for print; one that holds
  nothing, and a reference block, stays shut.
- **Printing no longer closes the disclosures the clinician had opened** — nor does resizing across the pane
  breakpoint, which closed them too.
- **The printed Encounter carries the window verdict** instead of telling the reader to look at a case bar that
  does not print. **The generated note prints on its own pages.** The search dialog no longer stamps itself on
  every page, and a heading is no longer stranded at the foot of one.

Each fix was checked the other way too: the screen is unmoved at the default text size.

## v7.25.0 — 2026-12-27 — Every number is read the way it was typed

Driving all 44 numeric fields under ten locales with comma decimals, grouped thousands, other numeral systems,
pasted and autofilled values found that the app was recording numbers the clinician did not write — 216 of 624
entries, with no message. This is the most serious fault this review has found.

- **A comma decimal was recorded as a ten-times-larger number, everywhere.** A weight typed "7,5" was recorded as
  75 kg, and the tenecteplase dose read 18.75 mg instead of 1.88 mg. Typed "7.5" the app correctly warns that the
  weight is implausible for adult dosing — so the comma was exactly the keystroke that defeated the guard written
  to catch this. On the laboratory fields the wrong value landed inside the accepted range: an INR of "1,2" became
  12 and held thrombolysis for a coagulopathy the patient did not have; a creatinine of "1,2" became 12 mg/dL and
  the clearance 6.5 mL/min instead of 64.8.
- **Numbers from other keypads were dropped silently.** Arabic-Indic and Devanagari digits left the field empty
  with no message, because the browser does not report them as bad input.
- **One reader now sits in front of every numeric field.** It keeps what was typed — a keypad in any numeral
  system, a paste and dictation all go through it — folds the digits, and reads a comma decimal as a decimal. Where
  an entry genuinely reads two ways, it is refused and the clinician is told, the way an ambiguous local time
  already is. No dose is ever computed from a number nobody wrote.
- **The ABC/2 unit caution now fires at exactly 15 cm**, the value a ten-times slip of 1.5 lands on and the one the
  old "above 15 cm" test missed.
- **Four more.** The screener no longer confirms an interval it could not read. The two weight units round-trip,
  and one selection reaches every surface. A keyboard user is told when a score replaces one in the Encounter. The
  restore banner and the registry age stay right after hours on one page.

## v7.24.1 — 2026-12-27 — Every surface reflows at 200% text zoom

Rendering all 220 views across 67 widths, two themes and two text sizes — 60,112 combinations, each checked for
overflow, overlap, clipping, touch-target size and a horizontal scrollbar — found eleven faults, ten of them only
when the text is doubled. A clinician who enlarges the text has to be able to read and press everything.

- **The Encounter's vital-sign labels stay in their own cells.** At 320 px and 200% text, twelve labels painted
  outside their column and six pairs overlapped each other.
- **The NIHSS source control, the local-study cards, the Evidence headings, the Calculators index, the search
  dialog's jump links and the Trials screener** no longer push the page sideways.
- **The trial-details and Add-to-Home-Screen dialogs keep their close button on screen.**
- **A short landscape window between 681 and 768 px** no longer hides the end of the page behind the docked tabs.

Each fix was measured at the default text size as well: the design at normal size is unchanged, and several
suggested fixes were rejected for moving it.

## v7.24.0 — 2026-12-27 — A kept encounter, and two clocks

A fifth round enumerated every shape a saved encounter can take and every clock the app computes across time zones
and daylight-saving transitions. Ten defects, each reproduced by a verifier.

- **A kept encounter is restored only when its shape is one this version writes.** Any stored copy whose note was
  merely truthy was adopted, so a copy written by an older version, truncated or hand-edited could put values the
  app cannot stand behind in front of a clinician — and a copy with no edit count had its saved time re-stamped on
  every restore, so the twelve-hour limit never arrived. A copy that fails the check is cleared and the person is
  told which reason applies, including the one that had no notice at all.
- **A free-text field holding a structure can no longer print as "[object Object]"** in a note.
- **The interval the reversal card reads uses the same validation every other surface uses.** A last-dose time in
  an hour the clock repeats or skips was resolved silently by a raw parse, and could be an hour out.
- **A clock face carries its offset where the wall time repeats**, so two instants an hour apart no longer read
  identically on the case bar.

## v7.23.0 — 2026-12-27 — One name, one unit, one form

A fourth round enumerated four more classes: every scoring function against an implementation written from its
published definition alone, every claim that cites a source against that source, every code path no test reaches,
and every string a clinician can read. The two that decide what a clinician is told came back clean — 53 functions
compared over 6,076,300 inputs, and 2,484 citation-bearing statements, with the single disagreement in each
refuted on the source. Twenty findings in the other two are fixed here.

- **The modified Rankin Scale is defined once.** It was written three ways across the Encounter, and the three did
  not agree with each other; they now agree with the published scale.
- **One unit and one comparison, everywhere.** Platelet counts were written four ways; a bound was "from 0 to 42"
  in one place and "0–42" in another; the trial profiles mixed "≥50%" with "≥ 50%", hyphens with en dashes, and
  "hours" with "h" inside a single chip. The app says one thing per concept now, in the form it already used most,
  and four trial criteria were corrected to the words their registry records use.
- **A trial screen that cannot load says so**, instead of leaving the question silently unanswered.
- **A validator that nothing called is called**, and a test that claimed to exercise a dialog's scrolling now does.

## v7.22.2 — 2026-12-27 — A second tap opens the tab, it does not scroll to the top

- **Two taps in quick succession no longer throw away where you were.** Tapping the tab you are already on returns
  to the top of that surface; the check for "already on" read the rendered route, which lags the address bar,
  because a tap is answered before the next render. So the second of two quick taps — Encounter, then Calculators —
  could be read as a tap on the tab already open, scrolling to the top of a surface it was in fact opening, over
  the position being restored. The check now reads the address bar, which is where the browser already is.
- This is the cause of the scroll-restore test that had failed on build runners about one run in three since
  yesterday. It reproduced on the second attempt once the suite was pinned to two cores, as those runners have, and
  the recorded scrolls ended in a scroll to the top that nothing in the restore had asked for. Two earlier fixes
  (7.22.0, 7.22.1) addressed real weaknesses in the retry but not this.

## v7.22.1 — 2026-12-27 — The retry waits as long as the surface takes

- **A restored scroll position no longer gives up early.** The retry that carries the position to a surface still
  arriving had two budgets: thirty seconds while something was being observed, ten otherwise. Calculators unmounts
  when it is left, so it comes back through Suspense, and while its fallback is on screen the element being observed
  is not in the document — so the shorter budget applied exactly where the wait is longest. There is one budget now,
  and the body is watched when the workspace is not there.
- The test that reads the position now waits for the surface to exist first, since a page that has not been built
  yet has no position to restore. It had been reading one that did not exist, which is what made it intermittent.

## v7.22.0 — 2026-12-27 — What the screen says, the note says

Two sampling reviews had found 28 defects, so this round stopped sampling. Five mechanical sweeps enumerated whole
spaces and checked every member: all 134 caution-shaped messages the Encounter and case bar can produce against
every note variant; 21,811 generated encounters against cross-surface invariants; every interactive control's
accessibility semantics; 4,232 quantity statements for disagreement; and every clipboard and URL path. Twenty-nine
findings, 22 confirmed by a verifier, all 22 fixed here.

- **Eighteen cautions the screen showed reached no note.** Among them: a hematoma volume whose slice-thickness
  warning was dropped, so 150 mL could read as 15 mL; a blood pressure above the phase limit printed bare; an
  implausible weight and the dose calculated from it printed as if correct; thrombolysis given beyond 4.5 h with no
  imaging selection recorded; an anticoagulant exposure whose dose intent and last dose were simply omitted; a
  retained post-thrombolysis hemorrhage grade; a creatinine that needed its unit confirmed; and the whole TIA
  disposition review, which decides admission against discharge.
- **One home for each blood-pressure rule.** The acute-ICH target and the two low-side cues lived only in the case
  bar and reached no note. All three rules now live in one module both surfaces read, so a cue cannot exist on one
  surface and not the other — the shape of nearly every defect this release fixes.
- **A recorded treatment is no longer silent outside acute ischemic stroke**, an administered dose in milligrams no
  longer vanishes from the note, and an invalid or future puncture or reperfusion time is flagged rather than printed.
- **The safety-checklist aneurysm rows** no longer partition unruptured intracranial aneurysms in a way that left a
  size band belonging to neither row.
- **A restored scroll position no longer depends on animation frames.** A loaded machine, or a page the browser does
  not consider visible, can starve `requestAnimationFrame` entirely, and the retry that carries the position to a
  surface still growing was driven by nothing else — so the page stayed at the top with the saved offset never
  applied. A timer now runs beside the frames. This was visible as an intermittent failure on a build runner,
  reproduced here under a full parallel suite, and had been mistaken for flakiness.
- **Four accessibility fixes.** The docked navigation sits in the focus order where it sits on screen. Seventeen
  disclosure controls that shared a name are distinguishable. The search dialog has one cursor, not two. The case
  bar's short wording is part of the accessible name.

## v7.21.0 — 2026-12-26 — Fifteen more an independent review found

A second review of the live 7.20.0, again by reviewers who knew nothing of the rounds before it, on angles the
first pass had not used: what the app writes out, what it keeps between loads, whether two surfaces ever state
the same fact differently, what a screen reader is told, and how the installed app updates. Fifteen findings,
every one reproduced by a verifier before it was fixed. The offline and update path came back clean.

- **The copied note carries the cautions the screen shows.** Three were reaching the clinician who typed the entry
  and nobody downstream: the ABC/2 slice-thickness warning (so a 150 mL hematoma could read as 15 mL with an ICH
  score a point lower), a head CT timestamped after the thrombolysis time, and a pre-IVT blood pressure above
  185/110 printed as an unremarkable observation.
- **The team handoff carries the discussion and consent record** — including the app's own reconcile flag on a
  declined consent — and now states the presenting deficit and past medical history, which it dropped entirely.
- **The note no longer reports "every contraindication answered No"** when entered values contradict those answers.
- **A reviewed worksheet score stays when an edit cannot change it.** Correcting an age from 72 to 73 silently
  deleted an applied ABCD², while the worksheet went on showing it; the attestation is still withdrawn, but the
  reviewed number stays whenever the worksheet still produces it.
- **The door clock keeps running.** Pinned to every surface but re-rendered only on the Encounter, it froze
  wherever else the clinician was working and showed a stale figure as current.
- **One blood-pressure target for EVT without thrombolysis**, whether thrombolysis was declined or its window closed.
- **Entries cleared by an update say so**, instead of leaving an empty form where the kept encounter was.
- **Five fixes for screen-reader users:** study headings that all announced alike, two heading levels for one kind
  of group, the "set by bulk entry" marker hidden inside an aria-hidden element, a completed worksheet's score
  visible but unavailable, and a surface change that announced nothing.

## v7.20.0 — 2026-12-26 — Thirteen defects an independent review found

Five reviewers went over the live 7.19.0 with no knowledge of the eight rounds before it; verifiers reproduced
each finding before it was fixed. One was refuted and changed nothing.

- **A documented wake-up MRI screen now reads the same on every surface.** Above the trial's age (> 80) or NIHSS
  (> 25) limit, only the Encounter's IVT row knew the screen was documented: the case bar, the Encounter's own
  imaging-selected row and the copied note all reported the imaging screen as missing, so a note for an 85-year-old
  contradicted itself in consecutive sentences and the case bar sent the clinician back for MRI entries that were
  already there. All four now name the population limit the 2026 guideline does not impose.
- **A platelet entry of 1,000–1,999 keeps its unit caveat in the note.** The screen refuses to interpret that band
  ("confirm units"), but the note printed "Plt: 1500 K/µL" as fact and then called the same number
  "< 100,000/µL" two sentences later — one note asserting both marked thrombocytosis and profound thrombocytopenia.
- **Every glucose below 60 mg/dL carries the treat-hypoglycemia instruction**, in every working diagnosis. Below
  50 the instruction used to disappear, leaving only an IVT eligibility window that an ICH or TIA patient cannot use.
- **The at-a-glance cue waits for the review the IVT screen waits for**, instead of reading the attestation
  checkbox alone as a completed safety review while 42 items sat unanswered beside it.
- **An applied ASPECTS survives unrelated imaging edits.** Entering a CT time or any CTA field used to erase a score
  pushed into the Encounter, silently.
- **Worksheet number fields name what they cannot read.** A fractional entry in an integer-only field and an
  unreadable one such as "2e" were dropped with no message and no `aria-invalid`.
- **The Evidence feed keeps whole sentences**, and a source's correction notice is no longer dropped where the card
  carries its own note for the same paper — it reached none of 10 topic cards, including the anticoagulation-timing card.
- **The trial screener counts a fact as answered once the key facts answer it**, rather than reading "0 of 6".
- **The runtime-error notice no longer covers the bottom navigation**, the Calculators index pins as intended at
  1100 px and wider, and the install sheet stays usable on a short screen.
- **Size ceilings raised deliberately** (initial 148 → 152 KB gzip, all JavaScript 306 → 312 KB gzip and 996 → 1008 KB
  raw) because these fixes consumed the headroom 7.16.0 left; `scripts/check-asset-budget.mjs` records why, and the
  two deferral candidates stay recorded rather than taken, since both make Copy or the identifier check wait.

## v7.19.0 — 2026-12-26 — A checksum that verifies, and a toolchain with no advisories

- **The published `_meta.checksum` is now the whole SHA-256 digest.** It was labelled `sha256:` but
  carried only the first 32 of its 64 characters, so anyone who recomputed the hash of the data they had
  fetched got a mismatch every time — the value could not do the one job it was published for. A reader
  that hashes the envelope's `data` now matches it exactly.
- **The seven npm advisories are gone** (three critical, one high, three moderate), all of them in
  development tooling: vitest 2 → 5 and esbuild 0.24 → 0.28. Nothing a visitor downloads contained them —
  `npm audit --omit=dev` reported none before the upgrade — and nothing a visitor downloads changes in
  substance: the rebuilt bundle differs from the old one only in its chunk hashes and one minifier symbol.

## v7.18.4 — 2026-12-26 — The iOS wrapper builds from what the build makes

- **`npx cap sync ios` works again, and pins what is installed.** `capacitor.config.json` pointed its web
  directory at `dist`, which this repository does not build; the command stopped with "Could not find the
  web assets directory". It now points at `output/site`, the directory `npm run build` stages, and the
  sync it enables rewrote `Package.swift` from Capacitor 8.3.1 to the 8.6.2 that `package-lock.json` holds.
- **REMAINING-WORK.md** separates decisions already made from decisions still open, so the open list is
  what it says it is.

## v7.18.3 — 2026-12-26 — Launch images for five more devices

- **An installed app opens on its own launch screen on five devices that had none:** iPhone XR and 11,
  iPhone XS Max and 11 Pro Max, iPad Air 11-inch, iPad Pro 11-inch (M4) and iPad Pro 13-inch (M4). Each is
  drawn from the existing artwork by the rule the other twelve already follow — the mark at 23.0% of the
  canvas width, centred at 49.7% of its height — so every device shows the same screen at its own size.

## v7.18.2 — 2026-12-26 — One line ending everywhere

- **A Windows checkout no longer fails the bundle check.** There was no `.gitattributes`, so a clone with
  `core.autocrlf` rewrote every text file's line endings and the byte-for-byte comparison with a fresh build
  failed on files nobody had edited. Text files are now checked out with LF everywhere, and the image, font
  and archive types are marked binary.

## v7.18.1 — 2026-12-26 — The fields stay where they are

- **A surface opens where it was left, again.** A request to focus something in the Encounter that the route
  outran — the hash moved on before the panel showed — stayed set, and from then on every surface opened at
  the top instead of where it was left. The request is dropped when the route goes elsewhere. The restore
  also follows the workspace as it grows, for up to thirty seconds, so a surface that takes a long time to
  render on a loaded machine still lands where it was left.

- **Typing a time no longer moves the fields below it.** The button above the Encounter names the next entry to
  make, and that name grows a line as entries are filled in; every field below it then moved down 13 px, so a tap
  aimed at Now could land above the button. The button reserves the taller line, and the measured movement is zero.
- **Seven trial messages** used a hyphen where the app writes a range with an en dash ("not 14–180 days").

## v7.18.0 — 2026-12-26 — The rest of the December review

Everything the second review left open, each item reproduced before it was changed and each change covered by a test.

- **The Encounter says what it is holding back.** An examination change that clears the safety attestation now says so beside the checkbox, instead of leaving the screen reading as if a checklist item were unanswered. A thrombolytic recorded without its agent is named on the case bar rather than reading as nothing given (the dose and the 24 h schedule still wait for the agent). A perfusion mismatch measured over a large ischemic core is no longer accepted as imaging selection after 4.5 h. The at-a-glance line reads as a hold whenever the case bar holds the dose, not only when the safety review does.
- **Worksheets name their points.** Every Yes/No item shows what it scores, as the select items already did, and the age taken from the Encounter shows its contribution. The STOP-BANG copy carries the BMI it displays and reads "<35.0" below the threshold as it reads ">35.0" above it. The Canadian TIA score is shown on its own −3 to 23 scale instead of as a fraction. mTICI 2b now covers exactly half the territory, which fell between the grades. The ABC/2 slice-thickness caution only fires where the unit is genuinely in doubt.
- **Controls look like controls.** A disabled checkbox in the dark theme is drawn by the app rather than by the browser, where it read as ticked. The segmented controls answer the pointer like every other selection control. The count line under the heading is built the same way on Trials, Evidence and Calculators.
- **Lighter search, truer measurements.** The global search no longer loads the trial eligibility engine to print 24 subtitles. The size report gives the precache row in gzip beside its raw bytes, so the first-visit figure is the one a clinician actually downloads. An unused benchmark script is gone.
- **The copied trial summary** carries what the Later cards show — what is met, what remains to confirm, the pathway — while the registry link stays a candidate's, so the note remains readable. The closed group says "not enrolling locally", which is what it means: the registry record is recruiting.
- **Checked and left:** the Calculators-unmounts asymmetry (measured at about 13 ms), the pale unanswered Yes/No control (a contested WCAG question), and the citation registry's empty verification notes (inside the Protocols lock).

The Protocols tab is unchanged.

## v7.17.1 — 2026-12-26 — Follow the surface until it is there

- **Reopening a surface restores the place again.** 7.17.0 stopped the retry once the page height had been
  unchanged for ten frames, to end it sooner on a surface that comes back shorter. On a loaded machine a
  surface sits at its empty height for many frames before its content arrives, so the retry stopped first
  and the page stayed at the top: the build runner showed it on the first release build. The retry now ends
  only when the offset is reached, when the user scrolls or types, when the route changes, or after ten
  seconds; a shorter surface still opens at the nearest place it reaches.

## v7.17.0 — 2026-12-26 — Second review of everything outside the Protocols tab

Eight independent reviewers read the content, the Encounter, the trials, the calculators, the design, the engineering and the documentation of 7.16.2; every finding was then checked against its source or reproduced in the browser before anything changed. Two were refuted and are recorded rather than "fixed".

- **A blood pressure or glucose the IVT screen cannot read now holds the thrombolytic dose.** An entry outside the range the screen parses (systolic above 350, diastolic above 250), a transposed pair such as 150/200 or a typo such as 12/8 used to fall through to the waiting branch, so the dose appeared: the more extreme the entry, the less the app held. It now holds and asks for the correction by name.
- **Search finds the same cards whichever word form is typed:** "statins", "screening", "thrombectomies", "anticoagulation" and "resumption" reach the records written as "statin", "screen", "thrombectomy", "anticoagulant" and "restart". Measured on 28 questions in a clinician's words: the best answer came first in 16, against 13 before.
- **The trial screener names every study it does not screen** for the chosen classification, instead of the single study named in the code (for ischemic stroke: 7 studies, not 1).
- **MR-PICS opens at 6 months (180 days), as its registry record says.** The stored rule asked for 184 days, the longest a six-calendar-month span can be, so a patient 181 to 183 days after the stroke was told the window had not opened, and "6 months" typed as months could never satisfy it. TESTED gained the consent criterion its registry record lists.
- **Anticoagulation timing after an infarct:** the major-infarct row now reads "more than 1.5 cm anywhere in the posterior circulation (brainstem, cerebellum or PCA territory)", ELAN's own wording, and both size rows say the classes are RAF-NOACs'. A PCA-territory infarct over 1.5 cm is major, not moderate.
- **A file that fails to load no longer leaves a blank page:** a module script that never arrives is not reported to `window.onerror`, so the page stayed empty. The page now says so and offers a reload. The case bar, the Encounter and the workspace itself each keep a message on screen if they fail, as the other surfaces already did.
- **The service worker's module guard sees every chunk:** names holding a hyphen (`chunk-DD6VITXC.js`) were skipped by its pattern, so a release could stage one unlisted.
- **Reopening a surface lands at the nearest place it reaches**, instead of retrying an offset that no longer exists for ten seconds.
- **Smaller things:** number fields ask a phone for the digit keyboard; the Trials database search carries an example; two text sizes return to the type scale; an empty date or time field reads its format hint as a placeholder; three source dates and one check date corrected (ANGEL-TNK's one-year letter, ECST-2's correction, DESTINY II, the ACEP headache policy); the evidence ledger's index lists its last table.
- **The touch-target check runs with the tests.** It could not start a browser here, so it had never run; it now serves the site itself and passes 33 viewport and page combinations.

The Protocols tab is unchanged: source, snapshot and rendered locks pass.

## v7.16.2 — 2026-12-26 — Wait for the surface before restoring the place

- **Where a page was left, on a loaded machine:** the retry that restores a surface's scroll position was bounded by a number of frames, so it could give up while the surface was still rendering and leave the page at the top. It is now bounded by time (ten seconds) and scrolls as soon as the page is tall enough. The build runner showed this twice as a failing test; it did not reproduce on this machine, with the old or the new code, under processor slowdowns of 10 to 80 times or with eight copies of the test running at once.
- The test that caught it now waits longer for the surface, because the position is restored only once the surface is there.

## v7.16.1 — 2026-12-25 — Keep the place on a slow device

- **Where a page was left:** reopening Calculators or Evidence on a slow device returned to the top instead of the place you left; the app now waits for the page to arrive before it restores the position (up to five seconds). Measured with the processor slowed 10 and 20 times.
- **Why this is its own version:** 7.16.0 shipped twice with the same version number. A tab that had deferred an update could then be served the newer files under the old version, so a release that changes any file now always carries its own number.

## v7.16.0 — 2026-12-25 — 2026 ICH guideline and December accuracy review

Moves the ICH content outside the Protocols tab to the AHA/ASA guideline of December 17, 2026, and corrects what a review of the rest of the site against its sources found on December 25, 2026: 96 topic cards, 111 study cards, 147 guideline recommendations, 24 trial records, 33 calculators and screens, and the Encounter (68 synthetic cases). A second reviewer checked each finding. The [evidence ledger](docs/evidence-ledger-2026-12-25.md) gives the source of each audited change and what was read of it. Most papers were read as PubMed abstracts and most guidelines as the stored transcriptions; [source limits](docs/source-limits.md) and [remaining work](REMAINING-WORK.md) name what could not be opened. The Protocols tab is unchanged.

- **ICH blood pressure:** For SBP 140–220, Evidence and the Encounter now give the 2026 AHA/ASA target: 130–140 within 30–60 min of starting treatment, and stop lowering at 130; the Protocols tab still shows the 2022 range. Take more than 1 h when SBP is above 220, onset was more than 6 h ago, the volume is above 30 mL or the patient has chronic kidney disease. Only the abstract and two AHA slide sets were readable, so the 2026 recommendations are paraphrased, and points that the slides do not cover stay marked 2022.
- **ICH reversal and surgery:** Stop the anticoagulant at once, and start reversal and call neurosurgery within 60 min of arrival; evacuation of selected lobar ICH of 30–80 mL is now COR 1 (AHA/ASA 2026). Cerebellar ICH with deterioration, brainstem compression, hydrocephalus or at least 15 mL needs urgent evacuation. Postponing new DNAR orders and withdrawal of support for at least 48 h is reasonable unless limits were documented before (2a). Andexanet is no longer available in the US: sales ended by December 22, 2025, and the FDA revoked the license; for factor Xa inhibitors the card gives 4F-PCC or aPCC (2b).
- **Typed times and dates:** A time or date is now read as a whole, so "2359", "0005", "06:15 AM" and "1/5/2026" are stored as typed. Before, typing over an earlier entry could store 2:35 PM, 12:05 PM, 6:15 PM or another day without a message, because the browser fills the field part by part; the LKW clock then ran from the wrong time. What cannot be read is not recorded, and the field says so. Without AM or PM, the one shown in the field stays.
- **Encounter safety checks:** The case bar now withholds the IVT dose when the LKW is unknown, invalid or more than 4.5 h ago, and cautions against lowering SBP below 140 in the 72 h after successful EVT or below 130 in ICH. The dose returns when IVT is marked Recommended or an imaging-selected screen is met; an invalid time always holds it. After treatment the bar shows the dose that was recorded, and flags one that is more than 10% off the calculated dose. A glucose below 60 mg/dL now shows "treat hypoglycemia", and a BP at or above 220/120 more than 24 h after EVT asks for the current BP goal.
- **Trials:** TESTED now uses the NIHSS at presentation, so a patient who has improved is no longer ruled out, and a recorded pregnancy, incarceration, mRS 5 or terminal illness excludes every study whose record lists it. All 24 registry records were re-read on December 25, 2026; no overall status changed. STEP and TESTED ask about presentation to the study hospital, MINUTE shows its limit of 2 h from arrival to randomization, and ASPIRE lists its laboratory and BP limits.
- **Faster answers:** 53 of 97 topics now open with a table of decisions (11 before), for example AF start day by infarct size, DAPT loading doses, carotid timing and seizure prophylaxis, each row with its grade or source. Evidence search lists the best-matching topic first, Yes/No questions in the calculators take one tap, and values in the case bar open their entry fields. In the Encounter, one bar names the next missing entry in the order the treatment decision needs it, the Code stroke view opens with its jump links and status rows, and a line says that entries are not saved and offers "Keep for 12 h" (this browser tab only). A flagged BP in the case bar still opens the BP targets.

Also in this release:

- **After ICH:** restarting anticoagulation at 6–14 days is reasonable with a mechanical valve or LVAD (COR 2a); in AF a DOAC might be considered, with uncertain net effect (2b). Long-term BP below 130/80 is reasonable (2a), with a low-dose triple pill at SBP 130–160 (COR 1). No seizure prophylaxis without seizures or high-risk EEG patterns. VTE prevention, glucose, fever and nursing checks follow the 2026 slides.
- **Acute ischemic stroke:** aspirin within 48 h of onset (AHA/ASA 2026, COR 1) is now stated on the inpatient and minor stroke cards and in the DAPT screen. The extended-window card gives the EXTEND and TRACE-III perfusion limits, the medium-vessel card gives the grade by site, and the retinal ischemia card says what to do for suspected giant cell arteritis.
- **Prevention and vessels:** in AF, no aspirin instead of an anticoagulant or routinely added to one (COR 3: Harm); dabigatran is harmful with an LVAD; the FDA's November 2026 label warning on GLP-1 drugs and ischemic optic neuropathy; SNIS 2026 screening advice for unruptured aneurysms. Left atrial appendage closure has its own card.
- **SAH, CVT and subdural hematoma:** a negative D-dimer or plain CT does not exclude CVT; the transfusion threshold after SAH is described as unsettled; middle meningeal artery embolization has nine pooled trials and two society grades.
- **Hospital care and recovery:** a stroke in sickle cell disease needs transfusion at once, ideally within 2 h and preferably by exchange (ASH 2020, read through reviews); compression sleeves improved 6-month survival but not disability in CLOTS 3; ask every patient about suicidal thoughts. AHA's summary of the 2026 rehabilitation guideline for physical therapists is used on three cards, without classes; the guideline itself was not readable.
- **Study cards:** 35 of 111 cards have a "Later data" line with long-term, pooled or secondary results, such as DISTAL at 12 months, RESTART at 3 years and cognition in CREST-2. Open-label designs are named, and LIBREXIA-STROKE is reported as a missed primary end point (sponsor announcement, no figures).
- **NIHSS and calculators:** the NIHSS answers now name extinction, blindness from any cause and total gaze palsy; the missing word "extinction" could leave the total 1–2 points low. The DAPT screen shows class and level and what follows the first 21 days. The DOAC label check says that the apixaban reduction does not apply to clarithromycin, what an interaction means for each drug, and that enzyme inducers are not checked. Scores, thresholds and doses are unchanged.
- **Safety list and treatment screens:** "Fill from entered values" leaves the anticoagulant items open when the medication record names a second agent, more drug names contradict a "No" (including anti-amyloid antibodies), and an ASPECTS of 5 or less or a baseline mRS of 2 or more asks for its own answer. The instruction for a suspected bleed after IVT now stays on screen when angioedema is recorded. EVT lines state COR 3: No Benefit for distal, ACA and PCA occlusion beside the positive ORIENTAL-MeVO trial, use the recorded mass effect, and name MILD-MT for NIHSS below 6. The checklist names the AHA/ASA 2026 class for DOAC use within 48 h (relative contraindication) and keeps the stricter local rule.
- **Notes:** a note now says when the reversal status is missing in anticoagulant-associated ICH, marks a CT or CTA timed before the LKW, prints the sleep midpoint and names the dose maximum when it applies. The handoff adds the interval change, onset NIHSS, medications and AF. A follow-up note no longer carries the 24 h check schedule of the index stroke.
- **Worksheets and tools:** the result comes first and stays in view on phones, and age, sex, weight and height can be entered when the Encounter has none. The EVT map asks about age and mass effect only when they can change the result, and names the closest criteria when nothing matches. New names: "ICH score", "Creatinine clearance (Cockcroft–Gault)" and "TNK / alteplase dose"; the old names still work in search.
- **Reading and layout:** on phones Evidence starts with the search, and a typo offers the corrected query; the tables are searched and copied, and internal IDs no longer show on screen. Trials results are marked as potential match, insufficient information (not ruled out), later or not met, in words as well as signs; Database can filter for SAH, AF and other populations; a lobar, brainstem or cerebellar ICH in the Encounter no longer suggests MINUTE. The case bar takes one row on a desktop, the three external links take one quiet line, and printing outside Protocols leaves out the app frame.
- **Offline use:** after a first complete visit, Trials, Evidence, Calculators and Protocols open offline in that same browser tab too, and they still open there after the next release. An update downloads only the files that changed, and the two text fonts are smaller.
- **Global search:** brand names (Eliquis, Kcentra), common abbreviations and spelling variants find the matching records, and a patient value in the query ("tnk 82 kg") no longer empties the list. When no record holds every word, the closest results appear under "No exact match". A search without results in Evidence or Calculators offers "Search everything".
- **Checks behind the site:** the daily live audit retries citation links and reports an outage elsewhere as a warning; a broken link or wrong identifier still fails it, and the checks of this site run first. The monthly watch now also finds expressions of concern, new studies that PubMed has not yet classified and source pages that no longer open, and the currency check lists replaced guidelines that are still quoted. Unused code was removed, outdated documents are marked historical, and new lock files clear 5 of 13 npm advisories, none of which is in code that visitors download.

## v7.15.4 — 2026-12-25 — Typed times keep their AM or PM

Fixes one fault in how typed times were read in the Encounter, found in a keyboard check on 2026-12-25 and present since October 2, 2026. The Protocols tab is unchanged.

- **Typed event times:** on a desktop, typing a time such as 0615AM over an evening time kept the old PM, so last known well, the treatment clock and the thrombolysis window could be 12 hours wrong with no warning. The typed AM or PM now counts. It affected last known well, discovery, and every timeline and treatment time.
- **Incomplete dates and times:** an entry without all its parts (for example, no AM or PM) was not recorded, and nothing said so. The field now says "not recorded" when you leave it.
- **"Set to now":** these fields now show hours and minutes; the recorded time still keeps the seconds.

## v7.15.3 — 2026-12-16 — Local imaging studies from the study team's 2026-12-15 list

Brings the local studies in Database in line with the study team's list of 2026-12-15: four prospective, single-site, investigator-initiated observational imaging studies, all recruiting, none registered on ClinicalTrials.gov (a registry search found none). The Protocols tab is unchanged.

- **ESUS Subtypes:** the "ESUS imaging study" and "Subtypes" cards described the same study and are now one card, with the current criteria: ischemic stroke, age over 35, clinical acute stroke MRI with vessel wall imaging completed, one cardiac MRI within 4 months; the exclusions now include prior intracranial or bilateral carotid surgery or stenting, eGFR below 30, recent cardiac surgery and prior left-heart ablation (the May list's 6-month window and eGFR 35 are superseded).
- **MOCHA:** ESUS, age over 35; now excludes large-artery stenosis over 49%, AF or another cardiac source, prior intracranial stenting, eGFR below 30 and pregnancy (the May list's bilateral carotid item belongs to ESUS Subtypes). Purpose and target enrollment added.
- **NEXUS:** criteria now provided: ESUS, age over 35, cardiac MRI within 6 months; excludes stenosis over 49% and AF or another cardiac source.
- **MYELIN (new):** macromolecular proton fraction MRI of demyelination and remyelination after ischemic stroke; four non-contrast MRIs over 6 months; arm weakness (NIHSS Motor Arm ≥ 1) or aphasia (Best Language ≥ 1), enrolled within 5 days of inpatient rehabilitation admission or 2 days before discharge to a skilled nursing facility or home.
- **Cards:** each card now shows the design, study visits, window and target enrollment.
- **Key gates:** the folded local-studies note on the Trials page and the ischemic screener now give a one-line gate per study; the studies are still not screened and not counted as profiles. Cards stay institution-clean (no investigators, contacts or order codes).

## v7.15.2 — 2026-12-12 — Multi-agent accuracy review

Parallel reviewers checked every study card, topic card, calculator, the trial screener and the guideline library against primary sources (PubMed, ClinicalTrials.gov, FDA labels, guideline full texts); each finding was re-checked against its source before any change. The Protocols tab, and content that renders inside it, is unchanged.

- **Corrections:** Chronic subdural hematoma now counts at least seven MMA embolization trials (adds EMPROTECT, neutral; EMMA-Can; MEMBRANE) instead of four. Cerebral hyperperfusion after endarterectomy can begin later than after stenting (peak day 6 vs within 12 h), so a quiet first 48 h after CEA does not exclude it. SWIFT DIRECT's noninferiority failure is described by its confidence limit, not its point estimate. The dominant proximal M2 grade (AHA 2026, 2a) no longer adds "disabling" and notes that benefit is uncertain. The intra-arterial cooled-saline trial is named CHILL-ART and its population is ICA or M1 (not "intracranial ICA"). DAPT recommendations cite AHA/ASA 2026 section 4.8, not 4.7.
- **Updated evidence:** ENRICH-AF results presented at ESC 2026 (no benefit for stroke or systemic embolism, more major bleeding); Sleep SMART completed without published results; two neutral tirofiban trials in branch atheromatous disease (STRATEGY and an open-label trial); ReCCLAIM II systemic cooling during EVT; a Cochrane review finding no motor benefit from levodopa or dopamine agonists; the 2026 ACC/AHA primary prevention guideline (recommendations not yet reviewed); notices that ANGEL-TNK 1-year and BASIS 3-year follow-ups are published (figures not yet verified).
- **Clearer study cards:** headlines now say when a trial stopped early (HOPE, PRISMS, TO-ACT, CONVINCE) and give the outcome or direction that was missing (CRYSTAL AF's 6-month primary end point, CHANCE-2, INTERACT3, INTERACT4, FOOD); DESTINY II and SPS3 note early termination; the asundexian card adds the label's early, older-age and high-risk TIA bleeding data and the OCEANIC-AF result; LASTE notes the registry's ASPECTS floor at age ≥80.
- **Calculators:** the dabigatran label check now says to avoid any P-gp inhibitor below CrCl 30; rivaroxaban below CrCl 30 notes that ROCKET AF did not study it.
- **Acute topics:** Code stroke activation adds the AHA 2026 grades for suspected LVO transport (direct to a thrombectomy-capable center 2a where accessible, 2b where systems are not coordinated; bypassing a proficient local center for a distant one, COR 3: No Benefit); CT perfusion states that MR CLEAN-LATE enrolled patients who did not meet DAWN or DEFUSE 3 criteria; ICH management separates the AHA 2022 floor of 130 from the ESO limit of 110; AF timing notes that early anticoagulation outside AF is not recommended (AHA 2026, COR 3: No Benefit).
- **Encounter logic:** a platelet entry of 1,000–1,999 asks for units instead of being read as normal; a recorded sleep midpoint qualifies the EXTEND wake-up window even when a bedtime LKW is entered; a dominant proximal M2 without ASPECTS asks for it instead of reporting "outside criteria".
- **Trials:** the MINUTE secondary-cause checkbox matches the registry's list (no longer includes SAH or coagulopathy); ESTER-DOAC lists all registry exclusions; "Not yet open" replaces "Not yet recruiting" for studies not yet open locally; TESTED notes the registry's 72-hour consent text.

## v7.15.1 — 2026-12-12 — Accuracy and layout review

Full review of everything outside the Protocols tab (unchanged): layout at ten screen sizes from 320 px phones to 1920 px desktops, accessibility scans, calculator formulas against their sources, and the evidence against publications since the last pass.

- **New evidence (published Nov 14–Dec 12, 2026):** study cards for two conflicting December 2026 JAMA trials of intra-arterial cold saline during EVT (one positive for 90-day mRS 0–2, FOCUS neutral) and OTEMACS (early middle meningeal artery embolization for chronic subdural hematoma, stopped early). New and adjunct therapies and Chronic subdural hematoma now cite them. Asundexian's November 2026 US approval, OPTIMAL-STROKE, PIPERS, MILD-MT, LATE-MT and the ESUS anticoagulation meta-analysis were already covered.
- **Short landscape screens:** on phones turned sideways the page padding and header are tighter, so the first screen reaches the content.
- **Checked, no change needed:** all 35 calculators (scoring tables, cut-points, TNK/alteplase dosing, DOAC label doses); no console errors, document-level horizontal scrolling, undersized tap targets or automated accessibility violations at any tested size.

## v7.15.0 — 2026-12-12 — Point-of-care pass

Implements the 2026-12-12 point-of-care review for acute consultation use. Protocols unchanged.

- **Safety review from entered values:** the IVT safety review offers "Fill n from entered values" for items an entered value already decides (CT hemorrhage review, BP below 185/110, platelets, glucose, aPTT, anticoagulant exposure and last-dose time). Each filled item shows the value it came from; blank fields and high BP stay with the clinician.
- **Code stroke view:** a Full encounter / Code stroke switch. Code stroke shows the IVT and EVT screens, safety status, acute studies to consider and jump links at the top, and folds closed sections that are not time-critical. The choice lasts for the tab.
- **Keep this encounter after a reload (opt-in):** off by default. When turned on in More, the Encounter is kept in this browser tab only for 12 h and is cleared by New encounter or by turning it off. A restored Encounter says so.
- **Case bar:** door-to-needle (flagged above 60 min), door-to-puncture, door-in–out or a running door clock from the recorded arrival; the TNK/alteplase dose for ±10 kg when the weight is estimated; a flagged BP links to the BP targets.
- **At a glance:** 11 Evidence topics open with a short table of situation, target or action and source/grade, drawn from each topic's own recommendations. Stroke program quality adds the AHA Target: Stroke Phase III door-to-needle and door-to-device goals.
- **Heidelberg bleeding classification:** new Calculators worksheet (von Kummer et al., Stroke 2015) giving the class (HI1–PH2 and 3a–3d) and whether a hemorrhage is symptomatic, and noting the SITS-MOST sICH definition.
- **Acute studies prompt:** for acute ischemic stroke and ICH the Encounter lists hyperacute and acute-window studies the entered facts do not rule out. This is a first-pass registry screen; the study team decides.
- **Search:** bedside wording (LKW, tPA, TNK, febrile, sICH, bleed, hypotension, wake-up) finds the matching records, and topics rank ahead of study cards on an equal match.
- **Trials:** the local imaging-study note folds under its summary, so the Screener starts higher on a phone.

## v7.14.3 — 2026-12-11 — Local imaging studies and two criteria fixes

Brings the Trials tab in line with the local study team's lists (2026-05-13 summary, 2026-05-26 review, 2025-12-22 note, 2026-12-11 update). Protocols unchanged.

- **Local studies without a registry record:** Database now ends with reference cards for the ESUS imaging study, MOCHA, NEXUS and Subtypes. ESUS and MOCHA carry the study team's criteria; NEXUS and Subtypes say criteria are not yet provided. They are not screened and not counted as profiles, and they name no investigators, sites or contacts.
- **Pointers:** the page note and the ischemic screener name these studies and point to Database.
- **TESTED:** enrollment can occur up to 5 days after presentation (presentation still within 24 h of LKW). The screen now allows up to 6 days from LKW instead of 30, and the window reads "Presentation ≤ 24 hours; enroll ≤ 5 days after presentation".
- **VERIFY:** notes that it is not recruited at every local campus; confirm the campus with the study team.

## v7.14.2 — 2026-12-11 — Local study status on the Trials tab

Reflects a local study-team review of the Trials tab (2026-12-11). Registry statuses are unchanged; a dated local status is now shown alongside them, always labelled "locally". Protocols unchanged.

- **Not yet open locally:** INTERCEPT and TELE-REHAB-2 are recruiting on the registry but not yet open at this site. They now read "Not yet open locally (registry: recruiting)" and are listed under Later, not as candidates.
- **Not enrolling locally:** DISCOVERY stays in Database for reference but leaves the criteria tables and reads "Not enrolling locally (registry: recruiting)".
- **Not yet profiled:** the page names the MOCHA, NEXUS and Subtypes ischemic stroke imaging studies and other local imaging studies, which have no stored profile yet; ask the stroke research coordinator.
- **Copied summary and tables:** the summary's status note names the "locally" marking when a listed study carries it; tables and the source line give the local check date.
- **Weekly registry check:** the report also lists each local status and its check date, to recheck with the study team.

## v7.14.1 — 2026-12-10 — Verification pass on the 7.14.0 additions

Every 7.14.0 addition was re-checked against its primary source (see the verification section of docs/evidence-ledger-2026-12-10.md). No number was wrong. Protocols unchanged.

- **ESO strength wording:** ESO/EANS ICH 2025 and ESO PFO 2024 print GRADE strength as "Weak"; the ten items shown as "Conditional" now read "Weak" (certainty unchanged).
- **Asundexian check:** the label limits use to noncardioembolic stroke and states no separate AF restriction; the Encounter check no longer says "not for AF".
- **Calculator definitions:** CHA₂DS₂-VA items now carry the ESC 2024 definitions (including significant coronary disease on imaging and complex aortic plaque); Boston v2.0 states its white-matter thresholds and examples of other causes.
- **Wording:** STK-5 reads "by end of hospital day two", as the Joint Commission lists it.

## v7.14.0 — 2026-12-10 — Evidence, calculators, trial references and Encounter additions (outside the Protocols tab)

Implements the 2026-12-10 recommendations review. Protocols content, locks and snapshots are unchanged. Every addition was checked against its primary source; see [docs/evidence-ledger-2026-12-10.md](docs/evidence-ledger-2026-12-10.md).

- **Evidence recommendations:** 63 graded items and ungraded statements from ESO/EANS ICH 2025 (ICH management, surgery, expansion/IVH and reversal), ICAA/WSO CAA 2025, ESO PFO 2024, AHA 2021 secondary prevention (PFO, AF, lipids, BP, sICAS, dissection, APS, sickle cell, carotid web, young stroke) and AHA 2023 aSAH critical care; 147 in all. ESO consensus statements show as ungraded; ICAA/WSO items keep native Strong/Weak strength.
- **Evidence topics:** chronic subdural hematoma with middle meningeal artery embolization (EMBOLISE, MAGIC-MT, STEM), cerebral hyperperfusion syndrome after carotid revascularization, carotid web, and young or cryptogenic stroke testing; 96 topics.
- **Study cards:** 18 added from their abstracts (CHOICE-2, ANGEL-TNK, PEARL, PRISMS, ESCAPE-NA1, CONVINCE, CHANCE-3, SPS3 antiplatelet, REDUCE, FOCUS, AFFINITY, EFFECTS, CHARM, BASIS, EMBOLISE, MAGIC-MT, STEM, SINGLE-AF); 108 in all. AF prevention adds SINGLE-AF as primary prevention only.
- **Reading aids:** a "What changed" log generated from this CHANGELOG, a sources-checked date on every topic and study, and in-card jumps (Recommendations, At the bedside, Study summaries) on long topics.
- **Calculators:** CHA₂DS₂-VA, Canadian TIA Score, RACE, LAMS, FAST-ED, Boston criteria v2.0, an AHA 2026 EVT recommendation map (ais-2026-114 to -123) and a DOAC label dose check for AF (U.S. dose tables); 24 worksheets. The empty search row shows the inventory. SMASH-U and a structured mRS interview were not built because their primary definitions could not be verified.
- **Trials:** eleven reference-only registry profiles (ESTER-DOAC, EVEREST, ORION, ReMEDy2, autologous mitochondria, BLOCK-SAH, HARNESS, REACT-AF, ROXI-INCLINE, STAR, CADASIL cohort); 24 profiles. Registry site listings and a closed-study archive were not added (institution-clean rule; owner removals).
- **Encounter:** Joint Commission STK measure checklist at discharge with open items flagged in the note; asundexian as an antithrombotic plan with its label checks; the post-thrombolysis neuro-check schedule in handoff, progress and transfer notes; a "Screen this Encounter for trials" link in Decision review.
- **Currency automation:** a weekly registry check and a monthly literature, retraction and label watch (GitHub Actions) open issues for review; a clinical content-correction issue template.
- **Tests:** DOM tests for the summary threshold (two sentences stay a paragraph; three become a list of the same three sentences), requested in review of #274.

## v7.13.0 — 2026-12-10 — Evidence currency and readability (outside the Protocols tab)

Site-wide review outside Protocols (Protocols content, locks and snapshots are unchanged). All 568 PubMed identifiers cited outside Protocols resolved on 2026-12-10, matched their stored titles, and none carries a retraction, expression of concern or update notice. Every number in the 90 study cards was compared with its cited abstracts; the only values not in an abstract were enrollment counts that match the abstracts' arm totals. Calculators and source screens (NIHSS, GCS, ICH score, ABC/2, Cockcroft–Gault, alteplase, tenecteplase label bands, ABCD², CHA₂DS₂-VASc, HAS-BLED, RoPE, PASCAL, PHASES, WFNS, modified Fisher, mTICI, NASCET, ASPECTS, pc-ASPECTS, PHQ-2, STOP-BANG, DAWN, DEFUSE 3 and the DAPT screen) were rechecked against their primary definitions and the stored AHA/ASA 2026 text; no change was needed.

- **Evidence currency:**
  - OCEANIC-STROKE and the research-adjuncts card state the November 2026 US approval of asundexian (Sunharbo) as labeled: 50 mg once daily with antiplatelet therapy after recent noncardioembolic stroke (NIHSS ≤15) or high-risk TIA, with the label's thrombolysis, procedure, hepatic and interaction limits; not approved for AF. The FDA label is cited.
  - LIBREXIA-STROKE: registry now completed (last update posted 2026-12-01) with no results posted or published.
  - Stroke workup/ESUS: adds the 2026 Lancet Neurology individual-participant meta-analysis of four DOAC-vs-aspirin trials (no reduction in recurrent stroke).
  - sICAS: adds PIPERS (PCSK9 inhibitor plus statin lowered 1-month recurrence in China; open-label, 1-month follow-up) and the NINDS stop of CAPTIVA's low-dose rivaroxaban arm.
- **Readability:** a topic summary of three or more sentences now reads as a list of its sentences, verbatim and in order, using the same sentence boundaries as the collapsed bottom line. The bedside questions under each topic have their own "At the bedside" heading.

## v7.12.1 — 2026-12-10 — Trials registry recheck and catalog cleanup

Trials tab only. Every remaining profile was re-read against its full ClinicalTrials.gov record on 2026-12-10.

- **Catalog:** CAPTIVA (NCT05047172) and CAPPRICORN-1 (NCT06393712), both active and not recruiting, are removed at the owner's request. The tab now holds 13 profiles (11 screened; PICASSO and DISCOVERY as criteria references).
- **CLARITY:** the registry record now reads RECRUITING (last update posted 2026-11-18). The ahead-of-registry caveats, the "registry not yet updated" label and the manual confirmation about the old status are gone. The hypothesis now states 180 days as the randomization window and the aim as a lower risk of the MACE composite (time to first event, up to 5 years). The ischemic-stroke pathway of the qualifying-event criterion has a label, so a met criterion is no longer silent.
- **Registry dates:** every recorded check is 2026-12-10. TESTED (2026-11-30) and TELE-REHAB-2 (2026-12-09) had newer records; their status and eligibility text are unchanged. MINUTE's registry criteria were re-read unchanged.
- **VERIFY:** adds registry exclusions 7, 10 and 11 (co-enrollment in an acute-treatment or rehabilitation/recovery trial after VERIFY baseline, a major condition substantially affecting function, and a non-cerebrovascular diagnosis making 90-day survival unlikely) to the stored criteria and the confirmation prompts.
- **Wording:** STEP branch 2 uses the registry term "Medium/distal vessel occlusion"; SCOUTS-3 and TELE-REHAB-2 use generic consult pathways; stored criteria start with a capital letter (abbreviations such as mRS excepted).

## v7.12.0 — 2026-11-15 — Accuracy, evidence, search and offline-update fixes (outside the Protocols tab)

From a second round of read-only audits (clinical logic, offline/PWA behaviour, evidence currency, the trial registries, engineering and copy). The Protocols tab is unchanged. Its source lock, Example Protocols snapshot and rendered locks (desktop and phone) are the guard. The record is [docs/review-2026-11-14.md](docs/review-2026-11-14.md).

- **Case bar BP flag by phase:**
  - After a recorded EVT without IVT (a puncture time, or a reperfusion time or mTICI entered without one), the flag is "Above 180/105" until 24 h after the puncture (or reperfusion). After IVT, the post-IVT limit still applies.
  - Before EVT without IVT, it is "Above 185/110".
  - With IVT and EVT both not recommended, it is only "At or above 220/120", with its AHA/ASA 2026 COR 2b caveat.
  - The pre-IVT, post-IVT, ICH and SAH rules are unchanged. The Encounter BP cue uses the same text.
  - The ICH tooltip now reads "start within 2 h of onset and reach target within 1 h". The administered chip says "Alteplase given".
- **Encounter:**
  - Number fields name an out-of-range entry under the field ("Out of range: enter …"), using the same ranges the note uses. The pound field is capped at 350 kg.
  - The case-bar elapsed time, the Encounter LKW result, the Trials banner and the idle notice share one duration format: "35 min", "1 h 05 min", then "2.1 d" from 48 h. The case-bar window countdowns, notes and Protocols clocks keep their own formats.
  - The ABC/2 unit warning matches its inputs (A and B in centimeters, slice thickness in millimeters). Its source is now the ICH-specific Webb et al., Stroke 2015 (PMID 26243227).
  - The TIA stenosis caution appears only when the two answers truly conflict.
  - IVT checklist notes say the hold applies to either agent and use COR 1 / COR 2b with spaced units.
  - The orphan "†" on NIHSS items 9 and 10 is removed.
- **Notes:**
  - The one-paragraph Pulsara summary keeps the lines of a multi-line detail entry apart ("; ").
  - A DAPT stop date before the DAPT start is flagged.
  - The note reads "IVT discussion / consent status / consent time" and "(Wt: 83 kg)". The age wording and Epic headings are unchanged, since that is the owner's format.
- **Trials:**
  - A follow-up Encounter no longer imports anticoagulant use at the index stroke. A last dose recorded after LKW, or with no LKW, leaves it unknown, so INTERCEPT's timing group is never wrongly met. Time passing alone no longer marks an unchanged import as out of date.
  - Registry recheck on 2026-11-14: TELE-REHAB-2, CAPTIVA and CAPPRICORN-1 records were updated; status and eligibility are unchanged.
  - Ages are read as completed years (80.5 meets MINUTE's ≤ 80).
  - The criteria tables and their exports name CLARITY's registry status.
  - Registry items with no stored rule are listed for manual confirmation.
  - TESTED's presentation criterion says LKW, as registered.
  - Labels and summaries use consistent grammar, ranges and symbols. Verbatim registry criteria are untouched.
- **Evidence:**
  - New entries, each re-read against its abstract on 2026-11-14 and labeled as postdating its guideline:
    - OPTIMAL-STROKE, INSIST-IT, BRETIS-TNK2, ASAP-TOO and SIMPLAAFY;
    - a 2026 review of thrombolysis in pregnancy;
    - STREAM and Lp(a)HORIZON;
    - the SVIN 2026 ICAS-LVO practice update;
    - both HINTS cohorts;
    - the LIBREXIA-STROKE registry status. No asundexian approval is claimed; the label could not be read.
  - No guideline grade changed.
  - App-authored prose uses US style and one name per instrument, and the ICH topic links to the ICH surgery card. See [docs/evidence-ledger-2026-11-14.md](docs/evidence-ledger-2026-11-14.md).
- **Search:**
  - A thrombolytic drug name also finds targets written in IVT terms, ranked below literal matches ("tpa contraindications", "bp after tnk", "tnk checklist").
  - Phrasings are normalized: mechanical thrombectomy, IV/intravenous thrombolysis, thrombolytics, reversal agents, DVT/VTE.
  - "cholesterol" finds the lipid topics.
  - Over 3,138 queries, 112 empty results now return results and none became empty.
- **Shell and accessibility:**
  - Evidence and Calculators filter rows no longer shift on the first keystroke.
  - The pinned wide-pane titles no longer collapse.
  - Short pages no longer scroll by the dock height.
  - The retired page is reworded and has 44 px targets.
  - Status regions exist before their text.
  - The bare "/" shortcut is removed (WCAG 2.1.4); Ctrl/⌘K remains.
  - The phone "Jump to" select waits for Enter or a pick (WCAG 3.2.2).
  - The search dialog's key hints wrap.
- **Offline and updates:**
  - The build writes a SHA-256 table for every precached file. An update installs into a staging cache and replaces the previous version only if every file matches, so a partly propagated Pages deploy can no longer pin a stale app.js and leave Evidence and Calculators unavailable. The current version keeps running and a later check retries.
  - Installs no longer download the 12 iOS launch-screen images (367,861 bytes). The one a device uses is cached on its first request, which takes the precache from 2.14 to 1.82 MB.
  - Retired Stroke storage keys are cleared once, on the first v7 visit, rather than on every load, because other apps share the origin.
  - Dead CDN, shell and withdrawn-asset branches are removed.
- **Metadata:**
  - The page has a canonical URL and link-preview tags.
  - The installed app adds Trials and Calculators shortcuts.
  - `data/sources.json` publishes real record counts.
  - `llms.txt` says the MCP server is repository-local.
  - The owner's description and launch colors are unchanged.
- **Engineering:**
  - CI runs on Node 24 with current action majors (`.nvmrc`; engines `node >= 22`).
  - The browser smoke test pins its clock, so a run started in the repeated autumn daylight-saving hour no longer fails.
  - The offline checks now cut the server as well as the page, and require the worker's 503 for an uncached probe.
  - `validate:citations` accepts next year's citations.
  - `npm audit fix` (non-breaking) reduced advisories from 18 to 6 in the root tree and from 9 to 1 in `mcp/`. The rest need major upgrades of development tooling (vitest, esbuild, zod) that does not ship to Pages.
- **Budget:** the JavaScript ceilings rise by about 2% (initial 133 KB gzip / 390 KB raw; all JS 268 KB gzip / 884 KB raw) for the safety wording and accessibility state above. The reason is recorded in `scripts/check-asset-budget.mjs`.

## v7.11.1 — 2026-11-09 — Remove closed MIRROR enrollment pathway

- **IPH algorithm:** removes the MIRROR registry screening branch following closure of active screening and new enrollment. MINUTE criteria remain unchanged; deep IPH endoscopic surgery outside MINUTE remains a case-by-case discussion with the on-call stroke attending and inpatient neurology attending.
- **Scope:** this is an enrollment-pathway update. Existing MIRROR participants continue protocol-guided follow-up; unrelated protocol criteria and review dates are preserved.
- **Release:** refreshes the rendered protocol baselines, generated public data and service-worker cache version so returning users receive the update.

## v7.11.0 — 2026-11-07 — Accessibility, layout and search fixes (outside the Protocols tab)

From a read-only audit of accessibility (axe-core across 136 page states plus keyboard, zoom, forced-colors and reflow checks), layout (690 captured states at six widths in both themes) and performance. The Protocols tab is unchanged.

- **Trials:** on phones and tablets, "View N possible candidates" opened the Retired destination page (its `#trial-results` link was read as a route); it now scrolls to the results and focuses the result summary. The trial-criteria dialog keeps its title and Close button visible while its body scrolls (on screens taller than 440 px). Registry links show one external-link marker instead of two. The database search's accessible name now starts with its visible label (WCAG 2.5.3).
- **Case bar:** the thrombolytic "Dose table" link is shown only for acute ischemic stroke, a recorded administration, or before a diagnosis is chosen, no longer in ICH, SAH, TIA or other encounters.
- **Short screens (phone landscape, 200–400% zoom):** at 440 px tall or less, the header and case bar scroll with the page instead of covering most of it, so content and keyboard focus stay visible (WCAG 1.4.10, 2.4.11). The Protocols surface keeps its sticky chrome.
- **More panel:** closes when focus moves outside it, so it no longer covers the focused control; a press inside the install sheet no longer closes it; Escape in the install sheet closes only the sheet; Escape returns focus to More only when focus was inside the panel.
- **Global search:** the search field shows a focus indicator and its placeholder meets 4.5:1 contrast.
- **Forced colors (Windows High Contrast):** selected, pressed and current states, external-link markers and the case bar's Copy button stay visible.
- **Evidence:** search no longer re-normalizes every record on each keystroke (typing "thrombectomy" letter by letter: 229 → 2.5 ms of search work unthrottled; identical results and order for 2,061 queries in every care setting). The wide index separates each section's topic count from its heading, for sight and for screen readers.
- **Polish:** Trials, Evidence, Calculators, search and install-option failure states are styled like the rest of the app (the Protocols and Quick reference fallbacks are unchanged); checklist selects line up from 481 px; reference tiles keep the same ink in dark mode.
- **Tests:** the smoke check that compares `--case-bar-h` with the case bar's height now waits for a rendering opportunity instead of a fixed 150 ms.

## v7.10.3 — 2026-11-04 — Trial criteria and registry-reference update

- **MINUTE:** the stored full criteria now include all eight registry inclusions and 17 exclusions, checked against the official protocol-training materials. Consent, bleeding diathesis, active infection, follow-up-limiting conditions and concurrent interventional trials remain explicit manual confirmations; no automated eligibility rule changes.
- **DISCOVERY:** adds NCT04916210 as an observational reference-only profile with core and tier-specific criteria. It appears in the Database and relevant criteria tables, and is never an automated screening candidate.
- **CLARITY:** remains actively recruiting on the maintainer’s November 4 confirmation. The app retains the separate dated registry record, which still says NOT_YET_RECRUITING, rather than claiming the registry has changed. No participating-site details are published.
- **STEP:** adds corroborated imaging-confirmation and repeat-imaging details. Unresolved M2 territory-boundary and numeric ADC thresholds are omitted pending the current approved domain protocol. No disputed numerical rule is introduced.
- **Sources and privacy:** STEP, MINUTE, CLARITY and DISCOVERY registry records were read November 4; other review dates are preserved. Local participation, contacts, emails and patient information remain private. Protected protocols and their snapshots are unchanged.

## v7.10.2 — 2026-11-01 — SISTER and FASTEST Part 2 removed from the Trials screener

- **Trials screener:** at the owner's request, SISTER (NCT05948566) and FASTEST Part 2 (NCT07227246) are removed from the screener, the criteria tables, the Database and global search. 14 profiles remain (12 screened, 2 reference-only); no other study's criteria changed, and an independent differential check of about 80,000 randomized screening states found identical results for the remaining studies before and after the change.
- **Questions removed with them:** the four exclusion questions that only these two studies asked (IV thrombolysis given or planned, factor Xa or direct thrombin inhibitor within 48 h, oral anticoagulant within 7 days, brainstem hemorrhage). The anticoagulant answer and its Encounter import still set DOAC or LMWH at ICH onset (MINUTE) and oral anticoagulant at the index stroke (INTERCEPT); an Encounter last-dose time still only bounds use at onset. The "None" anticoagulant option no longer adds "or in the past 7 days", since no listed study reads that window.
- **Unchanged:** the FASTEST Part 1 result remains an Evidence study summary. The Protocols tab is unchanged. The change is recorded in [docs/source-limits.md](docs/source-limits.md).
- **Tests:** coverage that used the two studies now uses the remaining ones; a case-bar test pins its clock so it no longer fails during the repeated hour when daylight saving ends. The browser smoke's theme loop now waits for the Encounter route after each run, so the More panel's close-on-navigation can no longer undo the next run's open (an intermittent CI failure since 7.8.1).

## v7.10.1 — 2026-10-31 — CLARITY shown as recruiting

- **Trials screener:** CLARITY (NCT07174414, cilostazol after ischemic stroke or high-risk TIA) is shown as recruiting on the maintainer's report, so it is now screened rather than listed under Later. ClinicalTrials.gov still listed the study as NOT_YET_RECRUITING (start date 2026-10; last update posted 2026-10-26) when rechecked on 2026-10-31, so its status reads "Recruiting (registry not yet updated)", the card keeps the registry status, and the copied screening summary names the exception. Eligibility criteria are unchanged; confirm current recruitment, local site activation and consent requirements with the study team.

## v7.10.0 — 2026-10-31 — Evidence-currency update (outside the Protocols tab)

Seven domain sweeps searched for guidelines, trials and label changes published or presented from January 2025 to 31 October 2026 that the Evidence and Trials content did not yet reflect. An independent verifier re-read every source and accepted, corrected or rejected each proposal; a further verified pass covered items the verifiers said were missed, and two independent reviews checked the applied diff. Every change, its source, the access level and the supporting passage is in [docs/evidence-ledger-2026-10-31.md](docs/evidence-ledger-2026-10-31.md). The Protocols tab is unchanged; findings that bear on it are reported for the owner in [docs/protocols-review-notes-2026-10.md](docs/protocols-review-notes-2026-10.md). Guideline grades are unchanged; evidence newer than a guideline is labelled as postdating it and carries no grade; no conference-only result is used.

- **Thrombectomy:** new study cards for MILD-MT (NIHSS <6) and LATE-MT (24–72 h), both open-label, perfusion-selected and from China, with their harms; the EVT card states their selection criteria. One- to three-year follow-up of OPTIMAL-BP, ANGEL-ASPECT, SELECT2, ATTENTION and TESLA; DISTAL and ESCAPE-MeVO secondary analyses; early vs delayed extubation (EDESTROKE).
- **IV thrombolysis and acute care:** late-window IVT harm and ETERNAL-LVO; TEMPO-2 secondary analyses (disabling deficits, occlusion status) and a minor-stroke meta-analysis; PRACTISE (multimodal CT lowered thrombolysis use); ZODIAC (flat positioning before EVT) and HeadSOAR (no benefit of flat positioning after EVT); MSU-TELEMED; in-hospital stroke delays; ESO's 2026 evidence update. CRAO: TenCRAOS and THEIA do not support routine IVT.
- **Neuroprotection:** four positive 2026 trials from China (EMPHASIS, LAIS, ERASE-STROKE, TASTE-2) and neutral ACTISAVE and MIST-A are listed as unreplicated and postdating AHA 2026, whose COR 3: No Benefit is unchanged; nerinetide's post hoc signals are labelled hypothesis-generating.
- **Hemorrhagic stroke:** anticoagulation after ICH in AF (2025 six-RCT meta-analysis; ENRICH-AF's lobar-ICH safety stop, with no unpublished results used); RECAP-ICH; STATICH-Antiplatelets; pooled INTERACT analyses with the conflicting deep/lobar evidence; ESO/EANS 2025 surgery positions; tranexamic acid IPD meta-analysis; MARS AVM rupture risk; DOAC vs VKA in CVT; SAH decision rules and an LP audit; de novo aneurysms; cavernoma outcomes; ADPKD screening.
- **Prevention:** CREST-2 and CREST-H cognitive outcomes; Ez-PAVE, ESPRIT and RECAP-ICH targets; STAREE and VESALIUS-CV (primary prevention); LIBREXIA-ACS futility for milvexian; aspirin-switch network meta-analysis; LAMP and early GLP-1RA; post-stroke PAP; T3CAD; the AHA ARIA Summit guidance for anti-amyloid therapy.
- **AF and cardioembolism:** ACC/AHA 2023 device-detected AF grades with ARTESiA and NOAH-AFNET 6 prior-stroke subgroups; LAA closure vs anticoagulation; SCAI/HRS 2025 LAAO; stroke despite anticoagulation (WSO); STABLED, ALONE-AF and OCEAN after ablation; OPTIMAS and ELAN timing analyses; ARCADIA bleeding; antiphospholipid prevalence.
- **Recovery and populations:** CSBPR 2025 (mobilization, depression, fatigue options), ESTREL (levodopa), Walk 'n Watch, OPTIMISTmain monitoring, FAST falls program, seizure prophylaxis trials, the acute imbalance syndrome, WSO sex and gender, the IPSO pediatric ICH consensus, VasCog-2-WSO, GOLDEN BRIDGE II and AHA health-literacy guidance.
- **Trials screener:** TELE-REHAB-2 now follows its current registry eligibility (onset 90–270 days, age 18–85, ARAT 14–44); registry dates for CAPTIVA, CLARITY and the other profiles were rechecked on 2026-10-31. Reports of a CAPTIVA arm change could not be checked against an NIH or registry source, so the screener does not assert one.
- **Not added (unverified in this session):** ENRICH-AF results presented at ESC 2026, the 2026 AHA/ASA rehabilitation guideline's recommendation text, asundexian's regulatory status, AVERT DOSE and the CAPTIVA arm change; several publisher, NIH and ESC sites were unreachable.
- **Search:** trial names that appear only in card details were added to topic keywords so global search finds them. Known side effect: the Evidence-search example "ELAN" also lists the SAH evaluation card (it matches "Ireland"); ELAN still ranks first.
- **Size:** `data/clinical-reference.json` 543.5 → 626.9 KB (148 KB gzip); the offline precache is 2.14 of 2.30 MiB (93%). JavaScript is essentially unchanged and within budget.

## v7.9.0 — 2026-10-30 — Evidence, trials, calculators, encounter and accessibility review

Eight review units worked in parallel against primary sources read on 2026-10-21 and 2026-10-22 (PubMed abstracts, PMC full text and ClinicalTrials.gov records; publisher sites, DailyMed and FDA pages were not reachable). The lead integrated and re-checked the highest-risk changes, and three independent verification rounds re-read the sources and the shipped code; their findings were fixed by separate units and verified again (see **Verification fixes** below). Sources, access scope and open questions are in [docs/evidence-ledger-2026-10-21.md](docs/evidence-ledger-2026-10-21.md) and [docs/review-2026-10-21/](docs/review-2026-10-21/). The Protocols tab is unchanged; possible Protocols issues, including one cross-surface conflict that needs the owner's decision, are in [docs/protocols-review-notes-2026-10.md](docs/protocols-review-notes-2026-10.md).

- **Includes 7.8.1–7.8.3** (released on `main` while this review ran; they had no changelog entry): the case bar names why an IVT dose is held and links the dose table; a sticky header with three external-reference tiles (Telestroke Map, UpToDate Expert AI, OpenEvidence); dark mode by default on the public site; wide screens show Evidence and Calculators as a list beside one open pane; the bedside quick reference on the Protocols tab is one disclosure that starts closed; the Encounter shows elapsed minutes and leaves the remaining time to the case bar. In the merge the ticking elapsed-time line keeps `role="timer"`, so screen readers are not interrupted every minute; the case-bar IVT hold and the next-entry cue now share one rule (`src/ivt-hold.js`). Neither names a hold after a recorded administration (an agent selected and a valid past time, as for the monitoring timer) or a Not recommended decision; on 7.8.3 the cue could still say "IVT held" after IVT was given. A recorded or uncertain CT hemorrhage is named first and an unassessed anticoagulant next, as in 7.8.1. Then comes a contradicted answer that can hold IVT, which the case-bar title also reports beside an anticoagulant hold. A contradicted benefit-tier entry, such as an antiplatelet, an ACE inhibitor or seizure at onset, never holds IVT and is not named. The per-surface scroll padding below includes the 7.8.1 header height, so a case-bar link, a protocol deep link, the next-entry cue, a calculator deep link or the skip link lands where it does on 7.8.3, at every width; the Alteplase and DEFUSE-3 calculator links, which 7.8.3 left under the section nav on wider screens, now land clear of it.
- **Protocols preservation:** the rendered Protocols lock now also runs at phone width (390 px) against the same baselines and fails when protected text is clipped out of reach. CI runs both.
- **Evidence (EVT and systems of care, previously unreviewed):**
  - EVT is graded only for its studied population: ICA/M1, NIHSS ≥6, prestroke mRS 0–1 and window-specific ASPECTS; prestroke mRS 2–4 only for ICA/M1 within 6 h with ASPECTS ≥6.
  - Direct-to-angiography is a 2b "may be considered", not a directive; mobile stroke units apply to thrombolytic-eligible patients; rural bypass of a proficient local center is COR 3: No Benefit.
  - Trial designs, populations and early stopping are corrected (PRISMS, ATTENTION, DISTAL, TESLA, PEARL, BEST-MSU, RACE pooled accuracy). Newer evidence (ATLAS, DIRECT ANGIO, CHOICE-2, IAT-TOP, TESLA, ANGEL-REBOOT) is labelled as postdating the guideline.
- **Evidence (prevention and stroke mechanisms, previously unreviewed):**
  - AF anticoagulation timing now leads with the AHA 2026 grade (2a, selected milder strokes) and labels CATALYST as postdating it.
  - BASIS (intracranial stenting) is reported as the positive trial it was, with its procedural risks; reduced ejection fraction without thrombus is graded 2b, not dismissed.
  - Carotid <50% is COR 3: No Benefit; CREST-2 is labelled as newer than the guidelines with its population and crossover.
- **Evidence (recovery, inpatient care and specific populations, previously unreviewed):**
  - Anti-amyloid therapy: both appropriate-use recommendations advise against IV thrombolysis (fatal hemorrhages reported; ARIA can be missed on CT/CTA); thrombectomy without thrombolysis should be considered for LVO.
  - SSRIs for recovery are COR 3: No Benefit (FOCUS, AFFINITY, EFFECTS: no functional benefit, more fractures).
  - Pediatric EVT, prior-disability EVT and post-EVT BP harm keep their population limits; driving after seizures follows the AAN 2025 three-month position.
- **Evidence (IVT and hemorrhage, second check):** the US tenecteplase label (3 h; weight bands deliver more than 0.25 mg/kg below 100 kg) is stated beside the guideline dose; malignant-edema COR 3 categories are separated (Harm vs No Benefit); BP-card populations are restored.
- **Evidence presentation:** each collapsed topic shows its bottom line in full (never truncated: a clamped sentence can lose its qualifier) with its contents, and a section index. On screens 1100 px and wider with no search or filter, the 7.8.1 list shows titles only and the open pane shows the chosen topic's bottom line; the full list with bottom lines, contents and the section index shows below 1100 px or once a search or filter is applied.
- **Trials:** all 16 profiles re-read on ClinicalTrials.gov on 2026-10-21. Study-specific facts (language, rehabilitation setting, current mRS, ABCD², antithrombotic therapy and others) now have controls, so VERIFY, TELE-REHAB-2, MR-PICS, SCOUTS-3, TESTED and CLARITY can be fully answered; CLARITY's ABCD² and antithrombotic facts were not reaching the screening engine. Rejected entries are printed as "(invalid entry; treated as unknown)"; each candidate in the copied summary has its registry link; an imported NIHSS that excludes untestable items says so.
- **Calculators:** an invalid DEFUSE-3 ASPECTS (for example 11 or 5.5) no longer reads as "screen met"; the ICH score requires an explicit answer for every criterion; global search finds worksheets by synonym; STOP-BANG warns about a neck size in inches; CHA₂DS₂-VASc and PHQ-2 limits note ESC 2024 CHA₂DS₂-VA and the PHQ-2 cutpoint population. The MCP tools match Encounter on implausible height and accept the DEFUSE-3 selection modality.
- **Encounter and notes:**
  - Times on the other side of a daylight-saving change carry their UTC offset; an unexamined NIHSS no longer reads "partial sum 0"; "EVT puncture: not documented" keeps a recommendation or consent from reading as a performed procedure.
  - Consent times without a status and discovery times with a known LKW are no longer dropped; discovery before LKW is flagged; flagged times keep the typed value; CTP export values are rounded.
  - EVT screen messages give the window-specific AHA 2026 tier for baseline disability and large cores; TIA readiness keeps vessel imaging and ECG open when marked "not indicated"; the case bar flags post-IVT BP at exactly 180/105.
  - After 2 h without an entry, a notice asks whether the encounter belongs to a previous patient (in memory only).
- **Accessibility and design:** at the default text size, keyboard focus is no longer hidden under the sticky header, case bar, section and protocol bars, bottom navigation or update notice (WCAG 2.4.11). This includes moving between the segments of a date or time field, which Chrome reveals by the segment rather than the field box. Chromium tests measure the landing at 1440, 820 and 390 px. Because the padding now covers the stuck bars, Page Down scrolls less than on 7.8.3 and skips no text under them: about 84 px less on Protocols at 481 px wide or more (unchanged on phones), 65 px less on Encounter at 481 px wide and 501 px high or more, and about 12 px less on Encounter on phones and short screens. At larger browser text sizes, Protocols reveals land exactly as on 7.8.3, and the top of a focused card can sit under the sub-tabs; this is reported for the owner in `docs/protocols-review-notes-2026-10.md`. Search shortcuts never fire while typing; the search result count and repeated copy outcomes are announced; external links are marked and an offline note says they need internet; "Later" on an update leaves an Update badge. Calculators read as grouped lists.
- **Verification fixes (2026-10-22 to 2026-10-24):**
  - Trials: after an Encounter import, any later Encounter change marks the screen and the copied briefing as based on an earlier import, with a reapply option. "Applied" and "Live from the Encounter LKW" are shown only while they are true. Each import weighs the user's latest answers against the current Encounter with one rule: when they disagree, an exclusion becomes present and any other fact unknown, and the conflict is listed in the banner and the briefing until the user answers that fact or a new import weighs it again; a seeded randomized test checks the rule against an independent model. Changing the classification keeps only the user's own answers, and a conflict over a fact the new screen still shows stays listed. A classification switch that hides or restarts a fact does not keep the earlier answer (documented, with a more cautious option for the owner, in docs/review-2026-10-21/r3-trials.md §9.6.1).
  - Trials registry wording: STEP's timing allows presentation within 24 h, but an app-side 30-h acute screening limit (labelled as the app's, not the registry's) stops a days-old stroke from reading as a potential match. VERIFY and TELE-REHAB-2 have separate prior-stroke exclusions, as their registries word them. SISTER, SCOUTS-3, ASPIRE, FASTEST-2, TESTED, INTERCEPT, MR-PICS and SATURN wording follows the registry records re-read on 2026-10-22. Global search indexes trial conditions and summaries.
  - Evidence: rural bypass of a proficient local stroke center is COR 3: No Benefit only in a well-coordinated system, and direct transport to the closest thrombectomy-capable center is 2b where systems are not coordinated. Other corrections: LASTE enrolled patients ≥80 only with ASPECTS 4–5; SVIN medium-vessel recommendations start from their COR 3 defaults; ANGEL-REBOOT's 1-year report and IA alteplase mortality in both CHOICE-2 and PEARL are stated; CHAMPION-AF carries its population, margin and the review-reported ischemic-stroke signal; endocarditis surgery timing contrasts AHA and ESC; BASIS, ARIES-HM3, driving after seizures, antiamyloid therapy, post-EVT BP and PASCAL are kept inside their populations.
  - Encounter: a TIA DWI "No" counts as reviewed only with a completed MRI, and an MRI marked "not indicated" keeps the gap with the AHA 2023 wording. EVT messages cite a COR for prestroke mRS 2–4 only inside the AHA criteria. A CTP mismatch or ratio that rounds onto a trial threshold prints two more decimals. Treatment times before symptom discovery, declined consent with a recorded treatment and device time-zone changes are flagged in notes. The idle notice appears without waiting for a keystroke. Baseline mRS offers 0–5. Notes no longer print a doubled separator after a sentence.
  - Search and shell: one normalizer and alias table serves Evidence, global search and the Calculators filter (AF/a-fib, OSA, ABC/2, and "after thrombolysis" opens the post-thrombolysis card). Short abbreviations match at word starts, with aliases for NT-proBNP, HMCAS and tDCS. A first-visit tab offline falls back to the precached reference. Evidence and Calculators name the offline cause when the reference cannot load. Evidence counts ungraded statements separately from graded recommendations. Focus is no longer clipped under the external-link strip, and "Later" on an update moves focus to the Update badge.
- **Performance:** Encounter typing no longer restyles the whole page after Calculators has been visited (median keystroke at 4× CPU throttle 240 → 120 ms). Seven unused font faces were removed: tailwind.css 117 → 107 KB and the offline precache 2.23 → 2.06 MB (58 → 51 entries). Compared with 7.8.0, the initial module graph grew 3.9 KB gzip (124.4 → 128.3 KB) and all offline JavaScript 9.9 KB gzip (248.9 → 258.8 KB), including the 7.8.1–7.8.3 shell code. Both sit within 1.7 KB gzip of their ceilings. Two ceilings were raised as recorded decisions in `scripts/check-asset-budget.mjs`: initial 128 → 130 KB gzip and 376 → 380 KB raw; all offline JavaScript 256 → 260 KB gzip and 856 → 864 KB raw.

## v7.8.0 — 2026-10-17 — Verified clinical, workflow, design and accessibility review

Audit agents checked the non-Protocols content against primary sources: PubMed abstracts, PMC full text and ClinicalTrials.gov records, read on 2026-10-17. Separate agents verified each change and adversarially reviewed every unit before merge. Sources and access scope are in [docs/evidence-ledger-2026-10.md](docs/evidence-ledger-2026-10.md). The Protocols tab is unchanged. Possible Protocols issues are reported separately in [docs/protocols-review-notes-2026-10.md](docs/protocols-review-notes-2026-10.md), for the owner only.

- **Protocols preservation:** new locks cover the whole Protocols surface for 26 synthetic encounters (46 captures), plus source/output hashes, both run in CI. CI now also fails when the committed bundle that Pages serves is not a build of the committed source.
- **Encounter notes:**
  - Acute ICH/SAH notes state anticoagulant exposure, including "not assessed". They flag a medication list that names an anticoagulant when "none" is selected.
  - "Set unentered items to 0" asks for confirmation, and the note records which NIHSS items were bulk-set.
  - Missing or invalid core items are stated instead of silently omitted. Partial or reversed BP is no longer printed raw.
  - Unfilled prompt blanks are flagged before copy, and the team handoff adds the safety items it was dropping.
  - Every copy outcome is reported, including a copy superseded by an edit.
- **Case bar:** no actionable thrombolytic dose is shown while no drug is selected, the IVT card is held, CT shows hemorrhage or the weight is implausible.
- **Calculators and screens:**
  - SELECT2 excludes NCCT ASPECTS 0–2, and DEFUSE-3 applies its NCCT ASPECTS <6 exclusion.
  - The WAKE-UP MRI screen states the pre-stroke mRS ≤1 requirement.
  - Encounter warns about likely unit errors: creatinine, ABC/2 slice thickness, weight and height.
  - mTICI 2b is >50%. NASCET band display and its source, STOP-BANG height checks, the mRS source and the DAPT window-edge text are corrected.
- **Trials:**
  - All 16 profiles were re-verified against ClinicalTrials.gov on 2026-10-17. CLARITY was rebuilt to the current registry text.
  - Results separate potential match, insufficient information and does-not-meet. Partial Encounter data never yields a match.
  - Imported LKW stays live, and re-import no longer keeps stale facts.
  - Check dates are shown per profile. Statuses read "(registry)" and never imply local activation. FASTEST Part 1 results are noted on FASTEST-2.
  - Trials are indexed in global search.
- **Evidence:**
  - IVT/perfusion imaging grades are separated from treatment grades, and DAPT, CRAO and post-EVT BP populations are restored.
  - UFH and LMWH protamine grades are separated. CLEAR III, ANNEXA-I, ENRICH and SWITCH populations and the neuroprognostication timing are corrected.
  - Newer ICH, SAH and CVT sources are added and labelled as evidence that postdates the guideline.
- **Reliability:**
  - A failed download of a lazy surface no longer unmounts the encounter.
  - SAH opens the ICH Protocols tab.
  - "Available offline" is shown only when true. The service worker refuses a half-swapped deploy at install.
  - Worktree builds keep stable chunk names.
- **Design and accessibility:**
  - Type and spacing tokens are added. The phone case bar fits two rows and no longer moves the field being typed into.
  - Selected states are consistent, and controls meet ≥3:1 non-text contrast.
  - All axe-core WCAG 2.2 AA violations (70 nodes) are fixed.
  - The external-links row is compact. On macOS, Ctrl+K inside a field is left to the field.
- **Budgets:** asset budgets were raised by 3–5% as a deliberate decision for the verified safety logic, content and accessibility CSS. Measured initial JS is 124.4 KB gzip, up from 119.3 KB. This release claims no speedup.
- **Not in this release:** the EVT/systems and prevention/rehabilitation evidence units did not finish independent review before the deadline. Their cards are unchanged from 7.7.13.


## v7.7.13 — 2026-10-04 — Protocol tab switching lands at the top

- **Protocols:** switching between the ICH and Ischemic/TIA tabs (sticky bar or arrow keys) now scrolls to the start of the newly opened protocol. Previously the new panel could still be mounting, the scroll was skipped, and the view stayed mid-page.

## v7.7.12 — 2026-10-04 — Calculator and first-use review fixes

A round-10 review checked every calculator against its source (all correct) and walked first-use flows on phone and desktop.

- **Lobar ICH evacuation prompt:** the prompt now follows the trial's limits (NCT02880878): age 18–80, pre-ICH mRS 0–1, NIHSS ≥5. A recorded value outside those limits hides it. When age or mRS is not yet entered it reads "possible trial population (confirm …)".
- **Protocol shortcuts:** the ischemic "Acute Stroke Pathways" chips now open their targets: EVT builder, post-EVT BP and the post-lytic ICH protocol, plus the NIHSS, ASPECTS, pc-ASPECTS, alteplase and TNK tools. Previously they went to the top of Calculators.
- **Set diagnosis:** the Protocols "Set diagnosis" button returns to Encounter with Working diagnosis focused.

## v7.7.11 — 2026-10-04 — NIHSS item scores and IVT consent order in notes

- **NIHSS:** a non-zero itemized NIHSS now lists each item score in every note format (for example "items 1a 0, 1b 1, … 5a 2"), so the receiving team can compare a later exam item by item. An all-zero exam is not itemized.
- **Consent:** the IVT consent time now sits directly under the IVT consent status, labelled "IVT Consent time". It no longer appears after the EVT lines as an unlabelled "Consent time".

## v7.7.10 — 2026-10-03 — M2 dominance, time zone, door-in-door-out, lobar ICH evacuation

- **M2 occlusion:**
  - Selecting M2 offers "M2 segment / dominance" (dominant proximal, codominant, nondominant or distal), and the choice is written to the note.
  - The EVT screen then gives the graded recommendation. Dominant proximal M2 within 6 h with NIHSS ≥6 and ASPECTS ≥6 is AHA/ASA 2026 COR 2a. Codominant, nondominant or distal M2 is COR 3: No Benefit, with SVIN's 2b noted.
  - The trial screener imports the segment.
- **Time zone:** every note states that its times are local to the documenting device, with the zone. This matters on telestroke calls across time zones.
- **Transfers:** a "Departure to receiving facility" timestamp gives the door-in to door-out interval.
- **ICH:**
  - A lobar ICH of 30–80 mL with GCS 5–14 within 24 h adds a neurosurgery prompt to discuss early minimally invasive evacuation (Pradilla, NEJM 2024).
  - That trial postdates the AHA/ASA 2022 guideline.

## v7.7.9 — 2026-10-03 — Remaining round-9 fixes

- **IVT checklist:** answers where IVT benefit generally outweighs risk (AHA/ASA 2026 Table 8) are no longer counted as safety concerns. These are unruptured aneurysm, prior MI, seizure at onset, antiplatelet therapy and ACE inhibitor. They are listed neutrally on screen and in the note, and no longer produce "recorded concerns remain".
- **Wake-up stroke:** with an unknown LKW, the case bar and LKW line count down the 4.5 h-from-discovery limit that the WAKE-UP MRI route requires.
- **Diagnosis-appropriate prompts:**
  - The IVT 4.5 h and EVT 24 h countdowns show only for acute ischemic stroke.
  - The "Anticoagulation timing" evidence link shows only for ischemic stroke and TIA.
  - The case bar drops the lytic dose once IVT is documented as not recommended.
- **SAH:** reversal status and details can be recorded.
- **Note accuracy:**
  - An IVT time before the LKW is flagged for review, and so is an administration that contradicts the documented IVT decision.
  - Anticoagulant names are readable (for example "heparin (UFH)", "LMWH").
  - A running consult timer is labelled "so far".

## v7.7.8 — 2026-10-03 — SAH grades and handoff labs

Two more round-9 note-output fixes:

- **SAH:** Hunt–Hess, WFNS and modified Fisher grades completed in the Encounter worksheets now appear in every note format, including the team handoff (AHA/ASA aSAH 2023 recommends documenting a validated clinical grade).
- **Team handoff:** a Labs line now lists the entered glucose, platelets, INR and aPTT. Previously the INR behind a warfarin reversal appeared only in the Pulsara summary. The handoff also carries the antithrombotic plan, regimen and DAPT start/stop dates.

## v7.7.7 — 2026-10-03 — On-call fixes from a fresh scenario sweep

Round-9 reviewers drove new on-call scenarios (wake-up MRI, ICH and SAH on apixaban, IVT then angioedema, mimics, M2 occlusion) and read every note format. This release ships the fixes for its two high-severity findings and two quick ones.

- **IVT record:** an administration can now be recorded with its agent ("IV thrombolytic given") beside the checkbox. Previously, if the agent was never chosen in the dose calculator, every note read "IVT administration: not documented" and dropped the time and dose.
- **IVT checklist:** "Mark unanswered as No" no longer overwrites items that other Encounter entries answer. These are infective endocarditis or pregnancy/postpartum as the care context, a seizure observed at onset, and an ACE inhibitor named in the medications. They are flagged for an individual answer.
- **NIHSS re-examination:** re-scoring the NIHSS after a recorded administration no longer clears the pre-treatment safety review.
- **SAH:** an anticoagulated SAH now shows the same local-protocol reversal banner as ICH, linking to the reversal table.

## v7.7.6 — 2026-10-03 — Evidence quotes, trial screener, agent tools and visual polish

Round-7 reviewers checked all 90 quoted guideline recommendations and 88 study cards against their sources, fuzzed the trial screener against the stored registry profiles, drove the MCP server with boundary inputs, and screenshot-audited every surface in light and dark themes. Skeptic agents verified the medium findings.

- **Evidence:**
  - The large-core card now grades the common case, ASPECTS 3–5 within 6 h. It falls under the COR 1 ASPECTS 3–10 recommendation (ais-2026-114), which has no age criterion. The summary keeps the age <80, mRS 0–1 and mass-effect limits on ASPECTS 0–2. The card also adds SVIN 2025's Class I for ASPECTS 0–5 within 6 h (age 18–80), and its SVIN source note records the full-text check.
  - The MeVO card quotes SVIN 2026's 2b for distal, codominant or nondominant M2 with a disabling deficit and NIHSS ≥6, beside the AHA COR 3: No Benefit. The SVIN source note records the full-text check.
  - The CVT key point carries the archived editorial note explaining why it says "chronic major risk factors" rather than thrombophilia.
  - HERMES is labelled as five RCTs treating up to 12 h, most within 6 h.
- **Trial screener:**
  - A DOAC or warfarin last taken more than 7 days ago no longer imports as use at onset, including on reapply. Previously this wrongly excluded the patient from MINUTE.
  - NIHSS (ICH), atrial fibrillation, statin at onset (ICH) and oral anticoagulant at the index stroke (ischemic/TIA) now have controls. Every imported fact that a modeled study uses can be changed, and changing OAC clears the facts derived from an imported anticoagulant.
  - ACA, PCA and vertebral occlusions import as "Other"; an M3/distal occlusion is labelled "not imported".
  - Answering "Pregnancy: absent" keeps each study's extra condition (post-partum, contraception, pregnancy test).
  - Changing the classification clears the derived OAC fact.
- **Agent (MCP) tools:**
  - DEFUSE-3 returns an explanatory error when the hypoperfused volume is below the core.
  - DAWN and DEFUSE-3 no longer expose misleading sub-criterion flags. A screen that is not met carries the "does not exclude EVT" note, and a 0 mL core reads as an infinite ratio.
  - Dose tools flag weights below 30 kg, and CrCl flags implausible heights.
  - Alteplase states its administration timing and scope.
  - `list_calculators` marks which entries are callable.
  - `search_reference` accepts whole questions and recommendation IDs; Evidence search also benefits.
  - Outputs carry the app version.
- **Screens:**
  - DAWN and DEFUSE-3 never show a below-threshold value as the threshold itself (for example "ratio 1.7 < 1.8", or "LKW 16:01" when outside the window).
  - DEFUSE-3 now meets its inclusive ratio ≥1.8 and mismatch ≥15 mL thresholds when decimal volumes land exactly on them (for example 21 / 37.8 mL); binary rounding previously failed these. The copied perfusion note rounds the mismatch volume to 0.1 mL.
  - Searching by a recommendation ID ranks the topic that quotes it first.
- **Visual polish:**
  - In light theme, Install App is readable again.
  - NIHSS boxes fill their row.
  - The dark-theme active tab is distinct on phones and desktop.
  - The vitals grid uses four columns from 1232 px, where the CT review value still fits, and Glucose no longer sits alone in a half cell on phones.
  - The Copy and Generate buttons match.
  - The mTICI and documentation-format selects sit in the field grid.
  - The quick-search active row has an accent bar.
  - Evidence topics get a rounded focus ring, a compact Clear filters button and a helpful empty state.
  - Protocol chevrons align.
  - Standalone scores get their own heading.
  - Trial facts no longer break mid-word, and trial key-fact controls line up within each row.
  - Trial card buttons align.

## v7.7.5 — 2026-10-03 — Evidence, calculators, on-call gaps and accessibility

Round-5 reviewers swept Evidence and Trials accuracy, calculator correctness, six timed on-call scenarios, and accessibility, offline use and performance. Skeptic agents verified the medium findings.

- **Evidence currency:**
  - The MeVO card credits AHA 2026 only for dominant proximal M2 (2a, with the NIHSS, ASPECTS and mRS conditions); codominant or nondominant M2 is COR 3: No Benefit.
  - The lipid cards follow the ACC/AHA 2026 goals: very-high-risk ASCVD LDL-C <55 mg/dL with ezetimibe or a PCSK9 antibody as needed (COR 1).
  - LAAO for a nonreversible anticoagulation contraindication is 2a (ACC/AHA 2023). The AHA 2021 2b is kept with its own population, which requires at least 45 days of tolerable anticoagulation.
  - The LV-thrombus card adds the 2022 AHA view that a DOAC is a reasonable alternative.
  - Outpatient trial tables read "Day 14 Onward"; ICH tables say intracerebral hemorrhage.
- **ICH:**
  - The shown ABC/2 volume never rounds up across a threshold.
  - A likely cm/mm unit error withholds the ICH score and the ≥15 mL prompt, and flags the note.
  - Neurosurgery prompts also fire from recorded hydrocephalus, neurologic decline, mass effect or cerebellar location. They now read as a list with the immediate-evacuation trigger first, and a pointer appears beside the Section 3 fields.
  - A cerebellar or brainstem location that contradicts "Infratentorial origin: No" withholds the ICH score and is flagged in the note.
  - The team handoff carries reversal, neurosurgery, hydrocephalus, the ICH score and the reversal time (inside the diagnosis block).
- **Bedside guidance:**
  - Encounter shows the BP target and glucose flag where they are entered; touch screens never show the case-bar tooltip. Flagged case-bar values carry a glyph.
  - The post-op checklist item states the local <14 day window.
  - While the diagnosis is TIA, a suspected cardioembolic source in the TIA review blocks a DAPT regimen, and contradictory stenosis entries are flagged.
  - Basilar NIHSS 6–9 shows its own COR 2b statement.
  - The sICH card states its 24 h guideline scope.
  - UFH dose intent is recorded.
  - The note says when every checklist item was answered No.
- **Calculators and search:**
  - NIHSS limb ataxia uses the official "one limb / two limbs" wording.
  - DAWN and DEFUSE-3 show elapsed time as floored h:mm. DEFUSE-3 explains a hypoperfused volume below the core.
  - Calculator search finds large-core and basilar screens.
  - Symptom phrasing ("headache after tnk") finds the post-lytic bleed card. "ICH deterioration" leads with the ICH surgery card, and "hypertension" finds BP targets.
- **Accessibility, offline and performance:**
  - The LKW countdown no longer floods screen readers. Threshold crossings are announced instead, for acute ischemic stroke only.
  - Accessible names now include the visible labels, and copy results are announced on every surface.
  - The window title names the current surface, including retired links.
  - An open or resumed app re-checks for updates. The update notice floats instead of shifting the form, reserves scroll room above the note buttons, and sits below dialogs.
  - The reference download is versioned.
  - iOS launch screens are restored, adding the 393×852 (iPhone 14 Pro/15/16) and 420×912 sizes.
  - The installed app can rotate.
  - The hidden Evidence surface no longer re-renders on every keystroke.
- IVT card fields reach four columns only at extra-large widths.

## v7.7.4 — 2026-10-03 — Implementation review of 7.7.3

Reviewers re-read the 7.7.3 code for clinical accuracy, logic, phone UX and note output. Skeptic agents verified each finding.

- **Reversal follows the local protocol:**
  - The reversal card and ICH banner lead with the institutional fixed 4F-PCC dose (2000 units) and its triggers: warfarin INR bands, vitamin K and INR at 30 min; factor Xa last dose <24 h; idarucizumab first for dabigatran.
  - The weight-based label or NCS/SCCM arithmetic is now a small comparison line on the card only.
  - The patient line appears only for acute ICH or SAH.
- **Protocol IVT card:**
  - A 0 mL CTP core with mismatch ≥10 mL counts as meeting the ratio.
  - Encounter-filled CTP fields are marked and locked, and the ratio is no longer locked blank.
  - The WAKE-UP MRI rule applies only to unknown onset or a known LKW ≥9 h with a discovery time.
  - A known bedtime LKW past 9 h with the WAKE-UP MRI pattern reaches the wake-up branch.
  - The known 4.5–9 h MRI box stays editable.
- **After thrombolysis:**
  - A recorded PH1/PH2 now says to start the bleed protocol if the patient is symptomatic or worsening. The prompt also shows beside the field that triggers it.
  - Angioedema stays critical.
  - IVT dose and pre-IVT BP sit right after the IVT time.
  - The note keeps the administered dose without a weight and flags implausible doses.
  - The post-IVT BP flag points to the documented pre-IVT BP.
  - The phone case bar stays at two rows after TNK.
- **Accuracy:**
  - Nimodipine label text is separated from the local split dose.
  - AF and other cardioembolic sources get distinct DAPT wording.
  - ICH SBP ≥220 shows the local first-hour rule.
  - CT hemorrhage is stated before the window message. Past 4.5 h, the hemorrhage and contraindication prompts now also state the window instead of being skipped.
  - "COR 3: No Benefit" chips are neutral again, as in 7.7.2; the 7.7.3 blue tone sat too close to COR 2a teal in dark mode.
  - NIHSS anchors keep 11 px text with a 4-line clamp, so motor anchors are no longer cut off at 1024 px.
  - The CTP screen reads "not applicable" within 4.5 h.
  - INR shows beside warfarin and aPTT beside heparin for every diagnosis.
- **Navigation and notes:**
  - The contraindications link opens the right card.
  - The anticoagulant badge opens IVT contraindications in acute ischemic stroke, and its tap target is larger.
  - Named ACE inhibitors only ("April" no longer matches).
  - A diagnosis change no longer steals focus.
  - Pulsara timeline entries are separated, and the pre-IVT BP is printed once.
  - An invalid ABCD² is flagged, and ABCD² is included in the team handoff.
  - Grade-chip punctuation stays on the chip's line.

## v7.7.3 — 2026-10-03 — On-call scenario pass

Agents worked through hyperacute ischemic, hemorrhage, TIA/secondary-prevention and visual scenarios end to end.

- **Wake-up stroke:**
  - The protocol IVT card's wake-up branch now requires the full WAKE-UP criteria: DWI-FLAIR mismatch, DWI lesion <1/3 MCA, and treatment within 4.5 h of recognition (AHA/ASA 2026, COR 2a).
  - The card is pre-filled from Encounter MRI and perfusion entries.
  - A known bedtime LKW keeps the WAKE-UP MRI screen. The note says "not applicable" when the LKW is within 4.5 h, instead of "not met".
  - Past 4.5 h with no imaging selection, the screen states the window first. A non-disabling deficit shows "not recommended" (COR 3: No Benefit) without waiting for the checklist.
- **After thrombolysis:**
  - The case bar shows the next neuro check and the administration time, flags BP above 180/105, and links the post-lytic bleed protocol (plus angioedema when an ACE inhibitor is listed).
  - When an administration is recorded, Encounter shows the pre-IVT BP fields and cautions if that BP is not below 185/110. It also lists open safety items and records the administered dose. The note's IVT administration line carries the pre-IVT BP.
  - A recorded PH1/PH2 bleed or angioedema raises a critical prompt.
  - Before IVT the BP flag uses "not below 185/110".
- **Hemorrhage:**
  - Patient-specific 4F-PCC arithmetic appears on the reversal card and in the acute ICH banner: label INR tiers capped at 100 kg; 50 units/kg for factor Xa inhibitors, with the local fixed dose shown.
  - INR and aPTT sit beside the anticoagulant for ICH.
  - Neurosurgery prompts fire from volume ≥15 mL, IVH and infratentorial origin.
  - New ICH surgical-trigger and aSAH first-hour cards (nimodipine 60 mg every 4 h × 21 days).
  - The ICH BP row adds timing (start ≤2 h, target ≤1 h).
  - The ICH protocol adds EVD for large IVH with impaired consciousness (COR 1).
  - ICH BP ≥150 is flagged, and ICH/SAH get a BP-targets link.
- **TIA and secondary prevention:**
  - DAPT is blocked when AF or a cardioembolic mechanism is documented.
  - TIA with symptomatic stenosis ≥50% maps to ticagrelor plus aspirin within 24 h (COR 2b, ais-2026-148), with a carotid revascularization timing hint.
  - The 7-day DAPT initiation statement now appears at 24–72 h.
  - The TIA risk item reads "presumed symptomatic stenosis >50%" (AHA TIA ED 2023).
  - The ABCD² goes into TIA notes.
  - AF is imported into the trial screener.
  - AF timing shows under the on-call filter, with ELAN infarct-size definitions.
- **Find it fast:**
  - Jump targets and search for EVT eligibility, posterior/basilar, large core, MeVO, swallow screen, IVT card, contraindications, safety pause and IVH.
  - Brand names and common phrasing are searchable ("coumadin", "tnk bleed", "nimodipine"), and filler words are ignored.
  - The EVT card opens on the branch that matches the recorded vessel.
  - The local labetalol ladder is shown inline on the BP card.
  - Diagnosis-gated tool links land on the "needs a … encounter" action.
- **Display:**
  - On phones the LKW date and time stack so the hour and AM/PM never clip.
  - Protected protocol disclosures get chevrons.
  - The empty BP grade column is hidden.
  - Protocol breadcrumb and sub-tabs are joined, and static on phones.
  - Teal 20 px checkboxes.
  - Touch sizing follows the pointer, with 44 px chips and toggles.
  - Dark-theme selected states are consistent.
  - "No Benefit" chips get a distinct tone.
  - NIHSS descriptors are 11 px.
  - Trials table filters match the sibling tabs.
  - The Pulsara summary separates detail entries.
  - The dose-table nearest row is shaded, not bolded.

## v7.7.2 — 2026-10-03 — Verification follow-ups

- **Checklist tiers follow the local IVT exclusion list:** extensive hypodensity, intracranial/intraspinal surgery, severe head trauma, non-compressible arterial puncture, unsecured aneurysm >10 mm and amyloid immunotherapy are now under *generally contraindicated*. The heparin item reads "within 24 h". The extra-axial neoplasm note matches the benefit-greater listing.
- **Cross-checks:**
  - Warfarin without an INR and BP at 185/110 or above are left for an individual answer.
  - The safety summary turns critical when an entered value contradicts a "No".
  - The DAPT bleeding alert names the entered value behind it.
  - After an explicit "None", an anticoagulant named in the medication text prompts reconciliation instead of a critical alert.
- **Notes:**
  - The Pulsara summary now carries entered platelets, INR and aPTT and flags an invalid weight; the decision-relevant ones show "not documented" when missing.
  - Platelets entered per µL print in K/µL.
  - Weight stays explicit for anticoagulated ICH (weight-based PCC).
  - Handoffs include the safety-review line.
- **Case bar:** wraps instead of clipping the dose at desktop widths. It stays two rows on phones, tablets and landscape screens (the section nav is static on short screens). No momentary "Check time" after setting LKW to now.
- **Navigation and search:**
  - Search focus targets use the same hand-off as the other jumps.
  - Back/Forward no longer corrupts scroll memory.
  - New encounter no longer re-saves the old tab position.
  - Navigation groups lead search results.
  - "Show N more" reaches every match.
  - Dark-theme result rows keep their colours.
  - The search close button is touch-sized; keyboard hints are hidden on touch screens.
- **Display:**
  - "COR 3: No Benefit" chips are neutral; Harm stays red.
  - Dose table frame fits the table.
  - Evidence width cap applies to prose only.
  - NIHSS descriptors get a third line.
  - Checklist selects align across rows.
  - Header no longer overlaps at 769–799 px.

## v7.7.1 — 2026-10-03 — Safety cross-checks, phone case bar, faster jumps

- **Safety cross-checks:** entered values are checked against the IVT checklist using the IVT screen's own thresholds. These are platelets (including per-µL entries), INR/PT with or without warfarin, aPTT, glucose, CT hemorrhage review, DOAC dose time against the 48 h wording, therapeutic LMWH within 24 h, UFH and anticoagulants named in the medication text. A "No" contradicted by an entered value is flagged in Encounter and in the note. "Mark unanswered as No" never answers those items. The checklist is grouped by tier, with coagulopathy (aPTT >40 s), GI/GU bleeding <21 days and treatment-dose heparin/LMWH under *generally contraindicated* and glucose under *correct, then reassess*.
- **Clinical text:** acute ICH shows a reversal prompt when anticoagulant exposure is documented, named in the medication text, or not yet assessed. The DAPT screen routes entered thrombocytopenia to individualized review and labels regimens in words with trial dosing. POINT aspirin is corrected to 50–325 mg daily (162 mg × 5 days, then 81 mg), not a day-1 load. Elapsed times read h/min.
- **Epic note:** platelets, INR and weight stay explicit for acute ischemic stroke, as do INR with warfarin and aPTT with heparin/LMWH. Other unentered optional values are omitted. Safety concerns use checklist wording. The review line states "marked complete" with the number of unanswered items. Invalid weights are marked.
- **Case bar:** wraps instead of clipping on phones and tablets, keeps the 4.5 h countdown visible and publishes its measured height for sticky offsets. The anticoagulant badge is solid. Reversal opens the ICH tab for ICH. Links work when already on their target. The tPA bolus shows its unit.
- **Navigation:** each tab keeps its own scroll position (per sub-tab). Named targets and "Review in Encounter" / blocked-copy jumps land on and focus their section. Quick-reference cards deep-link from either protocol tab. Starting a new encounter returns to the top.
- **Search:** the best match's group leads, then a stable order. Long groups show "Show N more". Quick-reference results stay on the ICH tab for ICH. Listbox markup is valid.
- **Fixes:** dark-theme contrast for classed links (trial registry links, skip link); Evidence study summaries no longer stack the year one digit per line; NIHSS descriptors wrap at word boundaries and remain in each radio's accessible name on phones; consistent page-top spacing; offline status when service workers are unavailable.

## v7.7.0 — 2026-10-03 — Deep review: on-call speed, clinical corrections, current evidence

- **Speed:** pinned case bar on every tab (diagnosis, LKW h:mm with 4.5 h/24 h countdown, NIHSS/GCS, BP, glucose, weight, dose arithmetic, anticoagulant flag, contextual BP/reversal links, one-tap note copy); `Ctrl/⌘ K` and `/` global search; phone bottom tab bar and compact grid header; tone-coded results; phone-consult fields first, kg|lb toggle, split BP, tap-to-score NIHSS (set unentered to 0, Delete clears), multi-select vessel chips, mark-unanswered-No; one-tap Copy with optional Generate preview; shorter on-screen prose.
- **Clinical corrections (protected protocols re-baselined deliberately):** hold the protocol IVT card for DOAC/unknown anticoagulant exposure or abnormal entered labs; factor Xa inhibitor/dabigatran <48 h added as an IVT contraindication; 9–24 h IVT requires LVO (COR 2b, LOE B-R); codominant M2/distal MeVO EVT COR 3: No Benefit, LOE A; post-EVT BP ≤180/105 and harm of SBP <140 after mTICI ≥2b; cryoprecipitate stated as pooled units (≈10 U); factor Xa reversal on recent/unknown dose; andexanet noted as withdrawn from the US market (12/2025) with NCS/SCCM 2026 favoring 4F-PCC; dose-proportional protamine; INR 1.3–1.9 PCC "may be reasonable"; cerebellar ICH surgery; antiplatelet transfusion harm and surgical exception; consistent TNK dose across surfaces with display rounding; NIHSS UN items totalled and annotated; DAPT guideline tiers and loading doses; corrected consent-script bleeding risk.
- **Bedside quick reference** above the protocols: dose by weight, BP targets by phase with drugs, reversal table, post-thrombolysis sICH, angioedema, malignant edema/decompression, supportive care.
- **Notes:** every exported time is local wall time (UTC offset only for a repeated hour); add disabling deficit, weight, calculated administered dose and ICH score; flag invalid ages; remove doubled periods. Fix weight decimals being rewritten while typing.
- **Evidence:** 92 topics (stroke mimics, post-IVT complications, RCVS/PRES, spinal cord infarction, code-stroke activation, chameleons, CT perfusion, imaging follow-up, classification), bedside bottom lines, 80 verbatim guideline recommendations with class/level chips, 88 study summaries with headlines (DISCOUNT, TRACE-5, ATTENTION LATE, HOPE post-EVT BP, INTERACT4, FASTEST, BRIDGE-TNK, TEMPO-2, TAPIS, TRIDENT and landmark trials), clinical search aliases, collapsed sources.
- **Trials:** registry audit (16 profiles); fix onset-band endpoint overlap and template text; MINUTE/STEP/SATURN/VERIFY exclusions; INTERCEPT timing groups; closed/unverified profiles out of the screener; FASTEST Part 2 and SISTER added; phase chips; Encounter import, key facts, compact cards and copyable summary.
- **Calculators:** worksheets score live once complete; attestation only to write into Encounter.
- **Fixes:** protocol jump links open collapsed sections; protocol BP widgets no longer clear attestations; More menu closes on Escape/outside click; case-insensitive Evidence deep links; asset budgets raised with documented rationale.

## v7.6.5 — 2026-10-02 — Timestamp integrity and evidence retrieval

- Require an explicit first/second occurrence for repeated local clock times; preserve chosen instants across supported event, onset, imaging and consent fields. Ambiguous entries remain unresolved in notes, source screens and monitoring.
- Flag reperfusion before EVT puncture in Encounter and generated documentation; expose the puncture-to-reperfusion interval without inferring unentered events.
- Find numeric study-name variants and AFib, retain Evidence filters when following matching results and returning, and restore search focus after clearing filters.
- Add source-linked APS, sudden severe headache/suspected SAH, and fibromuscular dysplasia topics (83 total). Keep selected-section review and correction limits explicit.
- Consolidate repeated Encounter controls and timestamp inputs; emit compact ES2020 syntax consistent with the existing native-API requirements, keeping every asset ceiling unchanged.
- Correct the ICH-volume entry instruction to match its cm/mm/slice-count inputs. Preserve protected protocols and the removed Trials Completed evidence subsection.

## v7.6.4 — 2026-10-02 — Correction review and maintenance clarity

- Record review of six publisher-indexed AHA correction bodies across AF guidance, acute-hospital AF and hypertension guidance; keep the unresolved hypertension correction and full-guideline limits explicit. No treatment rule, dosing output or study result changes.
- Update the immediate rollback baseline and offline documentation, and remove the stale statement that the already-resolved factor-Xa correction remains a release blocker.

## v7.6.3 — 2026-10-01 — Source precision and Encounter startup

- Correct ACTION-CVT’s observational study label and distinguish the AVERT dose-response secondary analysis from a randomized dose comparison.
- Link the endocarditis overview to accessible primary guideline sections, with the actual review scope and correction limits retained.
- Distinguish MIND’s 180-day disability outcome from its 30-day mortality outcome in the ICH surgery overview.
- Generate preload links for the exact initial JavaScript graph so Encounter dependencies can download together; lazy surfaces, installed content and clinical behavior are preserved.
- Retain all 80 topics, 58 study summaries and 16 calculator records, with the incomplete Completed evidence subsection remaining removed from Trials.

## v7.6.2 — 2026-10-01 — Study retrieval and MRI selection precision

- Show direct matching-study links above filtered Evidence topics; prioritize exact study names and abbreviations while retaining broader matches. Repeating a link reopens and focuses its summary even when the route is unchanged.
- Separate MRI lesion-extent review from an explicitly qualifying DWI territorial extent. Missing or negative findings cannot satisfy the partial MRI screen; Pulsara/Epic exports preserve the distinction and invalidate after edits.
- Compact phone navigation to two rows when labels fit, allow large-text wrapping in Evidence and Trials, and switch Encounter section navigation to its compact selector when text needs more room.
- Preserve all Evidence/study/calculator content, protected protocol locks, clinical-state safeguards and existing payload ceilings.

## v7.6.1 — 2026-10-01 — One Evidence destination

- Remove the incomplete Completed evidence subsection from Trials; retain Screener, Tables and Database.
- Preserve all 58 study summaries, outcomes, limitations and correction/source notes inside their relevant Evidence topics. Search includes study content, and old completed-study links open the preserved Evidence content.
- Keep the canonical data/API/MCP study records, clinical source text and existing payload ceilings intact.

## v7.6.0 — 2026-10-01 — Historical evidence and Encounter precision

- Restore all 273 distinct source citations from the original 264 study records to searchable Evidence topics; expand independently reviewed completed-study summaries from 29 to 58. Bibliographic recovery is separate from full outcome review, with source-access and correction limits retained.
- Require explicit adult-age and anticoagulation reconciliation for DAPT source screening, apply trial-specific age/time boundaries, and withhold automated regimens for unresolved or conflicting inputs.
- Preserve anticoagulant exposure across encounter contexts, distinguish an explicitly absent vessel target, and retain entered perfusion and post-reperfusion facts in compact handoffs.
- Deduplicate form predicates and strict numeric parsing; omit undisplayed provenance fields only from browser bundles while retaining complete canonical/API records. Existing payload ceilings, protocol locks and privacy/release gates are unchanged.

## v7.5.0 — 2026-10-01 — Clinical utility and precision review

- Remove the header Quick protocols row while retaining protocol content and deep links.
- Expand completed evidence from 16 to 29 studies and update retinal ischemia, extended-window thrombolysis and distal-vessel evidence with source-specific population and outcome limits.
- Separate ABCD² first-TIA BP from current BP, label GCS responses and document untestable components, clarify HAS-BLED criteria and simplified ABC/2, and expose renal arithmetic before rounding.
- Align selected trial criteria with live registry definitions, preserve unknowns and distinguish AF/flutter, therapeutic anticoagulation, terminal comorbidity and protocol-specific exclusions.
- Preserve session privacy, source limits, protocol locks, responsive controls and opt-in atomic offline updates.

## v7.4.0 — 2026-10-01 — Comprehensive Evidence and calculator access

- Organize Evidence into nine clinical sections with search, care-setting filters and source-bound questions; account for every archived guideline/statement document and prior clinical topic area.
- Restore modified Fisher and mTICI grading aids, add reviewed NASCET measurement arithmetic, and expose GCS and relevant worksheets directly from Encounter.
- Move Telestroke Map, UpToDate and OpenEvidence to the page header; rename the directory Calculators.
- Share calculator presentation data through the versioned offline reference endpoint and render card detail only when opened, preserving payload ceilings.
- Preserve protocol/map locks, source review limits, explicit unknown states and session-only clinical data.

## v7.3.0 — 2026-10-01 — Clinical guidance and completed evidence

- Restore 17 source-bound Evidence topics and 16 completed study cards with applicability and source-access limits.
- Add direct quick protocol navigation, TIA readiness review and local MCP reference search.
- Include references in atomic offline installation; preserve dependent state and controlled update behavior.

## v7.2.0 — 2026-10-01 — Remaining workflow conveniences restored

- Restore explicit reported NIHSS entry alongside the itemized examination, with source provenance, valid zero handling and dependent-review invalidation.
- Restore separately recorded discharge NIHSS/mRS and a compact team handoff through the existing generation/copy pipeline.
- Restore explicit current-time shortcuts for LKW, discovery and documented events; replacement requires confirmation and timestamps never attest administration.
- Restore calculator name/alias search and copying of reviewed results with source/limits, clipboard fallback and stale-response protection.
- Preserve protocol/source content, Trials workflows, session-only state and existing asset ceilings.

## v7.1.0 — 2026-10-01 — Encounter, Trials and calculator restoration

- Restore optional consultation, phenotype, diagnosis, prevention, follow-up, rehabilitation, transfer, procedure and discharge documentation within the four Encounter sections. Restore consultation/event timing, weight units, NIHSS keyboard scoring and separate IVT/EVT consent records.
- Add follow-up, progress, discharge, transfer and procedure formats through the existing Pulsara/Epic generation and copy pipeline. Keep explicit facts, unknown values, date validation and stale-draft protection.
- Restore the Trials sidebar, future-study groups, live briefing preview, database filters and responsive inclusion/exclusion tables.
- Restore 13 reviewed scoring worksheets/descriptor aids with shared Encounter inputs, explicit review and source limits. Applied ABCD²/ASPECTS scores invalidate when their sources change; follow-up notes use current PHQ-2/STOP-BANG worksheets.
- Keep the restored visual system, four destinations and session-only state; add visible Encounter navigation and reset, section shortcuts and a compact core-entry readout.

## v7.0.2 — 2026-10-01 — Original visual style restored

- Restore the original pearl/mineral app sheet, teal activity mark, Bricolage wordmark, navigation pills, section cards, rounded controls and monospaced readouts.
- Keep the trimmed Encounter, Protocols, Trials and Calculators & Links content and their existing state and note behavior.
- Use the original theme tokens, accessible control boundaries, visible keyboard focus, 44px touch controls and reduced-motion-aware transitions; retain the compact top navigation.

## v7.0.1 — 2026-10-01 — Documentation and Trials restoration

- Restore telephone Pulsara summaries and full video Epic templates from canonical Encounter fields, including optional history, examination, imaging and labs. Preserve incomplete findings, explicit events and invalidated drafts.
- Restore Trials beside Protocols; rename Tools & sources to Calculators & Links and remove the requested interface prose. These owner decisions supersede the earlier Trials retirement and visible demo labels.
- Repair skip-link navigation, elapsed protocol display and unsupported completed safety-pause attestations. Consolidate elapsed-time refresh into one clock that pauses outside relevant visible views.

## v7.0.0 — 2026-10-01 — Encounter-first workspace

- Replace the broad portal with four contextual Encounter steps, two secondary actions, embedded tools and one explicit synthetic summary. Preserve unknown/invalid states and separate decisions, consent, administration and procedure timestamps.
- Preserve locked ischemic/ICH protocols, drug modals and Telestroke Map; retire Education, trial/general guideline/reference browsing, standalone calculator directory, teaching downloads, matcher and obsolete maintenance machinery.
- Keep a bounded evidence/API/MCP closure with explicit retirement envelopes and original clinical review provenance. Allowlist published assets and reduce/tighten initial, deferred and offline budgets.
- Preserve session-only state, public/private build separation and atomic opt-in PWA updates; add focused state/arithmetic/navigation/privacy/browser/update regressions.
- Use unrounded ICH threshold flags, make fresh-TIA reperfusion review explicit, and synchronize protocol measurements with Encounter while invalidating dependent reviews after edits. Preserve entered treatment conflicts and incomplete/zero distinctions.
- Apply the owner-authorized primary-label correction to two protected ICH factor-Xa drug-removal passages; update only their four snapshot lines. Preserve all other protected content and review dates. See docs/source-limits.md for accepted wording and IMPLEMENTATION.md for verification/release status.

- Stage the public allowlist in standalone main/scheduled QA jobs and fail fast when the default published stage is missing, instead of implicitly serving source/support roots.

## v6.30.7 — 2026-10-01 — consistent documentation and reliable navigation

- Use one qualified wake-up assessment across seven documentation surfaces;
  preserve unknown discovery times and reserve “Use Now” for an explicit action.
- Repair populated follow-up handoffs, validate perfusion arithmetic without
  inferring eligibility, and retain entered rationale and applicable narratives.
- Align five Encounter source captions/links; make existing calculator PMIDs
  actionable without changing their clinical text or source-review limitations.
- Prevent stale search commands and delayed navigation from overriding newer
  choices. Keep reference navigation available during loading/failure and reveal
  calculator targets consistently. Hide search-only actions for unmounted tools.
- Make Bedside/Teaching transitions consistent and isolate nested disclosures.
- Preserve Protocols, the Telestroke map, existing downloads and unresolved
  clinical-source/correction limits.

## v6.30.4 — 2026-10-01 — clinical input and evidence consistency

- Preserve unknown, invalid and contradictory clinical inputs in helpers, trial
  screening, NIHSS summaries and copied handoffs, including explicit zero and
  separately assessed discharge scores.
- Correct scoped Encounter guidance, TOAST/SeLECT teaching, trial interpretations,
  native AAN grades, guideline provenance and separately attributed hospice
  coverage. Retain unresolved source and applicability limits.
- Repair the archived BAO and CREST-2 excerpts; regenerate TOAST and Prognosis
  handouts from their canonical cards with corrected reading order and layout.
- Support blocked-storage startup and explicit, non-destructive error recovery.
  Enforce the private-build free-text opt-out across reviewed persistence sinks.
- Reconcile search and reference labels with retained resources and synchronize
  search accessibility state with visible suggestions.
- Protocols and the Telestroke map remain excluded and unchanged.

## v6.30.3 — 2026-09-30 — reconcile duplicate clinical screens and source limits

- Make Encounter context cards respect reviewed population, imaging, treatment
  and missing-data boundaries. Correct partial/invalid NIHSS readiness and
  unrounded renal-threshold interpretation; replace misleading phone perfusion
  badges and withhold unvalidated post-IVT and Phone Consult bleeding-risk
  predictions, preserving CT observations and monitoring guidance.
- Qualify aneurysm, dissection, DECT, spasticity and PFO teaching statements;
  regenerate the dissection and prognosis handouts from their canonical cards.
- Qualify OPTIMAL-BP and ECST-2 teaching conclusions and add explicitly labeled
  registry selection context for LAIS, ERASE-STROKE and ATIS-NVAF.
- Carry source-access and pending-correction limits through guideline displays
  and the public agent index. Link the official AHA/ASA collaborative 2026
  rehabilitation guide while retaining the unavailable full-article limitation.
- Protocols and the Telestroke map remain outside the change scope. Source
  access, correction and clinical-validation limits remain explicit.

## v6.30.2 — 2026-09-30 — keep offline updates consistent

- Revalidate core files during worker installation and avoid matching files
  from obsolete caches. Synchronize HTML and versioned asset aliases so an
  accepted update executes the current application online and offline.
- Preserve explicit update consent, interrupted encounters and retired-download
  handling. Published through PR #221.

## v6.30.1 — 2026-09-30 — prognosis selector accessibility

- Expose selected prognosis options with `aria-pressed`. Published through
  PR #220.

## v6.30.0 — 2026-09-30 — reviewed clinical content and presentation

- Apply the reviewed education withholding, targeted clinical corrections,
  download cleanup and scoped responsive/accessibility improvements in PR #219.
- Preserve source-specific uncertainty and access limits; this release does not
  certify every clinical claim. Protocols and the Telestroke map were excluded.

## v6.29.2 — 2026-09-27 — remove the on-page demo notice and disclaimer footer

Owner decision. The Protocols tab is unchanged.

- Removed the "Public demo." notice at the top of every view and the global
  footer (the "Educational use only" disclaimer, the public-site and no-PHI
  notes, "Runs entirely in your browser…", "Verify every recommendation…" and
  the version line). `PHIBanner`, `SiteFooter` and their three copy constants
  are deleted.
- The build-time public-demo gate is unchanged. The build marker moves from
  the footer to the `.app-shell` root (`data-build`), where the smoke run now
  checks it. The functional guardrails (no census, imports/exports,
  persistence or patient-context URL handoff in the public build), the
  synthetic-note prefix and the agent disclaimer in the generated assets stay.
- `tests/disclaimer-bundle.test.js` becomes `tests/public-build-gate.test.js`:
  it keeps the build-gate checks and asserts the removed copy stays out of
  `app.js`.

## v6.29.1 — 2026-09-27 — post-merge review fixes

Two defects from the v6.29.0 release, reported by the post-merge review on
PR #216. The Protocols tab is unchanged.

- **"NIHSS NIHSS" in trial populations:** five completed-trial records
  (MR CLEAN, ATTRACTION, INSTANT, ATTENTION-IA and OPTIMISTmain) stored `population.nihssRange` with its own "NIHSS" prefix. The Atlas card
  and the content seeder both add that prefix, so the card and the seeded
  population strings read "NIHSS NIHSS ≥2". The values are now stored without
  the prefix, and an Atlas test fails if any record reintroduces it.
- **Contrast-lint tests:** v6.29.0 relaxed four assertions from an exact pair
  count to any number, which would also accept "0 pairs verified". They again
  pin the exact count, now 72 pairs.

## v6.29.0 — 2026-09-27 — clinical accuracy audit, evidence currency, one design system, build-time demo gate

The Protocols tab (`#/protocols/*`) is unchanged apart from the user-approved
removal of eight dead "Jump to Section" chips; the ICH snapshot is identical and
the ischemic snapshot differs only by those eight lines.

### Clinical accuracy audit

1,446 audit findings across the Encounter, Trials, Guidelines, References,
Calculators and education content were each re-checked by an independent
verifier against primary sources (PubMed/PMC, ClinicalTrials.gov, guideline
text, FDA). 1,353 were resolved in the code (corrected, or the unverifiable
detail removed or marked "needs confirmation" in the UI), 92 were refuted and
left unchanged, and findings located in the Protocols tab were reported only.
Highlights:

- **Andexanet alfa (Andexxa):** US commercial sales ended 2025-12-22 (FDA safety
  communication); factor Xa reversal recommendations, cards and notes now say so.
- **Acute DAPT calculator:** the THALES branch no longer requires an
  atherosclerotic cause (THALES enrolled noncardioembolic NIHSS ≤5) and no longer
  pre-empts Class 1 clopidogrel + aspirin (NIHSS 0-3, ABCD² ≥4 TIA) or the 2026
  Class 2a clopidogrel + aspirin path (atherosclerotic NIHSS 4-5). The 90-day
  DAPT option is labelled POINT, not CHANCE-2.
- **Early anticoagulation after AF-related stroke:** attributed to the 2026
  AHA/ASA AIS guideline (COR IIa, LOE A), not the 2021 secondary-prevention
  guideline, which predates TIMING, ELAN, OPTIMAS and CATALYST.
- **CHOICE-2** adjunctive IA alteplase: 0.225 mg/kg, maximum 20 mg, over 15 min
  (JAMA 2026, PMID 42096239).
- **mRS-9Q:** "requires constant care" maps to mRS 5.
- **CrCl (Cockcroft-Gault) card:** its state defaulted to sex "M", which hid
  the encounter's sex, so a female patient's CrCl was computed with the male
  factor (about 18% higher) unless the card's own select was changed. It now
  falls back to the encounter's sex and returns no value when sex is unknown.
- **Trial screener:** CAPTIVA requires ischemic stroke (TIA without infarction is
  not eligible); the tandem-lesion trial no longer hard-gates on IVT
  ineligibility; MOST no longer requires an ICA/M1 occlusion (matcher coverage
  42/42 criteria).
- New citation `cit-inch-2016` (INCH, PMID 27302126) and claim
  `cl-ich-bp-intensive-target`.

### Engineering and guardrails

- **Disclaimers render:** the public-demo notice and a global site footer ("Not
  medical advice, not an approved clinical tool, not local clinical policy, and
  not endorsed by any named institution. … Use synthetic data only and never
  enter PHI.") are now rendered on every view. They were previously defined but tree-shaken out of the bundle.
  `tests/disclaimer-bundle.test.js` and the smoke run assert both are in the
  shipped `app.js`.
- **Build-time demo gate:** `__STROKE_BUILD_PUBLIC_DEMO__` (esbuild define) makes
  the public build a demo build regardless of runtime flags;
  `STROKE_BUILD_TARGET=private` builds require `STROKE_BUILD_OUTFILE` and refuse
  to overwrite the published `app.js`. The footer carries the build marker.
- The public build disables API-provider key entry in Settings.

### Design and accessibility

- One token source (`src/design/tokens.css`) and one dark-mode mechanism (a
  pre-paint theme hook plus Tailwind's selector strategy); the former inline
  `index.html` styles live in `src/design/shell.css`; the unused duplicate
  modules `src/primitives.jsx` and `src/device-frame.jsx` are removed.
- Segmented controls support arrow, Home and End keys (roving tabindex).
- Tailwind config: content globs cover every source file, colour tokens support
  alpha, and the pixel-based spacing override (which dropped half steps such as
  `p-3.5`) is removed in favour of Tailwind's default rem scale.
- Typography: calculator summary badges no longer repeat "Score:" after titles
  such as "NIHSS Score" ("Score Score"); RoPE and RCVS² labels corrected; the
  Trials TIA chip reads "transient ischemic attack" and each classification
  chip has a spaced accessible name.
- Sex selectors (phone, video, CrCl) share one pattern: an empty "Select"
  option and "Male"/"Female" labels, with nothing preselected.

### Protocols tab (user-approved exception)

- Removed eight "Jump to Section" chips whose targets do not exist
  (`isch-af`, `isch-nbo`, `isch-ht`, `isch-antiplatelet`, `isch-statin`,
  `isch-icad`, `isch-cad`, `isch-seizure`). No clinical wording changed.
  `tests/protocol-toc-anchors.test.js` asserts every remaining chip resolves.

### Tooling

- `seed-content` groups guideline projections by the primary source (ignoring
  parenthetical qualifiers) and prunes projection files the sources no longer
  produce; the bundle again has 11 unique guideline records.
- `validate-inline-citations` ignores acronym fragments cut by its look-behind
  window ("OICE-2" from "CHOICE-2").
- Calculators snapshot re-baselined after line-by-line review; version 6.29.0
  across `package.json`, `package-lock.json`, `index.html`, `service-worker.js`,
  `src/app.jsx` and `llms.txt`; `data/**` and `llms-full.txt` regenerated.

### Evidence currency (2026-09-26): verified promotion batch

Twelve trials added to the Evidence Atlas, one record extended with long-term
follow-up, and two guideline files already in `src/guidelines/` wired into the
Atlas registry. Every number was checked against the PubMed record and the trial
registry by an independent verifier; fields the sources did not support were
left out rather than estimated. New and changed records carry
`lastReviewed`/`promotedDate` 2026-09-26. Completed trials 248 → 260; citations
385 → 402; Atlas guideline entries 7 → 9. The Protocols tab is untouched.

- **TRACE-5** (`trace-5`, `cit-trace-5-2026`; topic `extended-window-ivt`, also
  tagged `evt-basilar`). Xiong Y et al., Lancet 2026;407:763-772 (PMID
  41655588; NCT06196320): IV tenecteplase 0.25 mg/kg within 24 h vs standard
  medical treatment in 452 Chinese patients with basilar artery occlusion,
  thrombectomy at clinician discretion (49% overall). mRS 0-1 or return to
  baseline 38% vs 29% (adjusted RR 1.50, 95% CI 1.09-2.08, p=0.014); sICH 2% vs
  3%; 90-day mortality 29% vs 31%.
- **OPTION (tenecteplase, non-LVO 4.5-24 h)** (`option-tnk`,
  `cit-option-tnk-2026`, `cit-option-tnk-protocol-2025`; distinct from the LAAO
  `option-laao` record). JAMA 2026;335:1137-1147 (PMID 41642827; DOI
  10.1001/jama.2026.0210; NCT05752916): 566 analysed, mRS 0-1 43.6% vs 34.2%
  (RR 1.28, 95% CI 1.04-1.57; P=.02), sICH 2.8% vs 0%. Claims
  `cl-tnk-late-window-non-lvo` and `cl-late-window-ivt-non-lvo` now cite it, and
  `rec-late-window-ivt` gains a caveat that it post-dates the 2026 AHA/ASA
  guideline.
- **T-FLAVOR** (`t-flavor`, `cit-t-flavor-2026`; topic `tnk-vs-alteplase`). JAMA
  Neurol 2026;83:769-777 (PMID 42223935; jRCTs051210055): tenecteplase 0.25
  mg/kg vs Japan's 0.6 mg/kg alteplase before thrombectomy (n=218). Early
  substantial reperfusion 10.3% vs 3.6%, meeting the prespecified 90%-CI
  criterion but not significant at the conventional 95% level; no significant
  difference in 90-day function, sICH (2.8% vs 1.8%) or mortality (6.5% vs
  9.9%). Rated low certainty.
- **ATTENTION LATE** (`attention-late`, `cit-attention-late-2026`; topic
  `bridging-ivt-before-evt`). Li R et al., JAMA 2026, online 2026-09-23 (PMID
  42776543; NCT05701956): IV tenecteplase before thrombectomy at 4.5-24 h in
  basilar occlusion with NIHSS ≥10 did not improve 90-day mRS 0-2 (50/165 [30%]
  vs 50/164 [30%]; adjusted rate ratio 0.92, 95% CI 0.67-1.25); sICH 5% vs 4%;
  mortality 40% vs 43%. Replaces the protocol-only ATTENTION-LATE sentence in
  the `ia_lytic_post_evt` card.
- **ATTENTION long-term outcomes** folded into the existing `attention` record
  (`cit-attention-1y-2024`, `cit-attention-3y-2026`; no new trial record).
  1-year (PMID 39186280): mRS 0-3 44.6% vs 19.4% (adjusted rate ratio 2.23, 95%
  CI 1.51-3.29). 3-year (PMID 41460644): mRS 0-3 38.4% vs 18.3% (adjusted RR
  2.05, 95% CI 1.35-3.11, P=.001); cumulative mortality 55.7% vs 73.1%. The
  record also gains registry-verified exclusion criteria and drops an
  unsupported "stopped early" limitation.
- **ASSET-IT** (`asset-it`, `cit-asset-it-2025`; topic
  `acute-antithrombotic-adjuncts`). NEJM 2025;393:1191-1201 (PMID 40616232;
  NCT06134622): 24-h IV tirofiban started within 60 min after IV thrombolysis in
  thrombectomy-ineligible noncardioembolic stroke; mRS 0-1 65.9% vs 54.9% (RR
  1.20, 95% CI 1.07-1.34), sICH 1.7% vs 0%. Single country; conflicts with MOST;
  the guideline grade for IV tirofiban remains IIb.
- **INSTANT** (`instant`, `cit-instant-2026`; topic
  `acute-antithrombotic-adjuncts`). JAMA 2026;335:1949-1958 (PMID 42100960;
  NCT05604638): IV tirofiban 4-24 h after tenecteplase in non-LVO/MeVO,
  noncardioembolic non-responders; mRS 0-1 63.8% vs 52.2% (RR 1.22, 95% CI
  1.02-1.46). Makes the existing `tirofiban_no_occlusion` card citation
  traceable in the Atlas.
- **OPENS-2** (`opens-2`, `cit-opens-2-2025`; topic `acute-neuroprotection`).
  Lancet 2025;405:486-497 (PMID 39922675; NCT04681651): normobaric hyperoxia
  (10 L/min for 4 h) with thrombectomy improved the 90-day mRS shift (adjusted
  common OR 1.65, 95% CI 1.09-2.50). The 2026 AHA/ASA recommendation
  ais-2026-62 (IIb) uses its eligibility phenotype.
- **POST-TNK**, **POST-UK** and **ATTENTION-IA** (`post-tnk`, `post-uk`,
  `attention-ia`; topic `ia-adjunct-after-evt`). All NEUTRAL. IA tenecteplase
  after eTICI 2c-3 reperfusion, mRS 0-1 49.1% vs 44.1% (aRR 1.15, 95% CI
  0.97-1.36; JAMA 2025, PMID 39804681). IA urokinase 100 000 IU, 45.1% vs 40.2%
  (aRR 1.13, 95% CI 0.94-1.36; sICH 4.1% vs 4.1%; JAMA 2025, PMID 39804674). IA
  tenecteplase after posterior-circulation recanalization, 34.6% vs 26.0% (aRR
  1.36, 95% CI 0.92-2.02; sICH 8.3% vs 3.1%; BMJ 2025, PMID 39809509).
- **OPTIMISTmain** (`optimistmain`, `cit-optimistmain-2025`; topic
  `stroke-unit-care`). Lancet 2025;405:1909-1922 (PMID 40412428; NCT03734640):
  low-intensity post-thrombolysis monitoring in stable NIHSS <10 patients gave
  only weak evidence of non-inferiority (mRS 2-6 RR 1.03, 95% CI 0.92-1.15;
  margin 1.15). Rated low certainty; the default monitoring schedule is
  unchanged.
- **HeadSOAR** (`headsoar`, `cit-headsoar-2026`; topic `stroke-unit-care`). BMJ
  2026;394:e100363 (PMID 42624516; NCT06115707): neutral, head elevation 30-40°
  vs flat 0-10° for 72 h after successful thrombectomy did not significantly
  shift 90-day mRS (adjusted generalised OR 1.12, 95% CI 0.97-1.29; P=0.14).
- **2026 AHA science advisory on minimally invasive ICH evacuation** registered
  as `cit-aha-mis-ich-2026` and `gl-aha-mis-ich-2026` (Wolfe SQ et al., Stroke
  2026; PMID 42634945; ungraded). Claim `cl-ich-mis-evacuation` now cites it and
  the neutral MIND trial (PMID 40892424). The 2022 AHA/ASA MIS grades are
  unchanged.
- **2026 AHA/ASA adult stroke rehabilitation guideline** registered as
  `cit-aha-rehab-2026` and `gl-aha-rehab-2026` (Richards LG et al., Stroke,
  online 2026-08-27; PMID 42657476). It replaces the 2016 guideline (PMID
  27145936). The guideline-library record is re-verified and stays source-only
  (`coverage.status: source-unavailable`): the full text was not retrievable in
  the review environment, so no COR/LOE was added or changed.
- **Clinical text.** The `tnk_late_window` card corrects its OPTION bullet
  ("RR", not "aRR"; the unsupported "~74% MeVO" and "no EVT option" wording is
  replaced with the ESOC secondary-analysis figure and the trial's exclusion of
  planned EVT) and adds TRACE-5 and ATTENTION LATE. The `ia_lytic_post_evt`
  card reports the published ATTENTION LATE result and the neutral POST-TNK,
  POST-UK and ATTENTION-IA trials. The `tirofiban_no_occlusion` card adds
  ASSET-IT. The basilar-artery-occlusion education card's IVT bullet now
  separates TRACE-5 (IV tenecteplase ≤24 h) from ATTENTION LATE (no benefit
  from adding tenecteplase before thrombectomy at 4.5-24 h).
- Tests that pin the completed-trial and citation counts now pin 260 and 402.

## v6.28.2 — 2026-09-19 — calculators and the guideline index join the reference visual system

Presentation-only follow-up to v6.28.1, from a fresh rendered survey of the
clinical/scientific surfaces in both themes at phone and desktop widths. The
Protocols tab is untouched and its `#/protocols/*` snapshot lock passes
unchanged. No clinical wording, calculator logic, citation or data record
changed. The survey found zero console errors, zero un-instantiated icons and
zero horizontal overflow; what it found was the one research sub-tab that had
not yet joined the v6.28.0 visual system, and a phone layout fault in the rows
that had.

- **Calculators share the Reference Library header.** The twenty-two
  calculator cards each carried a full-width wash — cobalt, crit, warn, slate,
  pink, rose, orange, teal, ok — with a matching title colour, which read as a
  rainbow list in light mode and as heavy saturated blocks in dark. They now
  use the same neutral card as the Reference Library sections: title in ink, a
  small tonal disc that carries the calculator's semantic colour on its icon
  alone (crit for NIHSS, ICH score, ICH volume, FUNC and HAS-BLED; warn for
  ABCD², PHASES, Hunt & Hess and the SPAN/DRAGON/SEDAN group; ok for mTICI;
  neutral for GCS, mRS and the disabled andexanet tool; cobalt for the rest),
  the score or input state as muted meta on the right, and the CSS chevron
  that turns when the row opens. The two rows that hand-drew a chevron icon
  lose it. Inside the rows nothing changes: the large tonal score, the tinted
  notices and the source footnotes stay as they were.
- **The Quick Dosing Reference, patient snapshot and auto-sync strips** above
  the list drop their sand and cobalt washes for the same neutral card (the
  dosing strip gets a warn disc with a pill icon), so the tab reads
  top-to-bottom as one list.
- **Guideline index rows are neutral.** The 109 source rows on the Guidelines
  tab sat on a cobalt tint with cobalt titles — cyan on dark — and the section
  rows inside an opened guideline did the same. Both now use the neutral card
  with the title in ink, the entry count as muted meta and the CSS chevron.
- **Phone rows keep the icon beside the title.** `index.html`'s legacy phone
  rule wraps every `.flex.gap-3` row, so a long Reference Library or
  calculator title pushed its icon disc onto a line of its own and the status
  under that (rows up to 155px tall at 390px). Below 640px the section summary
  is now a two-column grid — disc left, title beside it, and any trailing
  status, hint or chip on its own line under the title. Measured at 390px in
  both themes: no row has its disc on its own line, and the tallest calculator
  row is 101px.
- **The institution config loads again.** `loadConfig` awaited
  `Promise.all([baseFetch, localFetch])`, but the `localFetch` declaration had
  been lost in an earlier refactor, so every page load threw a
  `ReferenceError` that the surrounding `catch` swallowed: `config.example.json`
  was requested but never read (the orphaned response also kept the page from
  ever reaching network-idle, which is why the touch-target linter timed out
  on a clean checkout), and `institutionLinks` / `ttlHoursOverride` never
  applied. The optional `config.local.json` override is declared again — only
  requested under the localhost `?localConfig=1` opt-in, resolving to null
  when absent — and a source check pins the declaration.
- Version bumped to 6.28.2 so the service-worker cache key and `?v=` asset
  queries roll for returning visitors; `package-lock.json`, which had stayed
  at 6.28.0, now carries the release version too.

## v6.28.1 — 2026-09-19 — contrast and polish pass over the clinical/scientific surfaces

Presentation-only follow-up to v6.28.0, from a fresh audit of the surfaces
that carry clinical and scientific material (Guidelines, Reference Library,
Calculators, Educational Resources, Trials) in both themes at phone and
desktop widths. The Protocols tab is untouched and its `#/protocols/*`
snapshot lock passes unchanged. No clinical wording, calculator logic,
citation or data record changed. The audit found zero console errors, zero
un-instantiated icons and zero horizontal overflow on every surface; what it
did find was contrast debt and one wayfinding nit, fixed here.

- **The active research sub-tab is legible in dark mode.** The active pill
  used `dark:bg-cobalt-500`, but dark redefines `--cobalt-500` as a
  *brightened text/link step* (~4.7:1 on the page canvas) — as a fill under
  white text it measured 3.2:1. The pill now keeps `bg-cobalt-600` in both
  themes (dark never redefines it): 5.3:1 in light, 6.7:1 in dark. The
  Educational Resources category chip ("All Modules") used the same pattern
  and takes the same fix.
- **Calculator source citations clear AA on tinted cards.** The seventeen
  `Source:` footnotes under the research calculators are `text-slate-500` at
  11px; on the rose/pink/teal/sand card washes they measured 4.0–4.4:1.
  Now `text-slate-600` (≥ 5.5:1 on the deepest wash; dark already used the
  muted-ink token and is unchanged).
- **Six more undefined Tailwind ramp steps are gone.** The v6.28.0 hunt for
  classes that name ramp steps the token system never defined (so Tailwind
  emits nothing and the other theme's colour leaks through) missed six:
  `text-orange-850`/`-855` in the herniation-syndromes table (now
  `text-orange-900`), `dark:text-rose-450` on the D5W caution and the
  ASTRAL glucose readout (now `dark:text-rose-300`, the file's standard dark
  rose), `dark:text-slate-450` on the same readout (now
  `dark:text-slate-400`), and `border-slate-150`/`-250` on six teaching-card
  frames (now `border-slate-200`). A repo-wide sweep confirms no class now
  references a step the ramps do not define.
- **"Click to Zoom" chips read over light artwork.** The four infographic
  zoom overlays sat white-on-`bg-black/60`; over a near-white figure that
  blends to ~4.0:1. Now `bg-black/70` (~5.5:1 worst-case).
- **Landing on a later research sub-tab shows its pill.** On phones the
  sub-tab strip scrolls horizontally; arriving at
  `#/research/education` by URL or palette left the active pill outside the
  scrollport — a teal sliver at the edge. The active pill is now nudged into
  view on mount and on tab change (`scrollIntoView` with `nearest`, so it is
  a no-op when already visible and never scrolls the page vertically).
- **Dev tooling.** `lint:touch-targets` and `crop-assets` accept the same
  `STROKE_CHROMIUM_PATH` override every other browser script already had, so
  the whole suite runs in sandboxes with a pre-provisioned Chromium. The
  touch-target linter now audits the research sub-tabs and `#/protocols`
  (its route list still named `#/management`, which no longer exists, so the
  clinical/scientific surfaces were never checked), and skips a `label[for]`
  whose bound control itself meets the 44px minimum — WCAG 2.5.8's
  equivalent-target exception; flagging those was pure noise, and real
  undersized controls still fail the lint. All fifteen route·viewport combos
  pass.
- Version bumped to 6.28.1 so the service-worker cache key and `?v=` asset
  queries roll for returning visitors.

## v6.28.0 — 2026-09-19 — reference and teaching surfaces: one visual system for clinical material

Presentation-only release across the surfaces that carry clinical and
scientific material: Reference Library, Guidelines, Educational Resources,
Trials and the Encounter anticoagulation panel. The Protocols tab is untouched
and its `#/protocols/*` snapshot lock passes unchanged. No clinical wording,
calculator logic, citation or data record changed. Verified against the
production build in headless Chromium in both themes at phone and desktop
widths: zero console errors.

- **Reference Library sections share one header.** The sixteen hand-written
  sections (Major Stroke Trials, Guideline Recommendations, the infographics,
  HINTS, CVT, prognosis, pearls, pitfalls, imaging follow-up, code stroke,
  mimics, spinal cord, CTP, chameleons, admission orders) each chose their own
  border and title hue — blue, cyan, rose, teal, orange, cobalt, crit, ok — and
  the registry-driven document folders below them used a different, larger
  header again. The whole list now uses one neutral card with the title in ink
  and a small tonal disc that carries the topic's semantic colour on the icon
  alone (crit for the emergency topics, warn for prognosis and mimics, info for
  imaging, ok for orders, cobalt for reference material, neutral for document
  folders), plus a chevron that turns when the row opens. Five sections that
  had no icon now have one. The raw Tailwind hues this removed included two
  `dark:hover:bg-slate-850` classes that referenced a step the token ramp does
  not define, so those rows had no dark hover state.
- **Document rows have one primary action.** View stays the accent button;
  Download and Email, which were solid slate and solid orange, are now quiet
  outlined secondaries, so an expanded folder no longer reads as a wall of
  three saturated buttons per row.
- **Disclosure indicators are drawn, not typed.** The landmark-trial and
  vascular-territory rows in the teaching cards, and the ICH reversal toggle in
  the Encounter anticoagulation panel, used the text characters ▶ and ▼. They
  now use a CSS chevron painted in the row's own colour that rotates on open,
  and needs no icon pass, so it renders in rows that mount after the lucide
  replacement has already run.
- **Research sub-tabs stay on one line on phones.** Guidelines / Reference
  Library / Calculators / Educational Resources wrapped onto a ragged second
  row on a 390px screen, with the orphaned tab stretched to the full width. The
  row now scrolls horizontally on phones, the same pattern the header resource
  chips use, and wraps as before from 640px up.
- **Educational Resources has a real header.** It was a card holding nothing
  but the title. It now carries the module count as an eyebrow and a one-line
  description of what the library holds, with the verify-locally caveat, in
  the same eyebrow / title / description pattern the Trials header uses.
- The claim-chain hint on the Guideline Recommendations header is set as a
  plain muted note rather than italic small print.
- **Icons render in content that mounts after first paint.** The icon pass
  re-ran only when a fixed list of state keys changed, and that list did not
  include the Guidelines & References sub-tab, so reaching the Reference
  Library by clicking its tab (rather than by URL) left every icon in it
  un-instantiated: 128 empty `<i>` elements, including the new section discs.
  A MutationObserver now schedules the (idempotent) icon pass whenever new
  nodes land in the document, coalesced to one frame.
- **"Click to Zoom" has its icon.** The four infographic zoom overlays asked
  for `zoom-in`, which the bundled lucide subset did not carry, so the label
  rendered without a glyph. The icon is now in the subset.
- **Teaching-card body text is legible in dark mode.** Eighteen passages in
  the EVD, ICP and related cards used `dark:text-slate-350`, a step the token
  ramp does not define and Tailwind therefore never emitted; in dark they kept
  the light theme's slate-600 (about 2.2:1 on the card). They now use the
  muted-ink token.
- The teaching-card action bars (Preview PDF / Download / Email on the EVD and
  ICP infographics and the shared PDF bar) take the same primary-plus-quiet-
  secondaries treatment as the Reference Library document rows.
- Version bumped to 6.28.0 so the service-worker cache key and `?v=` asset
  queries roll for returning visitors.

## v6.27.1 — 2026-09-13 — accessibility and cascade fixes for the v6.27.0 drawn controls

Follow-up to v6.27.0, from a multi-lens audit of that release (seven independent
reviewers over the diff, each finding put to adversarial verifiers that tried to
refute it). Presentation-only again: no clinical wording, calculator logic, or
data changed, and the `#/protocols/*` snapshot lock passes unchanged.

Two of these were accessibility regressions that v6.27.0 introduced by replacing
the native control, and they are the reason this ships as a patch rather than
waiting.

- **Checked state is visible again in Windows High Contrast.** Under
  `forced-colors: active` the UA forces every author background to Canvas, so
  the drawn fill, the check glyph and the checked border all collapsed to the
  same colour as the unchecked box: checked, indeterminate and unchecked
  rendered pixel-identically. The native control this replaced did not have that
  failure. The drawn parts now opt out with `forced-color-adjust` and paint in
  system colours (Highlight fill, HighlightText glyph, CanvasText edge), with a
  Highlight focus outline.
- **The unchecked control has a boundary that meets WCAG 1.4.11.** Its resting
  border used `--edge-strong`, a decorative hairline measuring 1.40:1 in light
  and 1.75:1 in dark against the card — and since the box fill matches the card,
  that border was the control's only boundary. A new `--control-edge` token
  (slate-500 in light, slate-400 in dark) measures 4.76:1 and 6.39:1, against a
  3:1 floor.
- **The brand fill actually applies now.** The default was set through a
  zero-specificity `:where()` rule, which loses to Tailwind preflight's
  `input{color:inherit}` (0,0,1) and to the legacy `html.dark input` rule
  (0,1,2). Every control without a `text-*` utility — most of them — therefore
  took the label's ink in light and near-white slate in dark instead of teal.
  The default is now `input:where([type="checkbox"], [type="radio"])`, which
  ties preflight and wins on source order while still losing to the `text-*`
  utilities, and the dark rule excludes these controls. Measured: teal in both
  themes.
- **The colour-coded contraindication checkboxes are colour-coded again.** The
  absolute / relative / cautionary tiers chose their colour with `accent-*`,
  which only paints a control rendered with `appearance: auto`; on the drawn
  control they fell back to inherited ink. They now use the `text-*` utilities
  the control reads. One checkbox in the neuro-exam tool had the same problem.
  Range sliders keep `accent-color`, which still works on them.
- **A checked box survives printing with background graphics off** (the Chrome
  and Edge default). Fill and glyph are both backgrounds, and the checked border
  was transparent, so nothing of the state reached paper. The pseudo-elements
  now set `print-color-adjust: exact` and the checked border is `currentColor`.
- **The sidebar rail resolves deliberately.** v6.27.0's full-height sheet packs
  its grid rows at the top, so the rail — a border on a grid item — stopped at
  the content bottom while the sheet continued to the fold. It is now drawn as a
  gradient that fades over its last 5rem, at any content height.
- **All three header-search dropdowns span the field.** The results list kept a
  24rem floor and the two sibling panels kept a 24rem fixed width after the
  wrapper was narrowed, so they overhung the input by up to 96px between 640 and
  1023px. All three now match the field exactly at every width, and the two
  panels gained the hairline and shadow the results list has.
- **The offline page's lists have bullets.** Linking `tailwind.css` for tokens
  and fonts also brought in its preflight `ul{list-style:none}`, so both lists
  rendered as bare indented lines and the accent `::marker` rule painted
  nothing.
- Corrected two comments that documented the code inaccurately: the checkbox
  footprint arithmetic (rows tighten 68px → 44px; the 44px floor previously won
  over the 20px size, which was the v6.27.0 bug) and the offline page's theme
  attribution (it mirrors `src/design/theme.js`, not `index.html`'s non-public
  branch).

## v6.27.0 — 2026-09-12 — visual polish: drawn checkboxes, full-height sheet, attached search hint, on-brand offline page

Presentation-only release. No clinical wording, calculator logic, or data
changed; the `#/protocols/*` snapshot lock is untouched. Verified against the
production build with headless Chromium: zero console errors, failed requests,
or horizontal overflow across the Encounter, Protocols, Trials, Guidelines,
Calculators, and Education routes in light and dark at phone, tablet, and
desktop widths.

- **Checkboxes and radios are drawn controls, not 44px browser-blue squares.**
  The 44px touch floor in `index.html` applied `min-width`/`min-height` to the
  native input itself, so the 20px size set for it never won and every
  checkbox in the app (the Calculators auto-sync toggle, NIHSS items, imaging
  flags, ...) painted as a 44px native control. The input keeps its 44px hit
  area; a 20px control is now drawn inside it with a brand-teal fill, a
  card-coloured check glyph (legible on the lighter fills used in dark), an
  indeterminate dash, hover, focus ring, and disabled states. Footprint is
  unchanged (20px + 12px margin before, 44px + 0 margin now), and the existing
  `text-*` utilities still choose the checked fill.
- **The app sheet always reaches the fold.** Short routes (Trials before a
  classification is picked) ended the sheet halfway down the viewport with the
  desk showing beneath it. `.app-shell` now has `min-height: 100dvh`, with the
  sidebar grid packing its rows at the top so the extra height lands below the
  content rather than between header and body.
- **Header search hint stays attached to the field at tablet widths.** The
  search wrapper was full-width while the input was `sm:w-72 md:w-96`, so the
  ⌘K badge floated at the far right of the header on 640-1023px screens. The
  wrapper now takes the input's width; the results list spans the field and
  carries a hairline and shadow.
- **The shortcut hint matches the key that works.** The handler accepts
  `metaKey || ctrlKey`; the badge now reads ⌘K on Apple platforms and Ctrl K
  elsewhere.
- **Encounter readiness chips wrap instead of clipping.** At desktop widths
  the last chip ("Disposition") was cut off behind a scroll edge; from `sm`
  up the row wraps so every tracked field is visible. Phones keep the compact
  horizontal scroller.
- **`offline.html` restyled to the v7 system.** It still used the pre-v7 blue
  (`#3B82F6` / `#2563eb`), Manrope/Newsreader, and a hard-coded dark palette.
  It now reads the same tokens and self-hosted fonts as the app (both are
  precached), honors the stored Dark / System preference the way `index.html`
  does, and its copy no longer lists a resource link the header no longer
  carries. The loading spinner likewise uses the accent token instead of a
  hard-coded hex.
- Version bumped to 6.27.0 so the service-worker cache key and `?v=` asset
  queries roll and returning visitors receive the new shell.

## v6.26.0 — 2026-09-06 — comprehensive source inventories and mobile Guidelines

Expanded Guidelines to 4,113 searchable entries across 109 documents, with 24 full source inventories; restored missing AHA/ESO recommendations and consensus/uncertainty statements, incorporated source corrections, and completed ESC antibiotic dosing. Renamed the section, improved mobile reading and source references, and retained offline access through lossless bundle packing. Source access and unresolved corrections remain explicit. Protocols are unchanged. See [the review](docs/reviews/2026-09-06-guidelines-completeness.md).

## v6.23.0 — 2026-08-22 — measured site review: search fix, DOM/precache reductions, byte budget

Follow-on from `docs/site-improvement-review-2026-08-22.md`. Everything below
was measured against the production assets before and after; no clinical
wording changed and the `#/protocols/*` snapshot lock is untouched.

- **Guideline Library search now actually filters.** `fuzzyScore` is a ranking
  function — it awards a point for each query character found in order
  anywhere in the target, so on ordinary prose it returns > 0 for almost any
  query. The filter used `score > 0` as its match predicate, so **every one of
  the 862 recommendations passed**: typing in the search box expanded all 397
  accordions and rendered the entire catalog, while the header kept reading
  "862 recommendations". Matching is now a separate predicate (`matchesTextQuery`
  — every whitespace-separated token must appear as a substring of the
  recommendation text, section, or guideline title); `rankText` still orders
  whatever matches. Measured: "tenecteplase" 862 → 4 results, "blood pressure"
  862 → 31, a nonsense query → 0 with the empty-state message. The result
  count in the header is correct as a consequence.
- **Guideline Library accordions mount their bodies on first open** (new
  `LazyDetails`, `src/app.jsx`). A closed `<details>` still builds and retains
  all its children, so the route constructed 862 recommendations to show ~89
  collapsed headers. Measured on `#/research`: **24,961 → 1,611 DOM nodes
  (−94%)**, 397 → 89 `<details>`, and **~27% faster** to a settled route at 1×,
  4×, and 6× CPU throttle. Search auto-expansion and manual expansion both
  still mount correctly. The remaining time is bundle parse/execute, which
  needs route-level code splitting (deferred — review item 04).
- **First-time visitors are no longer told the app has an update.** The
  service-worker `activate` handler broadcast `sw-update-ready` on first
  install as well as on upgrade, so a brand-new visitor saw "A new version of
  Stroke is ready" on the page they had just opened. It now broadcasts only
  when an earlier `stroke-cache-v*` existed. Verified in a real browser on a
  clean profile (silent) and against a planted older cache (still announces).
- **"System" is reachable again on the public deployment.** `setThemePref('auto')`
  deleted the preference key, but on `*.github.io` an unset key resolves to
  `light` — so choosing System snapped straight back to Light and the OS
  dark-mode preference was never honored on the live site. `'auto'` is now
  persisted explicitly. The unset-public default stays light.
- **Install precache trimmed 9.26 MB → 4.68 MB (−49%).** Dropped the 31
  `data/*.json` agent-API entries (nothing under `src/` fetches them — the app
  compiles its guideline JSON into the bundle, so first-time visitors were
  downloading a second copy of data they already had) and the 8 large
  infographic PNGs (~3.6 MB, lazy-loaded and opened by a minority of
  visitors). Both are still cached on first request by the existing cache-first
  same-origin fetch path, so offline availability after a visit is unchanged.
- **Asset budget gate added to CI** (`npm run check:asset-budget`,
  `scripts/check-asset-budget.mjs`). The Lighthouse workflow gates
  Accessibility and Best Practices at 90 but writes Performance as advisory,
  which let the bundle grow from 2.5 MB / 691 KB gzip (2026-05-29) to
  3.79 MB / 888 KB by v6.22.0 — 52% in three months — unnoticed. Bytes are
  deterministic where a hosted Lighthouse score is not. Budgets are set just
  above today's numbers to stop drift, not to demand an improvement.
- **Repository: 232 MB → 88.7 MB tracked (−62%).** Removed
  `docs/perfection/screenshots/` — 120 PNGs, 143.7 MB, a point-in-time record
  of the 2026-05-30 audit that GitHub Pages published verbatim and no user
  would ever open. The audit's findings remain in `final-report-2026-05-30.md`
  and `audit-matrix-2026-05-30.md`, and `npm run test:protocol-snapshot`
  remains the mechanism that locks rendered output against drift.

## v6.22.0 — 2026-08-22 — remove the What's New feed

- **Removed the What's New section entirely** (panel, Research subtab, routes,
  `whats-new.json`, the generator/validator scripts, the
  `data/clinical-intelligence/` briefing inputs, the service-worker precache
  entry, the `whats_new` MCP tool, and the CI hooks). An audit of the feed
  found 35 of 50 items linked only to a journal homepage rather than an
  article, 23 of those had no PMID or DOI at all, two entries were not stroke
  content, and the whole feed was 2-3 months stale with nothing in the
  validation suite able to detect staleness. The Evidence Atlas and the
  landmark-trials library cover the same need with verified citations, so the
  feed was a second, weaker channel that required manual upkeep to stay
  honest. The old `#/research/whats-new` routes now fall back to the
  Guidelines tab instead of an empty panel.
- **ORIENTAL-MeVO preserved before deletion, and the MeVO rule corrected.**
  The feed's one item with no coverage elsewhere was ORIENTAL-MeVO (N Engl J
  Med 2026;394:1894-1904, PMID 42127389): 563 patients with medium-vessel
  occlusion and NIHSS >=6, 90-day functional independence 58.6% vs 46.6%
  (adjusted rate ratio 1.24, 95% CI 1.07-1.44, P=0.004), sICH 4.7% vs 2.2%,
  mortality 11.1% vs 10.2%. It is now an Evidence Atlas record. The
  `mevo_evt_not_recommended` guideline card previously read as a blanket
  Class III (No Benefit, LOE A); it now states that the 2026 guideline
  grading predates this positive trial and must not be applied mechanically
  to moderate-to-severe deficits. **Flagged for physician review.**

## v6.21.0 — 2026-08-22 — full-surface evidence audit (P0 safety → P5 content)

- **P0 patient-safety:** EVT auto-recommendation engine rewritten (documented
  LVO required, numeric ASPECTS gate, EXTEND-perfusion-gated 4.5–9 h IVT,
  TEMPO-2 minor-nondisabling caution); single CrCl-adjusted DOAC-recency model
  feeds both the TNK auto-block and the checklist; carotid symptomatic vs
  asymptomatic pathways separated; Hemphill ICH mortality table and ABCD²
  scoring corrected to published values; FASTEST negative result stated;
  RHAPSODY registry record fixed (wrong NCT → RHAPSODY-2, withdrawn); screener
  output relabeled "TRIAL SCREEN (first-pass, unverified)".
- **P1 evidence currency:** ~30 guideline rules rewritten/added (ATLAS
  large-core IPD meta, OCEANIC-STROKE, CREST-2, PRESTIGE-AF both directions,
  CHOICE-2 with its mortality signal, MeVO EVT Class III, CAPTIVA
  rivaroxaban-arm termination); 15 landmark-trial records and 17 Evidence
  Atlas records added (completed trials 113 → 130); guideline library grew to
  89 datasets / 862 recommendations with correctedBy metadata on four
  datasets carrying published corrections; 8 DOI fixes.
- **P2 consistency:** duplicate/contradictory rule pairs merged; BP-management
  rules reconciled and post-EVT targets gated on actual reperfusion; HINTS
  framing unified; teaching surfaces aligned to the 2026 AIS guideline;
  EVD/ICP simulator drip-interval sign fixed.
- **P3 engine:** matcher status gate, null domain-match on missing data,
  negation-aware text operator, MRI-ASPECTS resolver; six rendered-but-unwired
  calculator cards (HAS-BLED, RoPE/PASCAL, RCVS², PHASES, CrCl, enoxaparin)
  now compute, with 17 citations added; cross-registry reconciliation test.
- **P4 structural:** What's New feed finally renders (Research sub-tab);
  Guideline Library moved into the Guidelines sub-tab with short COR badges,
  per-recommendation anchors, PubMed fallbacks, and "summary only" stub chips;
  References tab refactored to a registry with year/supersededBy support and
  9 quick-reference PDFs registered; education dead-link PDFs and dead chips
  removed, deep-link fallback added; settings cleanup (draft-discarding
  Cancel, dead code removal, strokeP0.version wired to APP_VERSION — now the
  sixth lockstep version location); orphan-citation and guideline-currency
  reports added to validators; content checks wired into CI; docs counts
  corrected and CHANGELOG backfilled (v6.11.9–v6.20.0).
- **P5 content:** new PFO/PFO-closure education module (CLOSE, RESPECT,
  REDUCE, DEFENSE-PFO, RoPE/PASCAL); thrombolysis-associated sICH reversal
  subsection and verified andexanet dosing tiers; INTERACT4, SATURN, and
  factor-XI class primer additions; PICASSO and CAPTIVA eligibility-table rows.
- Every clinical number verified against primary sources retrieved
  2026-08-22; Example Protocols content untouched (snapshots byte-identical).

## v6.20.0 — 2026-08-22 — mobile-first Trials tab

- **Trials tab rebuilt as a mobile-first, installable bedside app:** the two
  `<iframe>` embeds of standalone GitHub Pages apps are replaced by the native
  `TrialScreener` / `EligibilityTables` components (which existed but were never
  mounted), plus the third sub-view the iframe used to hide. Screener flow is
  two taps (classification, then time since last known well) with no other data
  entry. Follow-up commit fixed three defects found in self-review.
- New `InstallAppButton` — a single Install App control in the Trials header
  (fires the browser install prompt on Chrome/Edge/Android; opens an
  Add-to-Home-Screen sheet on iOS Safari). Manifest shortcuts updated; a bare
  `#/trials` always means the screener.
- Visual design refinement pass (v7.2, CSS-only) with follow-up fixes for eight
  regressions, two dark-mode holdovers, and decorative shadows on focused
  controls (PR #139).
- Removed the SISTER trial from the Trials tab, screener, and eligibility
  tables (PR #138).

## v6.19.4 — 2026-08-17 — close the 25 confirmed findings left undone in v6.19.3

- v6.19.3 implemented 21 of 72 adversarially-confirmed findings and reported
  the rest as "refuted/no-change", conflating genuine refutations with
  confirmed findings left undone. This release closes them: 19 further changes
  implemented, 6 held with a stated reason.
- Fail-closed fixes: the IVT Eligibility card and anterior-LVO EVT branch
  rendered nothing for fail-closed holds and explicit negatives — both now
  render every state; a future-dated last-known-well no longer resolves into
  the 0–6h band with an affirmative COR I/LOE A (`resolveWindow` fails closed);
  the 185/110 contraindication comparisons corrected to strictly-below.

## v6.19.3 — 2026-08-17 — reconcile current Stroke Center sources

- Re-audited every reachable assertion in Protocols → ICH and Ischemic/TIA
  against a fresh 385-file inventory of the Stroke Center folder (37 selected
  sources, hash-verified unchanged): 737 assertions checked, 661 already
  source-correct; 21 source-backed changes shipped (tightening, wording,
  removals of unsourced content, source-listed additions — no loosening).
- Safety-relevant: amyloid immunotherapy / ARIA moved from the relative to the
  absolute IVT contraindication tier; the IVT absolute exclusion now carries
  the full combined source bullet (history of GI malignancy, or GI/GU
  haemorrhage within 21 days).

## v6.19.2 — 2026-08-17 — simplify Protocols navigation; move calculators to Research

- Calculators panel relocated from Protocols to Guidelines & References
  (`#/research/calculators`); the snapshot harness now captures it there.
- Removed the per-card source-status notice boxes and simplified Protocols
  navigation (PR #134).

## v6.19.1 — 2026-08-17 — remove Order Bundles quick copy

- Removed the shared "Order Bundles — Quick Copy" box from the ICH,
  Ischemic/TIA, and Calculators surfaces (PR #133).

## v6.19.0 — 2026-08-17 — complete the Protocols source reconciliation

- Source-grounded Protocols release with the approved ICH, Ischemic/TIA, and
  Calculators surfaces (PR #132). The standalone SAH, TIA, and CVT subtabs are
  retired; their snapshot baselines are removed and the snapshot lock now
  covers `ich`, `ischemic`, and `calculators`.

## v6.18.3 — 2026-08-16 — finish the residue removal

- v6.18.2 cleaned `src/institutional-protocols.js` and verified the source file
  was clean — but the same assertions also lived in files not checked and were
  still rendering: three further pupillometry clauses in `src/app.jsx`
  consult-trigger lists (two rendered in the ICH subtab) and the glucose-target
  line in `src/management-guidance.js`. Removed there too.

## v6.18.2 — 2026-08-16 — clear the last four unsourced assertions from Protocols

- A residue check against the 112 no-folder-source assertions found four had
  survived the v6.18.0 removal pass. Each was re-checked against the folder
  individually: two turned out to be folder-backed after all and stayed;
  pupillometry (neurosurgery consult-trigger list and the monitoring-adjuncts
  node of `ICH_INITIAL_EVALUATION_ALGORITHM`) and the glucose entries were
  removed — no folder document mentions them.

## v6.18.1 — 2026-08-16 — drop remaining frame chrome from the Eligibility Tables embed

- Removed the breadcrumb and "Powered by" footer from the Eligibility Tables
  DeviceFrame, matching what v6.11.11 did for the Bedside Screener frame; both
  Trials embeds are now chrome-free. Companion disclaimer removals pushed to
  the two embedded repos.

## v6.18.0 — 2026-08-16 — Protocols becomes institutional-only

- 104 removals across the six Protocols subtabs: content the Stroke Center
  folder does not support is removed (snapshot line counts: ich 620→550,
  ischemic 1470→1103, sah 239→30, tia 202→72, cvt 120→14, calculators
  793→651). Guideline/literature material is not deleted from the app — it
  remains in Guidelines & References, which follow the literature.
- Cards that lost all clinical content carry a folder-neutral notice ("No
  institutional protocol document is on file for this topic…") rather than a
  blank panel — 20 such notices.

## v6.17.0 — 2026-08-16 — the folder is the sole authority for Protocols; correct PCC dosing

- Applies the two-authority governance rule stated by the clinician owner:
  Protocols follows the Stroke Center folder; Guidelines/References follow the
  medical literature; discrepancies between them are expected and acceptable.
- Audit of all six Protocols subtabs against the folder: 224 assertions
  folder-backed, 22 conflicts (all fixed), 112 with no folder source (reported
  only — absence of a folder document is not a defect under this rule).
- Highest-impact correction: 4F-PCC dosing brought into line with the folder
  source (previously weight- and INR-based 25–50 IU/kg with a nomogram).

## v6.16.0 — 2026-08-16 — complete the crosswalk; revert unsafe pediatric edits

- 58 further verified edits finish reconciling Protocols against the current
  Stroke Center materials; three source conflicts resolved explicitly rather
  than silently.
- 20 pediatric reperfusion edits REVERTED: they broke 13 dedicated tests,
  including adding TNK 0.25 mg/kg as a pediatric thrombolysis option against
  the app's hardened position that tenecteplase is not endorsed for children,
  and moving the age floor from 28d–18y to ≥2y.

## v6.15.0 — 2026-08-16 — apply 58 verified crosswalk edits

- Per-topic adversarial verification of all 183 crosswalk findings against both
  the extracted source documents and the live code: 123 confirmed, 71 rejected
  (37% did not survive verification). 58 applied here — 18 corrects-value, 16
  adds-content, 12 tightens-criterion, 7 loosens-criterion, 4 removes-content,
  1 wording-only. All matched their targets exactly; leak guard clean.

## v6.14.0 — 2026-08-16 — IVT eligibility reconciliation + source-register correction

- Corrected the source register: two current documents (Clinical Telestroke
  Workflow rev 6/30/2026 and the Partners IVT Eligibility Decision Algorithm
  6/2026) existed only under a folder treated as a publishing mirror and had
  been missed. Both are now extracted and recorded; the telestroke workflow
  carries the institution's IVT inclusion/exclusion criteria in explicit list
  form. Second crosswalk batch reconciled against them.

## v6.13.0 — 2026-08-16 — expand guideline library to 88 datasets

- Library 29 → 88 datasets (802 → 861 recommendations); society coverage 49
  AHA/ASA + 28 ESO + 7 AAN + 4 SVIN. 59 verified additions sourced by a
  four-slice PubMed sweep (134 queries), filtered to non-superseded 2021–2026
  publications; every title/DOI/PMID copied verbatim from tool output and all
  59 DOIs independently confirmed against the Crossref API.

## v6.12.0 — 2026-08-16 — add 12 verified ESO and AAN guidelines

- Library 17 → 29 datasets (771 → 802 recommendations); first ESO and AAN
  coverage (16 AHA/ASA, 11 ESO, 1 AAN, 1 SVIN). All published 2022–2026,
  PubMed-verified, each DOI confirmed to resolve via the Crossref API.
- Removed the Guidelines section header blurb.

## v6.11.11 — 2026-08-16 — remove four chrome strings from the Trials screener view

- Requested removals in the Bedside Screener sub-view: header subtitle,
  caption, frame breadcrumb, and "Powered by stroke-trials-screener" footer.

## v6.11.10 — 2026-08-16 — trim three Protocols card labels

- Label-only, requested directly: "Post-EVT BP guardrail" → "Post-EVT BP";
  "DOAC-Exposed AIS Patient — IVT Pathway" → "…— IVT"; "EVT Eligibility
  Matrix" → "EVT Eligibility". Snapshot baselines re-cut; the diff shows
  exactly these three lines. No clinical values, thresholds, algorithms, or
  COR/LOE assignments touched.

## v6.11.9 — 2026-08-16 — protocols reconciliation; leak-guard test fix

- Protocols reconciliation (EVT eligibility, angioedema) per PR #119.
- Fixed two tests that operated on a real developer file (leak-guard test fix);
  service-worker cache window slides so v6-11-7/8 caches are deleted.

## v6.11.5 — 2026-07-13 — 2026 guideline refresh for education cards

Updated the clinical education cards in `src/education.jsx` to current (through
2026) standards, with every trial result and guideline verified against primary
PubMed sources before it was written. No changes to the institutional
`PLACEHOLDERS`/protocol zone (leak-guard green).

- **New card — "IV Thrombolysis: TNK & Time Windows":** tenecteplase 0.25 mg/kg
  single bolus as the preferred agent, the standard 4.5 h window, and extended
  4.5–24 h perfusion-based windows. Integrates ATTEST-2 (TNK non-inferior to
  alteplase → preferred; PMID 39424558), TRACE-III (positive 4.5–24 h when EVT
  unavailable; 38884324), TIMELESS (neutral when EVT available; 38329148), and
  TEMPO-2 (futile in minor stroke with occlusion; 38768626).
- **STK-4 core measure** made thrombolytic-agnostic (tenecteplase or alteplase;
  TNK preferred per the 2026 AHA/ASA AIS guideline, PMID 41582814 — verified real).
- **Secondary prevention:** added Factor XIa inhibition (asundexian, OCEANIC-STROKE
  — ischemic stroke HR 0.74, bleeding not increased; PMID 41985132) to the Aspirin
  Failure card and a 2026 prevention note to TOAST. OCEANIC-STROKE is a *completed,
  positive* trial — the "early termination" belongs to OCEANIC-AF (asundexian
  inferior to apixaban in AF); the card states this distinction and that asundexian
  is an add-on, not a replacement for antiplatelets/anticoagulation, and unapproved.
- **ICH:** added a FASTEST note (rFVIIa within 2 h *stopped for futility* — slowed
  hematoma growth but no functional benefit and more thromboembolism; PMID 41653933;
  not recommended). Fixed a wrong ICH-guideline citation (PMID 35579047, a dental-
  education paper → correct Greenberg 2022, 35579034). ICH Score math unchanged.
- **DAPT:** made the 21-day (minor stroke/high-risk TIA) vs 90-day (SAMMPRIS
  intracranial stenosis) vs 30-day (THALES) durations explicit.
- **ASMs:** added an early-seizure / cortical-ICH nuance; fixed the same ICH PMID.
- Regenerated the `/content` data layer (education 16 → 17) and rebuilt `app.js`.
  Version bumped 6.11.4 → 6.11.5 to bust HTTP/SW caches. Gates: leak-guard 0 ·
  850 unit tests · content + citation validators · protocol snapshot lock · build.

## v6.11.4 — 2026-07-12 — rename "Example Protocols" tab to "Protocols"

Renamed the top-level **"Example Protocols"** tab (and its command-palette
"Go to" entry) to **"Protocols"** at owner request. The "example / not local
policy" framing is preserved elsewhere — the palette keywords (`example`,
`not local policy`), the in-panel disclaimer ("Educational examples only — not
local policy…"), and the machine-readable data-route descriptor
(`Example protocols (not local policy)`) are unchanged, so the tab is not
reframed as vetted institutional policy. Label-only change: the frozen
protocols content is untouched, so the Example Protocols snapshot lock stays
green (the tab label lives in the tablist, outside `#tabpanel-protocols`).
Rebuilt `app.js`; updated the public-demo label guard test. Version bumped
6.11.3 → 6.11.4 to bust HTTP/SW caches so the relabel reaches returning
clients. Gates: leak-guard 0 · unit tests · protocol snapshot lock · build.

## v6.11.3 — 2026-07-11 — clinical corrections + context switch + unified search

Completes the refactor: applies the audit-flagged clinical corrections, ships
the Telestroke/Inpatient/Clinic context switch, and expands the calculator
registry. Version bumped 6.11.2 → 6.11.3 for cache-bust. Example Protocols
wording unchanged (snapshot lock green).

- **Clinical corrections** (6 factual errors, each verified against the
  authoritative source already in the repo; none in the frozen protocols zone;
  locked by `tests/clinical-corrections.test.js`):
  - THALES DAPT duration no longer mislabelled as 90 days (it is 30).
  - ICH Score 4 mortality 94% → 97% (Hemphill) in the education card.
  - HINTS peripheral/central pattern corrected in the cranial-nerve card.
  - TREAT-CAD: removed the overstated "aspirin non-inferior" claim (it was not).
  - Mannitol osmolar-gap hold threshold 55 → 20.
  - AF-timing pearl aligned to the canonical ELAN/OPTIMAS/CATALYST model.
  - (CVT seizure prophylaxis reviewed — guideline-consistent, no change.)
- **Context switch:** header control (All / Telestroke / Inpatient / Clinic)
  that filters/reorders content surfaces; the education gallery filters by
  context (hides nothing by default). Never scopes global search.
- **Unified search:** the command palette now indexes all five `/content` data
  sources (guidelines, trials, education, calculators, references).
- **Calculator registry** expanded to 34 catalogued calculators (each with a
  verified compute export); palette + agent index derive from it.
- **Bugfix:** repaired a latent ReferenceError (undefined `saveToStorage`) that
  blocked the AI-provider settings save.
- Gates: leak-guard 0 · 849 unit tests · protocol snapshot lock · content
  schema/link/currency validators · browser-verified (context switch + search).

## v6.11.2 — 2026-07-11 — content data layer + Example Protocols content lock

Maintainability refactor. **No user-facing behavior change** — the rendered app
is identical (Example Protocols wording is byte-locked; all tabs verified
rendering with zero console errors). Version bumped 6.11.1 → 6.11.2 for
cache-bust of the rebuilt bundle.

- **Example Protocols content lock:** `scripts/snapshot-example-protocols.mjs`
  renders the built app and diffs every `#/protocols/*` subtab's visible text +
  drug-modal content against committed baselines. Wired into CI + `npm test`;
  frozen clinical wording can no longer drift silently.
- **`/content` data layer:** typed, schema-validated clinical data
  (guidelines, trials, education, calculators, references) with build-time
  validation that fails on malformed entries, unresolved citations, or stale
  review dates. Single calculator registry (the agent-asset generator now
  derives from it — `data/calculators-index.json` byte-identical). Single
  citations module enforced. Excluded from the Pages serve (`_config.yml`).
- **Update pipeline:** `check-currency.mjs`, PDF/PMID `scaffold-content.mjs`
  (drafts only, never auto-publishes), `CONTRIBUTING-content.md`, per-entry
  provenance + content CHANGELOG.
- **De-dup:** removed dead inline `calculate4FPCC` (duplicated
  `calculators.js` `calculatePCCDose`, zero call sites) — the only `app.js`
  change, hence the cache-bust.
- **Docs:** `REFACTOR_MAP.md` (full audit), `REMAINING-WORK.md` (sequenced,
  snapshot-gated plan for the remaining render integration + a clinical-review
  queue held for clinician sign-off).
- Gates: leak-guard 0 · 828 unit tests · protocol snapshot lock · content
  schema/link/currency validators · browser-verified render.

## v6.11.1 — 2026-07-06 — restore encounter documentation templates

Restored the risk-benefit discussion and post-reperfusion management note
templates to the encounter tab as an always-visible, copy-pasteable
"Documentation templates" section (they had become reachable only deep in the
gated telestroke flow). Four copy-into-EMR templates, each with a Copy button:
- Thrombolysis (IV TNK/tPA) risk-benefit discussion documentation
- Endovascular therapy (mechanical thrombectomy) risk-benefit discussion documentation
- Post-TNK/tPA management note (ICU, neuro-check cadence, BP <180/105 ×24h, imaging, workup)
- Post-EVT (thrombectomy) management note — restored counterpart (Neuro ICU, post-EVT
  BP 140-180 ×72h with avoid-SBP<140 harm caveat, access-site monitoring, 24h CT/DECT)

All templates are institution-neutral, public-safe educational examples labeled
"not local policy — verify against approved local protocol." No institutional
identifiers, contacts, or PHI. Version bumped 6.11.0 → 6.11.1 for cache-bust.
Gates: leak-guard 0 · protocol + unit tests pass · build · browser-verified render
+ working Copy buttons.

## v6.11.0 — 2026-07-06 — evidence refresh (2026-07-06)

Evidence Atlas / Guidelines refresh, every claim verified live against PubMed
on 2026-07-06 (access date recorded per record):
- Added 6 PubMed-verified completed trials (`src/evidence/completedTrials.js`
  + `citations.js`, all `verified-pubmed`): BRIDGE-TNK (NEJM 2025, PMID
  40396577), HOPE (JAMA 2025, PMID 40773205), EXPECTS (NEJM 2025, PMID
  40174223), MIND (JAMA Neurol 2025, PMID 40892424 — a NEGATIVE trial),
  CHABLIS-T II (Stroke 2025, PMID 39744861), TEMPO-2 (Lancet 2024, PMID
  38768626). Two source-doc DOI errors corrected against PubMed (TEMPO-2,
  ROSE-TNK). Atlas: 58→64 completed, 70→76 citations.
- Extended-window alteplase framed as emerging (not routine to 24h); MIND kept
  as a negative trial (no MIS superiority).
- Thrombolysis-angioedema H2 note made formulary-neutral (removed ranitidine
  token; famotidine retained).
- `src/institutional-protocols.js` audit header refreshed to 2026-07-06
  (re-verified vs June-2026 sources + AHA/ASA 2026 AIS guideline PMID 41582814;
  no clinical change).
- +3 protocol-currency regression guards (evidence-refresh presence + PMIDs/
  DOIs, corrected TEMPO-2 DOI, TNK 0.25 mg/kg max 25 with 0.4 mg/kg prohibition).

Version bumped 6.10.1 → 6.11.0 to bust HTTP/SW caches so the new bundle
propagates immediately. Public-safe: no institutional identifiers added;
leak-guard 0. Gates: all evidence/citation validators + unit/protocol tests +
build pass; browser QA (desktop + mobile) clean.

## v6.10.1 — 2026-07-04 — UI declutter

Owner-directed removal of low-value surfaces (no clinical-content changes):
- Public-demo consent modal + standing PHI banner (no-PHI posture kept in
  metadata/policy: index.html meta, `data/*.json`, COMPLIANCE.md).
- Encounter-summary "Readiness" rail block and its inline Missing-Fields twin
  (Incomplete / Safety-critical chips).
- "not saved yet" auto-save subtitle by the logo.
- Redundant header "Search" button (search bar retained; ⌘K / "/" still open
  the command palette).
- Shortened the Protocols tab label to "Example Protocols" (dropped the
  "(Not Local Policy)" parenthetical; retained as a palette keyword and in the
  machine-readable data route).

Version bumped 6.10.0 → 6.10.1 to bust HTTP/SW caches so the change propagates
immediately. Gates: leak-guard 0 · 683 unit tests · qa-smoke 4/0 · browser QA.

## v6.10.0 — 2026-07-03 — privacy/identity hardening + polish

### Privacy & identity
- All public safety copy is now **institution-neutral**: "not an approved
  clinical tool" replaces every named-institution approval disclaimer across
  the app banner/modal, `index.html` metadata + JSON-LD, `manifest.json`,
  the `data/*.json` `_meta.disclaimer`, `llms.txt` / `llms-full.txt`, the MCP
  server, and `COMPLIANCE.md` (clinical-use gate genericized).
- Leak guard gained a third tier — `identityTokens` (maintainer name,
  personal email, institutional domains) scanned in **every** tracked file
  with no exemptions; the docs/ exemption for institution names was removed
  (Pages serves the repo root, so docs/ is public surface); the negative
  institutional-disclaimer allowance was deleted so named-institution copy
  cannot return. Bundle guard tests hardened to match.
- Author metadata stripped from four served reference PDFs.
- Dev debris removed from the public surface: `scratch/`, `docs/superpowers/`,
  sprint/status/resume notes, debug HTML, one-off scripts, orphaned images,
  and an internal consolidation inventory.

### UX / accessibility
- Unknown deep links now show a "Link not recognized" notice instead of
  silently landing on Encounter.
- Guideline Library empty state gained a "Clear filters" action (matches the
  Evidence Atlas pattern).
- ASTRAL/PLAN sliders have accessible labels; error diagnostics now report
  storage availability; ward-census demo copy clarified; bottom nav respects
  side safe-area insets on notched phones.

### Performance
- All 15 fonts converted TTF → WOFF2 (1,175 KB → 441 KB, −62%); font
  preloads added for the two above-the-fold faces; service-worker precache
  updated.
- Broken antiseizure-pathway image reference removed (production 404);
  education figures now lazy-load.

## v6.0.0 — 2026-05-23 — v7 visual overhaul

**Major bump.** The visual surface is breaking even though APIs are not. The
product is more legible, faster to act in, and finally seamless across the
iframe boundary that has read as a defect since v5.

### Visual overhaul

- **Single accent (cobalt) + four locked semantic ramps** (crit / warn / ok / info).
  Section headers no longer carry their own colors.
- **New type ramp** — Manrope / Newsreader / JetBrains Mono trio preserved,
  but `text-2xs / xs / sm / base / md / lg / xl / 2xl / 3xl / display` replace
  the v5 ad-hoc sizes. Tabular-nums + slashed-zero on every clinical numeric.
- **DeviceFrame** around both Trials iframes — light shows the seam
  deliberately (2px slate-200 border); dark removes the seam entirely
  (1px slate-800 hairline, parent canvas matches child).
- **HeroReadout** — LKW elapsed timer + IV TNK + EVT windows in mono-tabular
  text-3xl on mobile. Three urgency states drive the supporting line only;
  the digits stay slate-900 so read-aloud contrast never degrades.
- **PatientStripMobile** — Age / Sex / LKW / Elapsed / NIHSS / ASPECTS /
  Anticoag. Sticky at top, scrolls under chrome on mobile. PatientStripRail
  (320px right rail at lg+) primitive available; layout wiring follow-on.
- **DrugChip** — primitive available; Management wiring is a follow-on PR.
- **Cards** — no resting shadow, 1px slate-200 borders, 12px radius. Critical
  cards get a 3px left rule + crit-50 fill (never just fill).
- **Buttons** — 5 variants × 3 sizes (sm/md/lg = 32/40/48), 8px radius,
  `:active scale(0.97)` 120ms tap feedback gated by reduced-motion.

### IA changes (shipped this PR)

- "Wake-up Stroke / Unknown LKW" is now a `<SegmentedControl>`, not a checkbox
  (both Phone Consult and Video Telestroke instances).
- "Copy handoff" is now the v7 cobalt primary button (single-accent rule).
- New v7 mobile floating action bar at the bottom of the Encounter view —
  thumb-zone duplicates of Copy Note + Copy Handoff so the clinician never
  has to reach the top-right one-handed.
- Trials sub-tabs (Bedside Screener / Eligibility Tables) restyled with v7
  SubTabs (single-accent cobalt) — no more emerald/amber pill colors.
- Management sub-tabs (ICH / Ischemic / SAH / TIA / CVT / Calculators /
  References) restyled with v7 SubTabs cobalt-active.

### IA changes (deferred to follow-on PR — flagged in risk register)

- Encounter section reorder to canonical 11-step order.
- Completion (Incomplete + Safety-critical) chip-link promotion into
  PatientStrip.
- Dark Handoff Summary card → Card variant=default (current state is
  already bg-white; only the now-replaced copy button was dark).
- ICH protocol prose → numbered-step glance cards.
- Drug name → DrugChip wrapping in Management.

### Accessibility

- WCAG 2.2 AA across the board; AAA for body text on default surfaces (≥7:1).
- `lint:contrast` script validates 21 text/bg pairs in both themes — all
  pass at body ≥7.0, head ≥4.5, ring ≥3.0.
- `lint:touch-targets` infrastructure ready (needs running dev server);
  defensive CSS rule enforces min-height:44px on all interactive elements
  at <md (WCAG 2.5.5).
- Skip-link jumps to `<main id="main">`, not a `<div>`.
- HeroReadout uses `aria-live="polite"` and announces threshold crossings
  only (4.5h / 6h / 24h), never per-tick.
- `prefers-reduced-motion: reduce` zeroes all motion via `--motion-scale`.
- Every icon-only Button has `aria-label` (`lint:tokens` AST check).
- Color is never the only signal — every status uses color + icon/text.

### Performance

- Existing font-display: swap + non-blocking Google-Fonts CSS preload retained.
- `loading="lazy"` on Trials iframes (DeviceFrame).
- Theme controller dynamic-imported so cold-load critical path isn't blocked.
- SW controller dynamic-imported via useEffect.

### Dark mode

- `data-theme="dark"` on `<html>` from `src/design/theme.js`. Detects
  `prefers-color-scheme: dark` for 'auto'. Persists override in
  `localStorage['stroke.v7.theme']`.
- One-shot migration carries forward the v5 `darkMode` boolean.
- Theme toggle UI in ⋯ menu and ⌘K palette: deferred to follow-on PR.

### Service worker (opt-in, mid-consult-safe)

- Cache name bumped to `stroke-cache-v6-0-0`.
- On install: `self.skipWaiting()` so the new SW reaches 'waiting' immediately.
- On activate: SW broadcasts `{type:'sw-update-ready', version:'6.0.0'}` to
  controlled clients — does **not** call `clients.claim()` immediately.
- The app shows a non-blocking sticky toast: "New version 6.0.0 ready —
  tap when you're between consults."
- Mid-consult clinicians are never auto-interrupted.

### Breaking changes (internal — downstream forks beware)

- `theme.extend.colors` now reads from CSS variables in `src/design/tokens.css`.
  Forks that override `theme.extend.colors` need to either use the new tokens
  or restore their fork-specific values inside the extend block.
- The v6 alias names (`ink`, `ink-2`, `mute`, `line`, `paper`, `paper-2`,
  `card`, `critical`, `confirm`, `caution`, `reference`, `accent`, etc.)
  continue to resolve, now pointed at the v7 token values. No source rename.
- v7 codemod (`scripts/codemod-v7.mjs`) is the canonical one-shot migration
  for `src/app.jsx`. Re-running is idempotent.

### Lints introduced

- `npm run lint:tokens` — rejects forbidden accent classes, raw semantic
  hues, placeholder slate-400, font-serif on non-h1/h2/h3, and icon-only
  Buttons without aria-label.
- `node scripts/lint-touch-targets.mjs` — Playwright tap-target lint.
- `node scripts/lint-contrast.mjs` — locked text/bg contrast-pair lint;
  21 pairs verified in light + dark.

---

## v5.37.0 — 2026-05-23 — Retire native Active Trials sub-view; Screener becomes canonical

Trial database consolidation. The native Active Trials sub-view in the Trials
tab is removed in favor of the iframed Bedside Screener (which has its own
internal trial database + live eligibility) as the single source of truth for
recruiting trials. Eliminates the maintenance burden and clinical-safety drift
risk of keeping two parallel trial datasets in sync.

### Trials tab sub-views (was 3, now 2)
- **Bedside Screener** (default) — iframes the live screener with patient
  context. Now the only patient-matching surface and the only trial-database
  browser in this app.
- **Eligibility Tables** — unchanged; still the printable/copy-paste reference.

### Removed
- Active Trials sub-view button and its content block (diagnosis banner,
  category filter pills, trial cards, recruiting-only toggle). ~225 lines.
- The `trialsView === 'active'` storage value is migrated to 'screener'
  automatically on load.

### Behavior changes
- `navigateToTrial()` and `navigateToTrialCard()` (called from the encounter
  view's evidence-atlas trial-match panel) now redirect to Trials → Screener
  with encounter context flowing in via URL hash, instead of scrolling to a
  trial card that no longer exists.
- Default landing sub-view changed from Active Trials to Bedside Screener.

### Why
The Screener already has a built-in "Database" tab that browses every active
trial — same dataset it uses for eligibility evaluation. Keeping a parallel
200+-trial database in the parent app meant two sources of truth that could
drift, with the risk that a user would see different eligibility verdicts
depending on which Trials tab sub-view they happened to be on. Single source
of truth eliminates that class of bug entirely.

## v5.36.0 — 2026-05-23 — Integrate Bedside Trial Screener + Eligibility Tables

Surfaces two existing reference apps as first-class sub-views inside the
decision-support PWA, eliminating the workflow break of leaving the encounter
to look up trial criteria.

### Trials tab — two new sub-views
- **Bedside Screener** (emerald) — iframes `example.github.io/stroke-trials-screener`,
  the live ED-flowsheet eligibility tool. Patient context (kind / age / NIHSS /
  ASPECTS / pre-mRS) is passed via URL hash from the encounter form so the
  screener pre-populates and renders its eligibility verdict with zero re-entry.
- **Eligibility Tables** (amber) — iframes `example.github.io/stroke-eligibility-tables-embed`,
  the public-reference reference tables for ischemic stroke and ICH pathways.
- Existing Active Trials sub-view is now the first of three pills and remains
  the default landing view. Selection persists in `localStorage:trialsView`.

### Encounter view — quick-access launcher card
- New "Active stroke trials" card (placed at the bottom of the encounter
  stack) with two CTAs that jump to the Trials tab and switch to the right
  sub-view, with patient context flowing automatically.

### Iframe ergonomics
- Each iframe lives inside a `bg-card border border-line rounded-md` container
  matching the v6.0 design tokens.
- aria-live loading skeleton while the iframe is fetching.
- "Open in new tab" external-link escape hatch on every iframe card.
- `sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"` —
  embedded PWAs run as designed; no cross-origin risk surface added.

### Companion change — `example/stroke-trials-screener`
- Backwards-compatible URL-hash auto-populate added. Hash format:
  `#kind=ischemic_stroke&age=72&nihss=12&aspects=8&pre_mrs=1&onset_val=2&onset_unit=hours`.
- `hashchange` listener so the parent app can update without reloading the iframe.
- Empty hash → screener behaves identically to standalone deployment.

## v5.35.0 — 2026-05-09 — Optimization pass: deferred-fixes cleanup + analyst harness + perf

Comprehensive cleanup of every deferred item across rounds 1-3. Lands the
analyst-facing parameter-sweep harness, tightens citation framing, expands
DEID, and ships Lighthouse-Performance hooks.

### Topic taxonomy cleanup
- Trimmed 3 placeholder leaf topics that had no atlas entries and no parent
  role (`ivt-on-doac`, `cadasil`, `imaging-selection`). Disease-area parents
  (sah, cvt, pfo-closure, carotid-revasc) and `special-populations` (used by
  maternal-stroke guideline) preserved. Topic count: 31 → 28.

### CATALYST framing
- Single canonical citation across the repo: Werring et al., Lancet Neurol
  2025, doi 10.1016/S1474-4422(25)00057-5; n=5441 IPDMA pooling ELAN /
  OPTIMAS / TIMING / START. Previously framed inconsistently as "CATALYST
  meta-analysis (Lancet 2024)" / "consensus protocol" / "institutional
  shorthand". The legacy NIHSS-stratified institutional heuristic is now
  explicitly distinct from the formal IPDMA in calculators.js,
  components.jsx, and teaching.js. New `expert-consensus` protocol ID
  exposed in DOAC_PROTOCOLS alongside legacy `catalyst` alias for
  backwards-compatible localStorage values.

### Parameter-sweep analyst harness
- New `scripts/parameter-sweep.mjs` with 9 sweep domains (TNK dose,
  alteplase dose, CrCl, DAWN tier matrix, DEFUSE-3 mismatch matrix,
  large-core-EVT trial-branch sweep, DAPT branch matrix, late-window
  TRACE-III lytic sweep, PHASES per-score, ROPE × age). Emits one CSV per
  domain (or all). Wired into npm scripts: `analyze:sweep`,
  `analyze:sweep:tnk`, `analyze:sweep:large-core`, `analyze:sweep:dapt`,
  `analyze:sweep:dawn`. Useful for retrospective audits, registry
  comparisons, and grant-application figures.

### DEID extension
- New street-address heuristic: digit + word + (St/Ave/Rd/Blvd/Ln/Dr/Ct/
  Way/Pl). High-precision form to avoid false positives on numeric
  measurements.

### CHA₂DS₂-VASc / VA naming clarity
- Header comment in calculators.js explicitly distinguishes the legacy
  CHA₂DS₂-VASc (Lip 2010, max 9, sex contributes) from the 2024 ESC
  CHA₂DS₂-VA update (drops sex, max 8). Both functions remain exported.

### ABCD² speech-vs-weakness UX
- New `calculateABCD2WithDetail()` returns a structured breakdown with a
  `mutuallyExclusiveNote` field that fires when the user has both
  weakness and speech-disturbance checked, explaining why the score
  doesn't double-count.

### Lighthouse Performance
- Google-Fonts CSS now loaded non-blocking (rel=preload + onload swap to
  rel=stylesheet) with `<noscript>` fallback. Frees the critical-rendering
  path so the app shell paints before remote font CSS arrives.
- Brotli/gzip pre-compression confirmed for app.js (2.5 MB → 446 KB br,
  82 % reduction), tailwind.css, index.html, manifest.json, service-worker.

### Tests
- 511/511 passing. All 6 validators pass.

Version 5.34.0 → 5.35.0.

## v5.34.0 — 2026-05-09 — QA round-3 fixes (null-safety, DEID, UI/logic gaps)

Third-pass deep audit (see `docs/qa-comprehensive-2026-05-09-round3.md`).
No patient-safety-critical defects; 7 fixes addressing defensive-programming
holes, PHI-detection gaps, and UI-vs-logic mismatches.

### Defensive programming (high-severity)
- **11 calculator functions** crashed on `null` / `undefined` input — would
  blow up any caller that passed a cleared form-state object. Added
  `if (!items) return 0/null` guards to:
  `calculateNIHSS`, `calculateGCS`, `calculateICHScore`,
  `calculateABCD2Score`, `calculateCHADS2VascScore`, `calculateROPEScore`,
  `calculateHASBLEDScore`, `calculateRCVS2Score`, `calculatePHASESScore`,
  `calculateICHVolume`, `calculatePCAspects`. 12 regression tests added.

### PHI / de-identification (medium-severity)
- **`DEID_PATTERNS` extended** with 3 new categories per HIPAA Safe Harbor:
  - SSN format `XXX-XX-XXXX`
  - ISO date format `YYYY-MM-DD` (the existing US-format regex `MM/DD/YYYY`
    did NOT catch ISO dates — major gap given that ISO is the JS default
    `toISOString()` output)
  - ZIP+4 format `XXXXX-XXXX`

### UI / logic mismatch (medium-severity)
- **DOAC-IVT site option `'telestroke'`** existed in the pocket-card UI
  (`pocket-cards.jsx:160`) but `evaluateDOAC_IVT()` had no branch for it —
  selecting "Telestroke spoke site" silently fell through to the default
  "Select site pattern" message. Now treated as a synonym of `'spoke'`
  (same time-based DOAC-clearance pathway).
- **DAPT calculator UI** was missing two fields the underlying function
  accepts: `timeFromOnsetH` (default 24, but INSPIRES requires up to 72)
  and `lvdSymptomatic` (INSPIRES atherosclerotic-LVD branch). Without
  these fields the INSPIRES Class-1 branch was unreachable from the
  calculator UI for late presenters.

### Test pass
- **511/511 passing** (was 507). All 6 validators pass.

Version 5.33.0 → 5.34.0.

## v5.33.0 — 2026-05-09 — QA round-2 deep audit fixes

Second-pass comprehensive audit (see `docs/qa-comprehensive-2026-05-09-round2.md`).
No patient-safety-critical defects; 9 fixes spanning calculator correctness,
atlas accuracy, dead-code removal, PWA bundle hygiene, and version-string
consistency.

### Calculator correctness (high-severity)
- **`interpretMRS9Q`** — fixed mRS 3 vs mRS 4 boundary. Patients with
  `q5WalkingUnaided === false` (cannot walk without aid) were silently
  classified as mRS 3 with the description "able to walk unassisted" —
  internal contradiction. Now correctly maps to mRS 4 per published mRS scale
  (van Swieten 1988). Added `q4Walking === false` handling. 8 unit tests added.

### Calculator robustness (medium-severity)
- **`dmvoEVTAdvisory`** — accepted only `'M2-DIST'` substring for distal-M2.
  Now normalizes whitespace/underscores to hyphens and accepts
  `M2-DISTAL`, `M2D`, `DISTAL-M2` synonyms. 5 new probe tests.

### Atlas accuracy (medium-severity)
- **TRACE-2** nihssRange `'NIHSS not >25'` → `'NIHSS ≤25'`.
- **EXTEND** ageRange `'≥18'` → `'18-80'` (matches Ma NEJM 2019).
- **TIMELESS** age/NIHSS `'≥18 / ≥5'` → `'18-85 / 5-25'`.
- **TRACE-III** age/NIHSS `'≥18 / ≥6'` → `'18-80 / 6-25'`.
- **ENCHANTED2/MT** topic `'evt-late-window'` → new dedicated `'bp-post-evt'`
  topic; `cl-bp-post-evt-conventional` claim retopiced. Topic count: 30 → 31.

### Note generators (medium-severity)
- **Progress note** used raw ISO `lkwDate` instead of `formatDate()`.
- **Signout note** dropped LKW date entirely — clinically misleading. Both
  fixed.

### PWA hygiene (low-severity)
- **Service worker** `CDN_ASSETS` no longer precaches `react@18`,
  `react-dom@18`, `lucide@0.563.0` (all bundled into `app.js`). 4 dead
  HTTP roundtrips on first install eliminated; only `legacy document-export library` (genuinely
  lazy-loaded) remains.

### Version consistency (low-severity)
- **index.html** inline IIFE bootstrap script kept its own `APP_VERSION`
  constant at `v5.31.0` while every other version reference had been bumped
  to v5.32.0. Now reconciled to v5.33.0.
- **README** matcher-exclusion count corrected (16 → 15).

### Test coverage
- 21 new probes added to `tests/qa-probes.test.js` for previously-uncovered
  functions (`interpretMRS9Q`, `dmvoEVTAdvisory`,
  `adjunctiveAntithromboticAdvisory`, `bpTargetPostStroke`,
  `lipidsTargetPostStroke`, `icadMedicalRegimen`).

### Tests
- **507/507 passing** (was 486). All 6 validators pass.

Version 5.32.0 → 5.33.0.

## v5.32.0 — 2026-05-09 — QA audit fixes (citation chain, calculator accuracy, matcher fidelity)

Comprehensive QA audit (see `docs/qa-comprehensive-2026-05-09.md`) identified
no patient-safety-critical defects but flagged citation-accuracy bugs, one
broken evidence chain, and several places where the underlying evidence was
approximated rather than reproduced exactly. This release lands every
high-severity fix and most medium-severity fixes.

### Citation accuracy (high-severity)
- **TRACE-III** PMID corrected from `38884324` (wrong; collided with another
  June-2024 NEJM paper) → `38884332` (per validated atlas
  `cit-trace-iii-2024`). Fixed in `src/calculators-extended.js`.
- **MOST trial** inline PMID `38884324 alt` removed (duplicate of TRACE-III's
  PMID); full citation (Lyden NEJM 2024;391:1257-68) retained with a
  `PMID pending verification` comment. Same treatment for **TESLA**
  (Yoo JAMA 2024;331:1709-19) and **ARCADIA** (Kamel JAMA 2024;331:573-81),
  which had been sharing PMID `38319331`.
- **ELAN** PMID reconciled to `37222476` repo-wide (was `37231621` in
  `src/calculators.js`); the validated atlas + evidence-review markdown
  + iteration-log + app.jsx all use `37222476`.

### Evidence chain (high-severity)
- **`rec-ich-anticoag-reversal-warfarin`** (Class I) was incorrectly linked
  to `cl-ich-bp-bundle` (the INTERACT3 BP-bundle claim). Added new claim
  **`cl-ich-warfarin-reversal-pcc-vk`** citing AHA/ASA 2022 ICH guideline
  + Steiner INCH Lancet Neurol 2016, and rewired the recommendation to it.
  The "Why this recommendation?" drawer now lands on warfarin-reversal
  evidence, not BP-bundle evidence.
- New **topic-coherence check** in `validateRecommendation` (in
  `src/evidence/schema.js`): warns when a recommendation's topic does not
  share a root with each supportingClaim's topic. Catches future
  H3-style mis-linkages.

### Calculator accuracy (medium-severity)
- **PHASES 5-year rupture risk** now uses the published per-score table
  (Greving Lancet Neurol 2014 Table 3): score 4 → 0.9% (was 0.7%),
  score 7 → 2.4%, score 9 → 4.3%, score 11 → 7.2%, ≥12 → 17.8%. Bucket
  labels (Very low / Low / … / High) preserved as a separate field.
- **RCVS²** no longer clamps to 0 — published range is −2 to +10.
  Negative scores (carotid involvement = −2) are now preserved, restoring
  diagnostic discrimination at the low end.
- **ABC/2 ICH volume**: new `unitWarning` field surfaces when any
  dimension > 15 cm or computed volume > 500 mL — guards against the
  common mm-vs-cm typo that silently 1000×'s the estimate.
- **Large-core EVT** (`evaluateLargeCoreEVT`): when a SELECT-2 match fires
  with core > 100 mL, the eligible-branch `rationale` now includes the
  "above trial-supported range" warning and a new `beyondTrialRange`
  boolean. Previously the warning only printed in the not-eligible branch.

### Matcher fidelity (medium-severity)
- **SISTER** trial's matcher now honors the trial's published NIHSS
  inclusion: NIHSS ≥ 6 OR NIHSS 4-5 with disabling deficit. New derived
  matcher field `nihssDisabling` (in `src/evidence/matcher-engine.js`)
  reads `disablingDeficit` from the encounter envelope. Previously the
  matcher hard-gated NIHSS ≥ 6, locking out NIHSS-4-disabling patients.

### New tooling
- `scripts/validate-inline-citations.mjs` — sweeps `src/`, `scripts/`,
  `docs/`, `tests/` for inline `PMID NNNNN` references and warns when the
  same PMID is paired with disjoint trial-target acronyms in tight binding
  (within ~50 chars). This is the structural complement to
  `validate-citations.mjs` (which only inspects the markdown table).
  Exit-1 on malformed PMIDs; warnings on suspected duplicates;
  `--strict` flag escalates warnings to errors. Wired into `npm test`
  and `npm run qa`.

### Tests
- 486/486 passing. Pre-existing tests that documented the now-fixed bugs
  (RCVS² clamp, PHASES bucketed risk) updated to reflect corrected
  behavior. The 55-probe `tests/qa-probes.test.js` from the audit remains
  in place as a permanent regression suite.

Version 5.31.0 → 5.32.0.

## v5.31.0 — 2026-05-09 — Visual refresh (modern medical-SaaS aesthetic)

Visual-only redesign — no behavior, content, calculator math, evidence data,
routing, PWA mechanics, storage layer, or disclaimer language was touched.

- **Token system** — `index.html` `:root` and `html.dark` blocks rewritten around
  a confident blue/teal accent (`--accent: #0a6cff`, `--accent-2: #0aa6c0`),
  layered surfaces (`--surface`, `--surface-2`, `--surface-3`), refined
  elevations (`--card-shadow`, `--shadow-pop`), and a 14 px / 20 px radius
  rhythm. Existing `--text-strong` / `--text-muted` aliases preserved so legacy
  selectors continue to resolve.
- **Tailwind theme** (`tailwind.config.js`) — additive `accent`, `accent-2`,
  `accent-soft`, `accent-ink`, `surface`, `surface-2`, `surface-3` color tokens
  + `shadow-card` / `shadow-pop`. Existing v6 ink/paper/critical tokens
  untouched; existing slate/blue utilities continue to work and pick up the
  new dark-mode surface re-points.
- **Shell / header / nav / tool-card / tab-pill** — restyled in the
  `index.html` `<style>` block: glassy header with `backdrop-filter: blur`,
  20 px shell radius, accent → teal active-tab gradient, soft accent hover
  state, modernised card shadow + lift on hover (gated by
  `prefers-reduced-motion: no-preference`).
- **Focus ring** — switched from hard-coded `#3B82F6` to `var(--accent)` so
  the focus indicator follows the theme.
- **Dark-mode `bg-white` / `bg-slate-50` overrides** — re-pointed to the new
  `--surface` / `--surface-2` tokens for cleaner layered surfaces.

Version 5.30.0 → 5.31.0. Tests: 430/430 passing.

## v5.29.0 — 2026-04-25 — v6.0-08 Anchored Management chips

Closes the v6.0 milestone.

- **Snap-scroll to named protocol** — every Management sub-tab pill (ICH, Ischemic, SAH, TIA, CVT, Clinic, Wards, Calculators, Pocket Cards, Teaching, References) now triggers `scrollIntoView({ behavior: 'smooth', block: 'start' })` on its corresponding `mgmt-tabpanel-${id}` after the React render commits (`requestAnimationFrame`). Both pointer clicks and keyboard ←/→/Home/End navigation scroll-anchor.
- **Sticky breadcrumb** — `Management › <active sub-tab>` rendered as mono uppercase eyebrow on `bg-paper-2`, pinned at `top-0 z-40`. Sub-tab pill row stacks underneath at `top-9 z-30`, so the breadcrumb is always visible while protocol content scrolls.
- **Hash routing** is unchanged (the existing `buildHashRoute(activeTab, managementSubTab)` already updated the URL on sub-tab change), so browser back/forward continues to restore the right protocol; the new auto-scroll fires on the resulting state change too.

Cache v92 → v93. Version 5.28.0 → 5.29.0. Tests: 427/427 passing.

## v5.28.0 — 2026-04-25 — v6.0-07 Auto-save indicator

- **`<SavedAgo>`** — new lightweight component in `src/components.jsx`. Reads `localStorage[<prefix>:lastUpdated]` (already written by app.jsx on every appData mutation) and ticks every 5 s. Renders as mono tabular caption: "saved just now" → "saved 6s ago" → "saved 4m ago" → "saved 1h ago".
- Mounted in the encounter shell header next to the "Stroke" wordmark, only when `activeTab === 'encounter'`. No toasts.
- Existing `AutoSaveIndicator` (which depends on a `createAutoSaver` instance, used by patient store) restyled to mono tabular text-mute + `bg-confirm` dot for visual continuity with the new system.

Cache v91 → v92. Version 5.27.0 → 5.28.0. Tests: 427/427 passing.

## v5.27.0 — 2026-04-25 — v6.0-06 Type pass

Type-system rules baked into `src/styles.css` `@layer base` so they apply to all current and future surfaces without per-element opt-in.

- **`text-wrap: balance`** on every heading (`h1`–`h6`). Prevents widow words ("orphan") on the last line, especially noticeable on serif section titles. Graceful fallback in browsers without support.
- **`text-wrap: pretty`** on every `p`. Improves multi-line paragraph rake.
- **`.data-context strong, strong.data`** — `<strong>` inside data-flagged elements renders as JetBrains Mono semibold tabular numerals. Clinical numerics in prose ("BP 168/94", "INR 1.0", "NIHSS 14") now line up by digit and read with the rest of the data layer instead of being bolded body sans.

The full mono-numeric sweep (replacing every existing `<strong>{nihss}</strong>`-style emphasis with `<span className="font-mono tabular-nums">`) is deferred to surface-level PRs and v6.1-03 (the right-rail mirror, which is mostly mono).

Cache v90 → v91. Version 5.26.0 → 5.27.0. Tests: 427/427 passing.

## v5.26.0 — 2026-04-25 — v6.0-05 Hairline cards (first cut)

Globalwide cleanup pass on card chrome:

- **Radii**: `rounded-xl` and `rounded-2xl` → `rounded-md` everywhere (per spec: no 12 px+ radii). `src/app.jsx`, **174 lines** touched. 58 `rounded-xl` instances + the few `rounded-2xl` instances all collapsed to 6 px.
- **Shadows**: `shadow-sm` / `shadow-md` / `shadow-lg` stripped from `src/app.jsx`. Cards are instruments, not marketing surfaces — they read by hairline border + paper background, not by lift.
- **Borders to tokens**: `border border-slate-200` and `border-2 border-slate-300` → `border border-line` (now resolves to `var(--line)` so dark mode flips automatically).

### Notes

- This is the first cut of v6.0-05. Full per-section refactoring of the Encounter form (one card per section, hairline-`border-b` rows, no nested tinted backgrounds) requires touching the ~8 000-line encounter render and is deferred to a follow-up PR within the v6.0 milestone — the most expensive cosmetic move on the roadmap.
- The `bg-blue-50`/`bg-amber-50`/`bg-red-50`/etc. tinted backgrounds are intentionally retained in this PR — many encode clinical state (red = contraindication, amber = caution). They migrate to `bg-{semantic}-soft` token utilities as the hairline-row refactor lands per surface.
- Tests: 427/427 passing. Build clean.
- Cache v89 → v90. Version 5.25.0 → 5.26.0.

## v5.25.0 — 2026-04-25 — v6.0-04 Strip decorative icons

Reduces lucide-icon count in `src/app.jsx` from **288 → 206 (-82)**, removing decorative icons from the surfaces the v6.0 spec explicitly calls out and from prominent section headers.

### Stripped

- **Top tabs** — Encounter / Management / Trials. The dynamic `<i data-lucide={tab.icon}>` is gone; tab definitions no longer carry an `icon` field. Labels-only rendering.
- **Management sub-tabs** — ICH / Ischemic / SAH / TIA / CVT / Clinic / Wards / Calculators / Pocket Cards / Teaching / References. Pills are now label-only, full-rounded, ink/paper-2 active/inactive states (replaces `bg-blue-600` active state).
- **Section-header / category icons** — bulk-stripped 80 instances of decorative `<i data-lucide="X" .../>` for the names: `moon`, `brain`, `activity`, `zap`, `stethoscope`, `file-text`, `library`, `flask-conical`, `pill`, `droplet`, `droplets`, `heart-pulse`, `syringe`, `clipboard-list`, `clipboard-check`, `graduation-cap`, `book-open`, `credit-card`, `calculator`, `git-branch`, `map-pin`, `file-plus`, `lightbulb`, `test-tubes`, `user-plus`, `share-2`, `history`, `file-json`, `user-check`. These were inline with section titles and labels — purely decorative.

### Kept

Per the spec ("Keep icons only for state indicators"), the remaining 206 icons are predominantly:
- **State**: `alert-triangle`, `alert-circle`, `shield-alert`, `check-circle`, `x` (warnings, confirmations, dismissals)
- **Expandable**: `chevron-down`, `chevron-right`
- **Interactive button glyphs**: `copy`, `download`, `eye` (view), `mail`, `scan`, `search`, `external-link`
- **Toggle states**: `volume-x`/`volume-2` (mute), `sun`/`moon` (theme), `wifi-off` (offline)
- **Domain glyphs in icon-only contexts**: `clock` near time data (semantic, not decorative)

### Notes

- No clinical content edited. No recommendations, doses, time targets, citations, classes, or trial citations changed.
- Tests: 427/427 passing. Build clean (2.5 MB JS, no growth).
- Cache v88 → v89. Version 5.24.0 → 5.25.0.

## v5.24.0 — 2026-04-25 — v6.0-03 Demote gradient banners

All 14 `bg-gradient-to-r/br/...` instances in `src/app.jsx` replaced with quiet section headers, solid semantic backgrounds, or hairline cards. **Zero gradient backgrounds remaining anywhere in the app.**

### Demoted

- **App header** "Stroke" wordmark — blue→indigo gradient text → `font-serif text-display text-ink`
- **Window timer banner** — emerald/amber/orange/red gradient → solid semantic bg keyed by treatment-window threshold (`bg-confirm` <3h · `bg-caution` 3–4.5h · `bg-critical` ≥4.5h)
- **Telephone Consult banner** — amber→orange gradient → quiet `<header>` with mono eyebrow ("Step 01 · Capture"), serif title, mono tabular LKW value, secondary action button
- **Recommendation panel** — blue-50→green-50 gradient → `bg-reference-soft` with reference left rule
- **TNK contraindications** — orange-50→red-50 gradient → `bg-critical-soft` with critical left rule
- **TNK dose badge (header + body)** — amber/green gradients → solid `bg-caution`/`bg-confirm` and `bg-caution-soft`/`bg-confirm-soft`
- **Elapsed-time prominent timer** — getElapsedColor() now returns solid utility class (`bg-confirm` / `bg-caution` / `bg-critical`) instead of gradient class strings
- **Quick patient summary** card — slate→blue gradient → `bg-paper-2`
- **Quick dosing reference** details — orange→amber gradient → `bg-caution-soft` with caution left rule
- **Calculator → trial implications** banner — purple→indigo gradient → `bg-reference-soft` with reference left rule
- **Calculator-result card** — white→slate-50 gradient → plain `bg-card`
- **Clinical Trials top header** — blue→indigo→purple gradient → quiet `<header>` with "Reference" eyebrow + serif title
- **Trial relevance summary** — slate→blue gradient → `bg-paper-2`

### Architectural

- The window-timer color logic is now token-driven, so dark mode flips correctly via `--confirm` / `--caution` / `--critical` token overrides.
- Telephone Consult and Clinical Trials banners are now `<header>` elements (was `<div>`), aligning the DOM with the spec ("plain header elements").
- "Start Timer" button on Telephone Consult banner now uses the new `.v6-btn-secondary .v6-btn-sm` classes from v6.0-02 — first concrete adoption of the primitives.

Cache v87 → v88. Version 5.23.0 → 5.24.0. Tests: 427/427 passing. Build clean (2.5 MB bundle, no growth).

## v5.23.0 — 2026-04-25 — v6.0-02 Repaint primitives

### Shared UI primitives

- **`src/primitives.jsx`** — new file. React primitives that bake the v6 visual rules in:
  - `<Button>` — variants `primary` / `secondary` / `critical` / `confirm` / `ghost`, sizes `sm` / `md` / `lg`. Solid ink primary on white. No blue. No filled secondaries. 4 px radius, 1 px line, 2 px ink focus ring.
  - `<Card>` — single white surface on paper. 6 px radius, 1 px hairline. Optional eyebrow / title / description / action header.
  - `<Field>` — labeled input row with hairline-bottom; stacked fields read as a list, not a grid of tiny boxes.
  - `<Input>`, `<Select>`, `<Textarea>` — no bg tint, 1 px line border, ink focus. Mono variant for clinical numerics. `numeric` prop wires `inputmode="decimal"` + iOS-friendly `pattern`.
  - `<Tabs>` — quiet pills. Active = solid ink. No active gradient.
  - `<Banner>` — quiet section header (replaces every gradient banner). Optional 3 px left rule per accent (`critical` / `confirm` / `caution` / `reference`).
  - `<Callout>` — semantic note. Glyph required so color is never the only signal (✕ critical · ✓ confirm · ⚠ caution · ⓘ reference).
  - `<Stamp>` — small semantic badge anchored to a field. Used heavily in v6.2-04 surfaced contraindications.
  - `<Eyebrow>`, `<Data>` — small text helpers (mono uppercase eyebrow, mono tabular data span).

### Component classes for piecemeal migration

- **`src/styles.css` `@layer components`** — mirrors the React primitives so the 34k-line `src/app.jsx` monolith can adopt them via `className` without lifting JSX into separate components:
  - `.v6-btn-primary` / `.v6-btn-secondary` / `.v6-btn-critical` / `.v6-btn-confirm` / `.v6-btn-ghost` (+ `.v6-btn-sm` / `.v6-btn-lg`)
  - `.v6-card` / `.v6-card-header` / `.v6-card-body`
  - `.v6-input` / `.v6-select` / `.v6-textarea`
  - `.v6-eyebrow` / `.v6-data`
  - `.v6-callout-{critical,confirm,caution,reference}`
  - `.v6-stamp-{critical,confirm,caution,reference}`
- **Tailwind `safelist`** for the `v6-*` pattern so classes ship before the monolith adopts them.

### Notes

- This PR is purely additive. No surface in `src/app.jsx` was repainted yet — adoption begins in **v6.0-03** (gradient banner demotion) and continues through **v6.0-08**.
- The "every page should already feel calmer" outcome from the v6.0 spec lands when v6.0-03 → v6.0-08 swap inline `bg-gradient-to-r from-... to-...` and `rounded-xl` chrome for these primitives.

## v5.22.0 — 2026-04-25 — v6.0-01 Tokens & Tailwind config

### Design system foundation

- **Neutral + semantic token system** wired through `src/styles.css` (`:root` + `html.dark`) and exposed as Tailwind utilities via `tailwind.config.js`:
  - Neutrals: `--ink`, `--ink-2`, `--mute`, `--line`, `--paper`, `--paper-2`, `--card` (warm cream paper, hairline lines, dark ink). 90% of the work.
  - Semantic: `--critical` (contraindications, time breaches), `--confirm` (eligible, target met), `--caution` (approaching breach), `--reference` (informational). Used sparingly — never decoratively.
  - Each token has a `-soft` variant for backgrounds.
- **Tailwind utilities**: `text-ink`, `bg-paper`, `border-line`, `text-critical`, `bg-critical-soft`, `text-confirm`, `bg-confirm-soft`, `text-caution`, `bg-caution-soft`, `text-reference`, `bg-reference-soft`, plus dark-mode equivalents.
- **Type scale wired**: `text-display`, `text-section`, `text-eyebrow` (mono uppercase, tracking 0.12em), `text-body`, `text-data` (mono tabular), `text-data-lg`, `text-caption`. Role-based, not size-based.
- **Font stack**: `font-sans` → Manrope, `font-serif` → Newsreader, `font-mono` → JetBrains Mono (newly added via Google Fonts; the only new dependency in the v6 plan). All three preconnect-loaded.
- **Tabular numerics by default** on `.font-mono`, `code`, `kbd`, `samp`, `pre` via `font-variant-numeric: tabular-nums` plus JetBrains Mono `cv02`/`cv03` stylistic alternates for legibility on small screens.
- **Selection color** updated to `--reference-soft` on `--ink` text — pulls into the new system instead of the old hardcoded blue.

### Notes

- This PR is purely additive and visually inert. No existing utilities were removed, no surfaces repainted. The body still uses `bg-slate-50` until v6.0-02 primitives migrate page-level chrome.
- Bulk replacement of `blue-*` / `indigo-*` / `orange-*` / `purple-*` / `green-500/600/700` is deferred to v6.0-02 → v6.0-06, where each surface is touched semantically (e.g. v6.0-03 demotes gradient banners; v6.0-05 strips tinted-card stacking from the Encounter form). Doing the replacement blindly across 1167+ usages would lose the existing semantic intent of red/amber/green clinical signals.

## v5.21.0 — 2026-04-25

### StrokeOps v6 Evidence Atlas

#### New surfaces

- **Evidence Atlas sub-tab** at `#/trials`: 31 completed and landmark trials with PICO summaries, primary endpoints (effect size + CI + p), safety findings, imaging selection criteria, and citations linked to PubMed / DOI. Filter by topic, certainty, evidence type, or verification status. Search across short/full names, interventions, and citation titles.
- **Context Bridge** drawer in active-trial matcher cards: when an active trial matches a patient encounter, related completed trials surface as background evidence — visually distinct (indigo on slate), clearly labeled "Context only · not eligibility criteria". One-way bridge: completed trials never feed into the eligibility checklist.
- **"Why this recommendation?" drawer** in Management sections: every guideline-grade recommendation linked to a chain of supporting claims, each with primary citations. 10 legacy management recommendations now show this drawer (ICH BP target, anticoagulant reversal warfarin/FXa, TNK first-line, EVT late-window/large-core, late-window IVT, DAPT minor stroke, AF anticoagulation timing).

#### Architectural

- **Pure-function matcher engine** (`src/evidence/matcher-engine.js`) replaces the inline imperative `TRIAL_ELIGIBILITY_CONFIG`. 7 operators (`>=`, `<=`, `>`, `<`, `==`, `between`, `in`, `present`, `truthy`), 31 field resolvers including 2 derived (`reperfusion`, `domainMatch`). 100% coverage of 52 inclusion criteria + 16 exclusions across 11 active trials.
- **Snapshot regression suite**: 211 frozen tests (`scenario-snapshot.test.js`) lock matcher behavior across 19 patient scenarios × 11 trials.
- **Validators integrated into `npm test` chain**: `evidence:validate` reports schema, FK integrity, identifier patterns (PMID 7-9 digits, DOI, NCT8), Class-I-without-supporting-claim auditability, stale-evidence (>24mo) warnings.
- **Exporters**: `npm run evidence:export` produces Markdown + CSV + JSON in `output/` for review (atlas summary, completed trials, active trials, claim-source map, PICO table).

#### Bug fixes

- **Tri-state criterion semantics**: 21 evaluator patterns rewritten so unentered fields show as `unknown` (needs info) rather than `not_met` (red strikethrough not-eligible). Affected: `tnkRecommended`, `evtRecommended`, `hoursFromLKW`, `ctpResults`, `ctaResults`, `vesselOcclusion`, `ichLocation`, `onStatin`, `pmh`, `symptoms`, `diagnosisCategory`. Phase 7 had previously fixed this for age and pre-stroke mRS only.
- **RHAPSODY `reperfusion` derived field** now returns `null` (unknown) when both TNK and EVT decisions are undefined, so RHAPSODY shows `needs_info` on a fresh form rather than `not_eligible`.

#### Infrastructure

- **Capacitor scaffold** for opt-in iOS / Android distribution (`android/`, `ios/`, `capacitor.config.json`, `OPTIN_NATIVE_WRAPPER`).
- **CI path-guard** (`.github/workflows/main-pathguard.yml`) blocks accidental commits of build-output artifacts to `main` (e.g., `android/app/build/`, generated `ios/App/Pods/`, `node_modules/`).
- **Service worker** cache version bumped (v84 → v85) so existing PWA installs pick up the new bundle on next launch.

#### Counts

- 11 active trials · 31 completed trials · 42 citations · 11 claims · 9 recommendations · 7 guidelines · 30 topics
- 427 vitest tests (was 154 baseline) · 100% engine coverage
- ~6,000 LOC structured atlas + scripts + tests added · 470 LOC legacy `TRIAL_ELIGIBILITY_CONFIG` retired
