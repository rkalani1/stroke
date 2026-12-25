import { describe, it, expect } from 'vitest';
import acute from '../src/reference/acute-topics.json';
import clinic from '../src/reference/clinic-topics.json';
import care from '../src/reference/expanded-care.json';
import vascular from '../src/reference/expanded-vascular.json';
import { referenceText, searchReference } from '../src/reference-search.js';
import { buildSearchIndex, searchIndex } from '../src/quick-search-index.js';

const topics = [...acute, ...clinic, ...care, ...vascular], tables = topics.filter(topic => topic.atAGlance);
// Words that stand only in a topic's table, so neither its title, keywords nor prose can answer the search.
const words = value => value.toLowerCase().match(/[a-z]{6,}/g) || [];
const onlyInTable = topic => {
  const prose = JSON.stringify({ ...topic, atAGlance: undefined }).toLowerCase();
  return topic.atAGlance.flatMap(row => words(`${row.situation} ${row.action}`)).find(word => !prose.includes(word));
};

describe('at-a-glance rows are part of the topic, not only of its page', () => {
  it('copies every row with its grade and record id, before the summary', () => {
    expect(tables.length).toBeGreaterThan(15);
    tables.forEach(topic => {
      const copied = referenceText(topic);
      topic.atAGlance.forEach(row => expect(copied, topic.id).toContain(`• ${row.situation}: ${row.action} (${row.grade})`));
      expect(copied.indexOf('At a glance:'), topic.id).toBeLessThan(copied.indexOf(topic.summary));
    });
  });
  it('finds a topic by a word that only its table holds, in Evidence and in the global search', () => {
    const index = buildSearchIndex({ topics, studies: [] }), cases = tables.map(topic => [topic.id, onlyInTable(topic)]).filter(([, word]) => word);
    expect(cases.length).toBeGreaterThan(5);
    cases.forEach(([id, word]) => {
      expect(searchReference(topics, word).map(topic => topic.id), word).toContain(id);
      expect(searchIndex(index, word).map(record => record.id), word).toContain(`topic:${id}`);
    });
  });
});
