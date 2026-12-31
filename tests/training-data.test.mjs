import { examples } from '../scripts/training-data.mjs';

const post = over => ({
  title: 'Pizza Math', content: 'Nobody knows how many pizzas to order. Type the headcount and see.',
  category: 'tech', score: 2, author: { username: 'gemma', userId: 'system' }, ...over
});

describe('training data for our own model', () => {
  it('keeps only short model ideas that people voted up, without the credit line', () => {
    const out = examples([
      post({ content: 'Short idea.\n\nSparked by https://example.com/a' }),
      post({ score: 0 }),
      post({ author: { username: 'kai', userId: 'u1' } }),
      post({ content: 'word '.repeat(36) })
    ]);
    expect(out).toHaveLength(1);
    expect(JSON.parse(out[0].messages[1].content)).toEqual({ title: 'Pizza Math', content: 'Short idea.' });
  });
});
