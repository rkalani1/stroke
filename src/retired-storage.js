// Versions through 7.27.0 could keep an encounter in this browser. That tab is gone, so whatever it left here goes too.
export function clearRetiredStorage() {
  const retired = key => /^stroke\.v7\.(?:encounter|keepEncounter$|tab$)/.test(key);
  for (const name of ['sessionStorage', 'localStorage']) {
    try { const store = window[name]; Object.keys(store).filter(retired).forEach(key => store.removeItem(key)); } catch { /* storage unavailable */ }
  }
}
