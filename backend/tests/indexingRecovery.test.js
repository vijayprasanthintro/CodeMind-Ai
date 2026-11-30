const { registerUser } = require('./helpers');
const Repository = require('../models/Repository');
const { recoverStaleIndexing } = require('../indexing/indexer');

describe('stale indexing recovery', () => {
  test('marks interrupted jobs failed without touching recent jobs or finished repositories', async () => {
    const user = await registerUser();
    const staleStartedAt = new Date(Date.now() - 10 * 60 * 1000);

    const stale = await Repository.create({
      owner: user.user.id,
      name: 'stale-import',
      nameKey: 'stale-import',
      source: 'zip',
      status: 'indexing',
      indexProgress: {
        phase: 'Embedding code chunks',
        percent: 62,
        startedAt: staleStartedAt
      }
    });

    const recent = await Repository.create({
      owner: user.user.id,
      name: 'recent-import',
      nameKey: 'recent-import',
      source: 'zip',
      status: 'scanning',
      indexProgress: {
        phase: 'Scanning repository files',
        percent: 18,
        startedAt: new Date()
      }
    });

    const ready = await Repository.create({
      owner: user.user.id,
      name: 'finished-import',
      nameKey: 'finished-import',
      source: 'zip',
      status: 'ready',
      lastIndexedAt: staleStartedAt,
      indexProgress: {
        phase: 'complete',
        percent: 100,
        startedAt: staleStartedAt
      }
    });

    const recovered = await recoverStaleIndexing();
    expect(recovered).toBe(1);

    const [staleAfter, recentAfter, readyAfter] = await Promise.all([
      Repository.findById(stale._id),
      Repository.findById(recent._id),
      Repository.findById(ready._id)
    ]);

    expect(staleAfter.status).toBe('failed');
    expect(staleAfter.errorMessage).toMatch(/interrupted by a server restart/i);
    expect(staleAfter.indexProgress.phase).toBe('failed');
    expect(staleAfter.indexProgress.completedAt).toBeTruthy();

    expect(recentAfter.status).toBe('scanning');
    expect(recentAfter.errorMessage).toBe('');
    expect(readyAfter.status).toBe('ready');
    expect(readyAfter.errorMessage).toBe('');
  });
});
