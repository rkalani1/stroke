import { describe, it, expect } from 'vitest';
import { parseWorkspaceRoute } from '../src/workspace-routing.js';
describe('navigation and explicit retirement', () => {
  it('defaults to Calculators, and opens it for the old Encounter address', () => {
    for (const hash of ['', '#/', '#/tools', '#/encounter']) expect(parseWorkspaceRoute(hash), hash).toEqual({ surface: 'tools' });
    expect(parseWorkspaceRoute('#/fte')).toEqual({ surface: 'fte' });
  });
  it.each(['education','education/icu','curriculum/nursing','simulators','trials/unknown','settings','protocols','protocols/ich','protocols/ischemic','protocols/ich/reversal','protocols/ich/qr-bp','encounter/section/diagnosis-details','encounter/section/not-real'])('retires %s explicitly', route => expect(parseWorkspaceRoute('#/'+route)).toEqual({ surface: 'retired', path: route }));
  it.each([['trials', 'screener'], ['trials/active','screener'], ['trials/tables','tables'], ['trials/database','database'], ['research/trials/studies','database']])('restores %s without unrelated portal routes', (path, sub) => expect(parseWorkspaceRoute('#/'+path)).toEqual({surface:'trials',sub}));
  it.each([['nihss'], ['gcs'], ['ich-score'], ['ich-volume'], ['crcl'], ['aspects','aspects-regions'], ['pc-aspects','pc-aspects-regions'], ['alteplase','tnk'], ['tnk'], ['mrs','mrs-descriptors'], ['dawn'], ['defuse3'], ['large-core'], ['dapt']])('maps retained deep links to %s', (link, tool = link) => {
    for (const prefix of ['tools', 'encounter', 'calculators', 'research/calculators']) expect(parseWorkspaceRoute(`#/${prefix}/${link}`), prefix).toEqual({ surface: 'tools', tool });
  });
  it.each(['rcvs2','func','dragon','unknown'])('never substitutes an unrelated tool for %s', tool => expect(parseWorkspaceRoute('#/calculators/'+tool).surface).toBe('retired'));
  it.each(['abcd2', 'chadsvasc', 'has-bled', 'rope', 'pascal', 'phases', 'hunt-hess', 'wfns', 'aspects-regions', 'pc-aspects-regions'])('restores supported supplemental %s routes', tool => { for (const prefix of ['tools', 'encounter', 'calculators', 'research/calculators']) expect(parseWorkspaceRoute(`#/${prefix}/${tool}`)).toEqual({ surface: 'tools', tool }); });
  it.each(['evidence', 'guidelines', 'references', 'research/guidelines', 'research/references'])('opens curated evidence for %s', route => expect(parseWorkspaceRoute('#/'+route)).toEqual({surface:'evidence'}));
  it.each(['trials', 'research/trials'])('redirects legacy completed-study links from %s to their Evidence destination', prefix => {
    expect(parseWorkspaceRoute(`#/${prefix}/completed`)).toEqual({ surface: 'evidence' });
    expect(parseWorkspaceRoute(`#/${prefix}/completed/topic-af-timing`)).toEqual({ surface: 'evidence', focusId: 'af-timing' });
    expect(parseWorkspaceRoute(`#/${prefix}/completed/elan`)).toEqual({ surface: 'evidence', focusId: 'elan' });
    for (const suffix of ['completed/abc%22', 'completed/topic-', 'completed/-elan', 'completed/elan--trial', 'completed/elan/extra', 'completed/topic-af-timing/extra', 'screener/extra', 'tables/extra', 'database/extra']) {
      const path = `${prefix}/${suffix}`;
      expect(parseWorkspaceRoute('#/' + path)).toEqual({ surface: 'retired', path });
    }
  });
  it('routes bounded reference deep links, whatever their case', () => {
    expect(parseWorkspaceRoute('#/evidence/af-timing')).toEqual({surface:'evidence',focusId:'af-timing'});
    expect(parseWorkspaceRoute('#/trials/completed/topic-af-timing')).toEqual({surface:'evidence',focusId:'af-timing'});
    expect(parseWorkspaceRoute('#/evidence/ELAN')).toEqual({surface:'evidence',focusId:'elan'});
    for (const route of ['evidence/abc%22', 'trials/completed/abc%22']) expect(parseWorkspaceRoute('#/'+route).surface).toBe('retired');
  });
});
