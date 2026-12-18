import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeStreaks,
  aggregateLanguages,
  escapeXml,
  renderStatsSvg,
  renderLanguagesSvg,
} from './generate-metrics.mjs';

test('computeStreaks calculates total, current, and longest streak when today has commits', () => {
  const days = [
    { date: '2026-12-10', count: 2 },
    { date: '2026-12-11', count: 4 },
    { date: '2026-12-12', count: 1 },
    { date: '2026-12-13', count: 0 },
    { date: '2026-12-14', count: 3 },
    { date: '2026-12-15', count: 5 },
  ];

  const result = computeStreaks(days, '2026-12-15');
  assert.equal(result.totalContributions, 15);
  assert.equal(result.longestStreak, 3);
  assert.equal(result.currentStreak, 2);
});

test('computeStreaks preserves active streak if today has 0 commits yet but yesterday had commits', () => {
  const days = [
    { date: '2026-12-13', count: 1 },
    { date: '2026-12-14', count: 2 },
    { date: '2026-12-15', count: 0 },
  ];

  const result = computeStreaks(days, '2026-12-15');
  assert.equal(result.currentStreak, 2);
  assert.equal(result.longestStreak, 2);
});

test('computeStreaks returns 0 currentStreak when both today and yesterday have 0 commits', () => {
  const days = [
    { date: '2026-12-12', count: 3 },
    { date: '2026-12-13', count: 2 },
    { date: '2026-12-14', count: 0 },
    { date: '2026-12-15', count: 0 },
  ];

  const result = computeStreaks(days, '2026-12-15');
  assert.equal(result.currentStreak, 0);
  assert.equal(result.longestStreak, 2);
});

test('computeStreaks handles empty calendar gracefully', () => {
  const result = computeStreaks([], '2026-12-15');
  assert.deepEqual(result, {
    totalContributions: 0,
    currentStreak: 0,
    longestStreak: 0,
  });
});

test('aggregateLanguages excludes forks, sorts descending, and limits results', () => {
  const repos = [
    {
      isFork: false,
      languages: [
        { name: 'TypeScript', color: '#3178c6', size: 700 },
        { name: 'CSS', color: '#563d7c', size: 100 },
      ],
    },
    {
      isFork: true,
      languages: [{ name: 'Rust', color: '#dea584', size: 99999 }],
    },
    {
      isFork: false,
      languages: [
        { name: 'TypeScript', color: '#3178c6', size: 100 },
        { name: 'Python', color: '#3572A5', size: 100 },
      ],
    },
  ];

  const langs = aggregateLanguages(repos, 2);
  assert.equal(langs.length, 2);
  assert.equal(langs[0].name, 'TypeScript');
  assert.equal(langs[0].percentage, 80.0);
  assert.equal(langs[1].percentage, 10.0);
});

test('aggregateLanguages returns empty array when no non-fork language data exists', () => {
  assert.deepEqual(aggregateLanguages([{ isFork: true, languages: [] }]), []);
});

test('escapeXml escapes all XML special characters', () => {
  assert.equal(escapeXml(`A & B < "C" > 'D'`), 'A &amp; B &lt; &quot;C&quot; &gt; &apos;D&apos;');
});

test('renderStatsSvg renders valid dark and light SVG cards with metrics', () => {
  const metrics = {
    username: 'lethanhkha',
    totalContributions: 428,
    currentStreak: 12,
    longestStreak: 27,
    totalCommits: 380,
    totalPRs: 19,
    totalStars: 5,
    publicRepos: 8,
  };

  for (const theme of ['dark', 'light']) {
    const svg = renderStatsSvg(metrics, theme);
    assert.match(svg, /^<svg\s/);
    assert.match(svg, /<\/svg>\s*$/);
    assert.ok(svg.includes('428'));
    assert.ok(svg.includes('12 days'));
    assert.ok(svg.includes('27 days'));
    assert.ok(svg.includes('380'));
  }
});

test('renderLanguagesSvg renders valid dark and light SVG cards with language bars', () => {
  const langs = [
    { name: 'TypeScript', color: '#3178c6', bytes: 8000, percentage: 80.0 },
    { name: 'Python', color: '#3572A5', bytes: 2000, percentage: 20.0 },
  ];

  for (const theme of ['dark', 'light']) {
    const svg = renderLanguagesSvg(langs, theme);
    assert.match(svg, /^<svg\s/);
    assert.match(svg, /<\/svg>\s*$/);
    assert.ok(svg.includes('TypeScript'));
    assert.ok(svg.includes('80.0%'));
    assert.ok(svg.includes('Python'));
    assert.ok(svg.includes('20.0%'));
  }
});
