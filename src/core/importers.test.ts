import { describe, expect, it } from 'vitest';
import { extractArxivId, parseArxivAtomXml } from './importers.ts';

describe('arXiv & Document Importers', () => {
  it('extracts arXiv IDs from raw IDs, abs URLs, and pdf URLs', () => {
    expect(extractArxivId('2408.03314')).toBe('2408.03314');
    expect(extractArxivId('2408.03314v2')).toBe('2408.03314v2');
    expect(extractArxivId('https://arxiv.org/abs/2312.10997')).toBe('2312.10997');
    expect(extractArxivId('https://arxiv.org/pdf/2312.10997.pdf')).toBe('2312.10997');
    expect(extractArxivId('not-an-arxiv-id')).toBeNull();
  });

  it('parses arXiv Atom XML into a structured local source document', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <published>2025-02-14T12:00:00Z</published>
        <title>  Scaling Verifiable   Agent Research  </title>
        <summary>  We introduce deterministic citation offset verification for multi-branch research canvases.  </summary>
        <author><name>Alice Chen</name></author>
        <author><name>Bob Patel</name></author>
        <category term="cs.AI" />
        <category term="cs.CL" />
      </entry>
    </feed>`;

    const parsed = parseArxivAtomXml(xml, '2502.00001');
    expect(parsed.title).toBe('Scaling Verifiable Agent Research');
    expect(parsed.author).toBe('Alice Chen, Bob Patel (2025)');
    expect(parsed.url).toBe('https://arxiv.org/abs/2502.00001');
    expect(parsed.tags).toEqual(['arXiv', 'cs.AI', 'cs.CL']);
    expect(parsed.content).toContain('deterministic citation offset verification');
  });

  it('throws a clean error when arXiv XML contains no entry', () => {
    expect(() => parseArxivAtomXml('<feed></feed>', '9999.99999')).toThrow(
      /No arXiv entry found/,
    );
  });
});
