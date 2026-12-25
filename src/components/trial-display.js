import { createElement } from 'react';
import { phaseLabel } from '../evidence/screener-eval.js';

export const buttonClass = 'min-h-[44px] rounded-md border border-line bg-card px-3 py-2 text-sm font-semibold';
// Status chips: under the name on a phone, beside it on wider screens. Database pairs its cards from 1024 px,
// so there they stay under the name until 1280 px.
export const chipRow = 'order-last flex basis-full flex-wrap gap-1 sm:order-none sm:flex-1 sm:basis-36';
export const pairedChipRow = `${chipRow} lg:order-last lg:basis-full xl:order-none xl:basis-36`;

// On-screen wording only: the data, the copied note and the table exports keep ISO dates and every phase label.
// One shared formatter: every study line passes through it, and building one per date is slow.
const formatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });
// A date that is not on the calendar (a typing error in the data) stays as written instead of throwing or shifting.
const longDate = iso => { const date = new Date(iso); return date.toJSON()?.startsWith(iso) ? formatter.format(date) : iso; };
export const longDates = text => String(text).replace(/\b\d{4}-\d{2}-\d{2}\b/g, longDate);
// Study text as shown: long dates, and each quantity on one line ("≤ 24 hours", "6–52 weeks", "≥6 h").
const QUANTITY = /((?:[≤≥<>] )?\d[\d.]*(?:–\d[\d.]*)?(?: (?:h|hours|min|mL|days|weeks|months)\b)?)/;
export const shown = text => longDates(text).split(QUANTITY).map((part, i) => i % 2 && /[ –]/.test(part) ? createElement('span', { key: i, className: 'whitespace-nowrap' }, part) : part);
export const shownPhase = metadata => phaseLabel(metadata).replace('Phase N/A', '');
