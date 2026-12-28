import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import names from './iconNames.json';

/** Icon names used in source: `icon: 'x'`, `icon="x"`, and the text inside icon spans. */
function iconsUsed(source: string) {
  const found = new Set<string>();
  for (const m of source.matchAll(/\bicon(?:: |=)['"]([a-z0-9_]+)['"]/g)) found.add(m[1]);
  for (const m of source.matchAll(/material-symbols-outlined[^>]*>([^<]*)</g)) {
    const body = m[1].trim();
    if (/^[a-z0-9_]+$/.test(body)) found.add(body);
    // Ternaries: only the results after ? and :, not the value being compared.
    else for (const q of body.matchAll(/[?:]\s*'([a-z0-9_]+)'/g)) found.add(q[1]);
  }
  return found;
}

describe('icon font subset', () => {
  it('includes every icon the site uses (add it to iconNames.json, then `npm run icons`)', () => {
    const src = join(__dirname, '..');
    const used = new Set<string>();
    for (const file of readdirSync(src, { recursive: true }) as string[]) {
      if (!/\.tsx?$/.test(file) || file.includes('.test.')) continue;
      for (const n of iconsUsed(readFileSync(join(src, file), 'utf8'))) used.add(n);
    }
    expect(used.size).toBeGreaterThan(30);
    expect([...used].filter((n) => !names.includes(n))).toEqual([]);
  });
});
