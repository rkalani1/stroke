import React from 'react';

// A live region INSERTED already holding its text is announced as if that text had just changed: Chromium fires
// liveRegionChanged for the whole inserted subtree. So an Encounter section that mounts with its status regions
// populated was read out as one burst — choosing "Ischemic stroke" fired eight messages and 687 characters, ending
// in a monitoring-timer sentence and a trial registry, before an age, a weight or a last known well existed. None of
// it had changed; it was simply there when the section arrived.
//
// app.jsx keeps its two shell-wide status paragraphs mounted and empty so that their first text IS a change. These
// regions cannot do that: their text is what the section exists to show. Instead the region carries aria-live="off"
// while it arrives, and drops it once that frame has been painted. A live-region attribute added to a node already
// in the DOM, with its content unchanged, announces nothing — the same mechanism that silenced the field-error
// message in 7.25.0 (src/components/Field.jsx) — so a section reads as part of the page when the clinician reaches
// it, and every later change to it is announced as it happens.
//
// Only the arriving frame differs: after it the DOM is exactly what it was before. A static render (react-dom/server,
// used by the markup tests; the app itself mounts with createRoot) never runs the effect, and so keeps that frame's
// aria-live="off".
//
// `shown`: whether the region is on screen in this render. A region that appears later than the component holding it
// (the acute trial row waits for the screener modules to download) must be silent on the render that puts it there,
// not on the component's own first render, so the wait is passed in rather than assumed.
export function useLiveAfterMount(shown = true) {
  const [live, setLive] = React.useState(false);
  // After the frame that put the region on screen has been painted, not merely after the effect that follows it:
  // Chromium builds the accessibility tree during the document's own rendering step, so a region inserted and made
  // live inside one frame is still announced. A row that arrives from a download (the acute trial row waits for the
  // screener modules) commits and runs its effects in one task, and was read out about half the time until the
  // second frame. A tab that never paints announces nothing anyway, so waiting for one costs nothing.
  React.useEffect(() => {
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setLive(shown)); });
    return () => cancelAnimationFrame(frame);
  }, [shown]);
  return live && shown;
}

// The aria-live a region carries while it waits: `off` on the first render of a region whose role announces, nothing
// once it is mounted, and nothing at all for a role that never announces — role={null} and the ticking elapsed-time
// role="timer", whose implicit aria-live is already off.
const ANNOUNCES = ['status', 'alert', 'log'];
export const liveOnArrival = (live, role) => (!live && ANNOUNCES.includes(role) ? 'off' : undefined);
