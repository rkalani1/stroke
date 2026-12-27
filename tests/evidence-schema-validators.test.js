// The content gate's four record validators, exercised directly.
//
// They ran only inside scripts/evidence-validate.mjs against shipped data that is
// already valid, so a missing check was invisible: validateGuideline accepted a
// typo'd verificationStatus and a todo-verify record with no verificationNotes,
// while validateCitation and validateRecommendation rejected both (UNCOV-4).
//
// RULE: every validator whose record model carries verificationStatus must reject
// a status outside VERIFICATION_VALUES and must require verificationNotes when the
// status is todo-verify. Guidelines, citations and recommendations all carry the
// field in their shipped records; claims do not.
import { describe, it, expect } from 'vitest';
import {
  validateCitation, validateClaim, validateGuideline, validateRecommendation,
  VERIFICATION_VALUES, TODO_VERIFY_STATUS
} from '../src/evidence/schema.js';
import { citations, claims, guidelines, recommendations } from '../src/evidence/index.js';

// Minimal records that are otherwise valid, so a single error isolates one check.
const citation = { id: 'cit-x', title: 'T', verificationStatus: 'verified-pubmed' };
const guideline = { id: 'gl-x', name: 'N', organization: 'O', verificationStatus: 'verified-guideline' };
const recommendation = {
  id: 'rec-x', text: 'T', gradingSystem: 'AHA', classOfRecommendation: 'I', levelOfEvidence: 'A',
  verificationStatus: 'verified-guideline', lastReviewed: '2026-04-25', supportingClaimIds: ['c']
};
const claim = { id: 'clm-x', statement: 'S', certainty: 'high' };

const verificationCarriers = [
  ['citations', validateCitation, citation],
  ['guidelines', validateGuideline, guideline],
  ['recommendations', validateRecommendation, recommendation]
];

describe('record validators reject what the shipped data happens not to contain', () => {
  it.each(verificationCarriers)('%s: a verificationStatus outside the list is an error', (name, validate, record) => {
    expect(validate({ ...record, verificationStatus: 'made-up' }).errors.join(' ')).toContain('verificationStatus invalid');
    expect(validate({ ...record, verificationStatus: undefined }).errors.join(' ')).toContain('verificationStatus invalid');
    // Every listed value is accepted, so the check is the list and not one string.
    for (const status of VERIFICATION_VALUES) {
      const notes = status === TODO_VERIFY_STATUS ? 'outstanding: pending source check' : '';
      expect(validate({ ...record, verificationStatus: status, verificationNotes: notes }).errors)
        .not.toContain(`${name}/${record.id}: verificationStatus invalid`);
    }
  });

  it.each(verificationCarriers)('%s: todo-verify without verificationNotes is an error', (name, validate, record) => {
    const parked = { ...record, verificationStatus: TODO_VERIFY_STATUS };
    expect(validate(parked).errors.join(' ')).toContain(`verificationStatus=${TODO_VERIFY_STATUS} requires verificationNotes`);
    expect(validate({ ...parked, verificationNotes: 'awaiting 2027 update' }).errors.join(' '))
      .not.toContain('requires verificationNotes');
  });

  it('each validator still rejects its own structural basics', () => {
    expect(validateCitation({ ...citation, id: 'Cit_X' }).errors.join(' ')).toContain('id must be kebab-case');
    expect(validateCitation({ ...citation, title: '' }).errors.join(' ')).toContain('title required');
    expect(validateCitation({ ...citation, pmid: '12' }).errors.join(' ')).toContain('fails 7-9 digit pattern');
    expect(validateCitation({ ...citation, doi: 'nope' }).errors.join(' ')).toContain('fails DOI pattern');
    expect(validateGuideline({ ...guideline, name: '' }).errors.join(' ')).toContain('name required');
    expect(validateGuideline({ ...guideline, organization: '' }).errors.join(' ')).toContain('organization required');
    expect(validateGuideline({ ...guideline, citationId: 'ghost' }, { knownCitationIds: new Set() }).errors.join(' '))
      .toContain("citationId references unknown citation 'ghost'");
    expect(validateClaim({ ...claim, certainty: 'medium' }).errors.join(' ')).toContain('certainty invalid');
    expect(validateClaim({ ...claim, statement: '' }).errors.join(' ')).toContain('statement required');
    expect(validateClaim({ ...claim, citationIds: ['ghost'] }, { knownCitationIds: new Set() }).errors.join(' '))
      .toContain("citationIds references unknown citation 'ghost'");
    expect(validateRecommendation({ ...recommendation, lastReviewed: '25-04-2026' }).errors.join(' ')).toContain('lastReviewed must be ISO date');
  });

  it('leaves the shipped records passing, so the added checks are not a gate change', () => {
    const ctx = { knownCitationIds: new Set(citations.map(c => c.id)), knownClaimIds: new Set(claims.map(c => c.id)) };
    for (const [records, validate] of [[citations, validateCitation], [claims, validateClaim], [guidelines, validateGuideline], [recommendations, validateRecommendation]]) {
      expect(records.length).toBeGreaterThan(0);
      for (const record of records) expect({ id: record.id, errors: validate(record, ctx).errors }).toEqual({ id: record.id, errors: [] });
    }
  });
});
