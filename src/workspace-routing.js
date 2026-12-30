import { SUPPLEMENTARY_IDS } from './supplementary-calculators.js';
import { EXTRA_SUPPLEMENTARY_IDS } from './supplementary-extra-ids.js';
const SUPPLEMENTARY_TOOLS = new Set([...SUPPLEMENTARY_IDS, ...EXTRA_SUPPLEMENTARY_IDS]);
// Older addresses, the retired Encounter tab's tool names among them, open the worksheet that does the same job.
const ALIASES = { mrs: 'mrs-descriptors', aspects: 'aspects-regions', 'pc-aspects': 'pc-aspects-regions', alteplase: 'tnk', 'acute-dapt': 'dapt', tici: 'mtici', 'mod-fisher': 'modified-fisher', 'alteplase-dose': 'tnk', 'tnk-dose': 'tnk', 'aspects-pc': 'pc-aspects-regions', 'defuse-3': 'defuse3', hasbled: 'has-bled', 'chads2vasc': 'chadsvasc', 'cha2ds2-vasc': 'chadsvasc', 'stopbang': 'stop-bang' };
const toolRoute = (id, path) => SUPPLEMENTARY_TOOLS.has(id) ? { surface: 'tools', tool: id } : { surface: 'retired', path };
export function parseWorkspaceRoute(hash = '') {
  const [path] = hash.replace(/^#\/?/, '').split('?');
  const parts = path.split('/').filter(Boolean);
  if (!parts.length) return { surface: 'tools' };
  const [first, sub, tool] = parts;
  if (first === 'encounter') return !sub ? { surface: 'tools' } : parts.length === 2 ? toolRoute(ALIASES[sub] || sub, path) : { surface: 'retired', path };
  if (first === 'trials' || first === 'research' && sub === 'trials') {
    const view = first === 'trials' ? sub : tool;
    const focusIndex = first === 'trials' ? 2 : 3;
    const normalized = { active: 'screener', eligibility: 'tables', studies: 'database' }[view] || view || 'screener';
    if (normalized === 'completed') {
      const legacyId = parts[focusIndex];
      const focusId = legacyId?.replace(/^topic-/, '');
      if (parts.length > focusIndex + 1 || legacyId && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(focusId)) return { surface: 'retired', path };
      return { surface: 'evidence', ...(focusId ? { focusId } : {}) };
    }
    return parts.length <= focusIndex && ['screener', 'tables', 'database'].includes(normalized) ? { surface: 'trials', sub: normalized } : { surface: 'retired', path };
  }
  if (first === 'evidence' && parts.length <= 2 && (!sub || /^[a-z0-9-]+$/i.test(sub))) return { surface: 'evidence', ...(sub ? { focusId: sub.toLowerCase() } : {}) };
  if (['guidelines', 'references'].includes(first) && !sub || first === 'research' && ['guidelines', 'references'].includes(sub) && !tool) return { surface: 'evidence' };
  if (first === 'fte' && !sub) return { surface: 'fte' };
  if (first === 'tools') return sub ? toolRoute(ALIASES[sub] || sub, path) : { surface: 'tools' };
  if (first === 'calculators' || ['protocols', 'management', 'research'].includes(first) && sub === 'calculators') {
    const id = ALIASES[first === 'calculators' ? sub : tool] || (first === 'calculators' ? sub : tool);
    if (!id) return { surface: 'tools' };
    return toolRoute(id, path);
  }
  return { surface: 'retired', path };
}
