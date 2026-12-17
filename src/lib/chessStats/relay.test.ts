import { describe, expect, it } from 'vitest';
import { cacheSeconds, isAllowedPath } from './relay';

describe('chess relay', () => {
  it('only allows my own player endpoints', () => {
    expect(isAllowedPath('player/eldricklover/stats')).toBe(true);
    expect(isAllowedPath('player/eldricklover/games/archives')).toBe(true);
    expect(isAllowedPath('player/eldricklover/games/2024/03')).toBe(true);
    expect(isAllowedPath('player/hikaru/stats')).toBe(false);
    expect(isAllowedPath('player/eldricklover/games/2024/03/../../x')).toBe(false);
    expect(isAllowedPath('../../etc')).toBe(false);
    expect(isAllowedPath(null)).toBe(false);
  });

  it('caches finished months for a day and the current month briefly', () => {
    const now = new Date(Date.UTC(2026, 11, 17));
    expect(cacheSeconds('player/eldricklover/games/2026/11', now)).toBe(86400);
    expect(cacheSeconds('player/eldricklover/games/2026/12', now)).toBe(600);
    expect(cacheSeconds('player/eldricklover/stats', now)).toBe(600);
  });
});
