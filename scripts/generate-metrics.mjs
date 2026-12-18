import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THEMES = {
  dark: {
    bgStart: '#070B12',
    bgEnd: '#0D1522',
    surface: '#0F172A',
    border: '#1E293B',
    title: '#F8FAFC',
    subtitle: '#64748B',
    label: '#94A3B8',
    value: '#F8FAFC',
    accent: '#22D3EE',
    accentSoft: '#2DD4BF',
    track: '#1E293B',
  },
  light: {
    bgStart: '#F8FAFC',
    bgEnd: '#F1F5F9',
    surface: '#FFFFFF',
    border: '#CBD5E1',
    title: '#0F172A',
    subtitle: '#64748B',
    label: '#475569',
    value: '#0F172A',
    accent: '#0891B2',
    accentSoft: '#0D9488',
    track: '#E2E8F0',
  },
};

export function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function computeStreaks(days, todayIso = new Date().toISOString().slice(0, 10)) {
  if (!Array.isArray(days) || days.length === 0) {
    return { totalContributions: 0, currentStreak: 0, longestStreak: 0 };
  }

  const sorted = [...days]
    .filter((d) => d.date <= todayIso)
    .sort((a, b) => a.date.localeCompare(b.date));

  let totalContributions = 0;
  let longestStreak = 0;
  let running = 0;

  for (const day of sorted) {
    const count = Number(day.count) || 0;
    totalContributions += count;
    if (count > 0) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }

  // Current streak: start from today; if today is 0, allow streak ending yesterday
  let currentStreak = 0;
  let idx = sorted.length - 1;

  if (idx >= 0 && sorted[idx].date === todayIso && (Number(sorted[idx].count) || 0) === 0) {
    idx -= 1;
  }

  while (idx >= 0 && (Number(sorted[idx].count) || 0) > 0) {
    currentStreak += 1;
    idx -= 1;
  }

  return { totalContributions, currentStreak, longestStreak };
}

export function aggregateLanguages(repos, limit = 6) {
  if (!Array.isArray(repos) || repos.length === 0) return [];

  const totals = new Map();
  let grandTotal = 0;

  for (const repo of repos) {
    if (repo.isFork) continue;
    for (const lang of repo.languages || []) {
      const size = Number(lang.size) || 0;
      if (size <= 0) continue;
      grandTotal += size;
      const existing = totals.get(lang.name);
      if (existing) {
        existing.bytes += size;
      } else {
        totals.set(lang.name, {
          name: lang.name,
          color: lang.color || '#22D3EE',
          bytes: size,
        });
      }
    }
  }

  if (grandTotal === 0) return [];

  return [...totals.values()]
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, limit)
    .map((item) => ({
      ...item,
      percentage: Math.round((item.bytes / grandTotal) * 1000) / 10,
    }));
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('en-US');
}

export function renderStatsSvg(metrics, themeName = 'dark') {
  const t = THEMES[themeName] || THEMES.dark;
  const gradId = `stats-bg-${themeName}`;
  const accentId = `stats-accent-${themeName}`;

  const totalContrib = escapeXml(formatNumber(metrics.totalContributions));
  const currentStreak = escapeXml(`${metrics.currentStreak} ${metrics.currentStreak === 1 ? 'day' : 'days'}`);
  const longestStreak = escapeXml(`${metrics.longestStreak} ${metrics.longestStreak === 1 ? 'day' : 'days'}`);
  const commits = escapeXml(formatNumber(metrics.totalCommits));
  const prs = escapeXml(formatNumber(metrics.totalPRs));
  const repos = escapeXml(formatNumber(metrics.publicRepos));
  const stars = escapeXml(formatNumber(metrics.totalStars));

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 495 195" width="495" height="195" role="img" aria-label="GitHub Activity Metrics">
  <defs>
    <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${t.bgStart}"/>
      <stop offset="100%" stop-color="${t.bgEnd}"/>
    </linearGradient>
    <linearGradient id="${accentId}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${t.accent}"/>
      <stop offset="100%" stop-color="${t.accentSoft}"/>
    </linearGradient>
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace; }
  </style>

  <rect x="0.5" y="0.5" width="494" height="194" rx="12" fill="url(#${gradId})" stroke="${t.border}" stroke-width="1"/>
  <rect x="24" y="1" width="140" height="2" rx="1" fill="url(#${accentId})"/>

  <!-- Header -->
  <text x="24" y="34" class="mono" font-size="11.5" font-weight="700" fill="${t.accent}" letter-spacing="1.4">GITHUB ACTIVITY</text>
  <text x="471" y="34" text-anchor="end" class="mono" font-size="10.5" fill="${t.subtitle}">@${escapeXml(metrics.username || 'lethanhkha')}</text>

  <!-- Primary 3-column KPI strip -->
  <g transform="translate(24, 52)">
    <rect x="0" y="0" width="141" height="68" rx="8" fill="${t.surface}" stroke="${t.border}" stroke-width="1"/>
    <text x="14" y="24" class="sans" font-size="11" fill="${t.label}">Contributions (1Y)</text>
    <text x="14" y="52" class="mono" font-size="22" font-weight="700" fill="${t.value}">${totalContrib}</text>

    <rect x="153" y="0" width="141" height="68" rx="8" fill="${t.surface}" stroke="${t.accent}" stroke-opacity="0.45" stroke-width="1"/>
    <text x="167" y="24" class="sans" font-size="11" fill="${t.label}">Current Streak</text>
    <text x="167" y="52" class="mono" font-size="20" font-weight="700" fill="${t.accent}">${currentStreak}</text>

    <rect x="306" y="0" width="141" height="68" rx="8" fill="${t.surface}" stroke="${t.border}" stroke-width="1"/>
    <text x="320" y="24" class="sans" font-size="11" fill="${t.label}">Longest Streak</text>
    <text x="320" y="52" class="mono" font-size="20" font-weight="700" fill="${t.value}">${longestStreak}</text>
  </g>

  <!-- Secondary 4-stat footer strip -->
  <line x1="24" y1="138" x2="471" y2="138" stroke="${t.border}" stroke-width="1"/>
  <g transform="translate(24, 158)">
    <text x="0" y="0" class="sans" font-size="11" fill="${t.label}">Commits</text>
    <text x="0" y="18" class="mono" font-size="14" font-weight="700" fill="${t.value}">${commits}</text>

    <text x="118" y="0" class="sans" font-size="11" fill="${t.label}">Pull Requests</text>
    <text x="118" y="18" class="mono" font-size="14" font-weight="700" fill="${t.value}">${prs}</text>

    <text x="244" y="0" class="sans" font-size="11" fill="${t.label}">Public Repos</text>
    <text x="244" y="18" class="mono" font-size="14" font-weight="700" fill="${t.value}">${repos}</text>

    <text x="366" y="0" class="sans" font-size="11" fill="${t.label}">Stars Earned</text>
    <text x="366" y="18" class="mono" font-size="14" font-weight="700" fill="${t.value}">${stars}</text>
  </g>
</svg>
`;
}

export function renderLanguagesSvg(languages, themeName = 'dark') {
  const t = THEMES[themeName] || THEMES.dark;
  const gradId = `langs-bg-${themeName}`;
  const accentId = `langs-accent-${themeName}`;
  const barClipId = `langs-bar-clip-${themeName}`;

  const items = Array.isArray(languages) ? languages.slice(0, 6) : [];
  const barWidth = 447;
  const totalPct = items.reduce((sum, item) => sum + item.percentage, 0) || 100;

  let cursorX = 0;
  const barSegments = items
    .map((lang) => {
      const segW = Math.max(4, (lang.percentage / totalPct) * barWidth);
      const rect = `<rect x="${cursorX.toFixed(1)}" y="0" width="${segW.toFixed(1)}" height="10" fill="${escapeXml(lang.color)}"/>`;
      cursorX += segW;
      return rect;
    })
    .join('\n      ');

  const legendItems = items
    .map((lang, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = col * 232;
      const y = row * 32;
      return `<g transform="translate(${x}, ${y})">
      <circle cx="5" cy="8" r="4.5" fill="${escapeXml(lang.color)}"/>
      <text x="18" y="12" class="sans" font-size="12.5" font-weight="600" fill="${t.value}">${escapeXml(lang.name)}</text>
      <text x="210" y="12" text-anchor="end" class="mono" font-size="12" fill="${t.label}">${escapeXml(lang.percentage.toFixed(1))}%</text>
    </g>`;
    })
    .join('\n    ');

  const emptyState =
    items.length === 0
      ? `<text x="247.5" y="118" text-anchor="middle" class="sans" font-size="13" fill="${t.label}">No language data available</text>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 495 195" width="495" height="195" role="img" aria-label="Most Used Languages">
  <defs>
    <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${t.bgStart}"/>
      <stop offset="100%" stop-color="${t.bgEnd}"/>
    </linearGradient>
    <linearGradient id="${accentId}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${t.accentSoft}"/>
      <stop offset="100%" stop-color="${t.accent}"/>
    </linearGradient>
    <clipPath id="${barClipId}">
      <rect x="0" y="0" width="${barWidth}" height="10" rx="5"/>
    </clipPath>
  </defs>
  <style>
    .sans { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, sans-serif; }
    .mono { font-family: ui-monospace, SFMono-Regular, 'SF Mono', Menlo, Consolas, monospace; }
  </style>

  <rect x="0.5" y="0.5" width="494" height="194" rx="12" fill="url(#${gradId})" stroke="${t.border}" stroke-width="1"/>
  <rect x="24" y="1" width="140" height="2" rx="1" fill="url(#${accentId})"/>

  <!-- Header -->
  <text x="24" y="34" class="mono" font-size="11.5" font-weight="700" fill="${t.accentSoft}" letter-spacing="1.4">MOST USED LANGUAGES</text>
  <text x="471" y="34" text-anchor="end" class="mono" font-size="10.5" fill="${t.subtitle}">by code volume</text>

  <!-- Stacked progress bar -->
  <g transform="translate(24, 52)">
    <rect x="0" y="0" width="${barWidth}" height="10" rx="5" fill="${t.track}"/>
    <g clip-path="url(#${barClipId})">
      ${barSegments}
    </g>
  </g>

  <!-- 2-column language legend -->
  <g transform="translate(24, 84)">
    ${legendItems}
  </g>
  ${emptyState}
</svg>
`;
}

async function fetchGitHubData(username, token) {
  const query = `
    query ($login: String!) {
      user(login: $login) {
        contributionsCollection {
          totalCommitContributions
          totalPullRequestContributions
          totalIssueContributions
          restrictedContributionsCount
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
          totalCount
          nodes {
            isFork
            stargazerCount
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                  color
                }
              }
            }
          }
        }
      }
    }
  `;

  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'lethanhkha-profile-metrics',
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL API failed: ${response.status} ${response.statusText}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${payload.errors.map((e) => e.message).join('; ')}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user "${username}" not found`);
  }

  const calendarDays = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) =>
    w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount }))
  );

  const streaks = computeStreaks(calendarDays);
  const repos = (user.repositories.nodes || []).map((repo) => ({
    isFork: repo.isFork,
    stars: repo.stargazerCount,
    languages: (repo.languages?.edges || []).map((edge) => ({
      name: edge.node.name,
      color: edge.node.color,
      size: edge.size,
    })),
  }));

  const totalStars = repos.reduce((sum, r) => sum + (r.stars || 0), 0);

  return {
    metrics: {
      username,
      totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
      currentStreak: streaks.currentStreak,
      longestStreak: streaks.longestStreak,
      totalCommits:
        user.contributionsCollection.totalCommitContributions +
        (user.contributionsCollection.restrictedContributionsCount || 0),
      totalPRs: user.contributionsCollection.totalPullRequestContributions,
      totalStars,
      publicRepos: user.repositories.totalCount,
    },
    languages: aggregateLanguages(repos, 6),
  };
}

function getMockData(username) {
  return {
    metrics: {
      username,
      totalContributions: 342,
      currentStreak: 9,
      longestStreak: 24,
      totalCommits: 318,
      totalPRs: 14,
      totalStars: 4,
      publicRepos: 8,
    },
    languages: [
      { name: 'TypeScript', color: '#3178c6', bytes: 2438500, percentage: 79.4 },
      { name: 'Python', color: '#3572A5', bytes: 350270, percentage: 11.4 },
      { name: 'JavaScript', color: '#f1e05a', bytes: 112000, percentage: 3.6 },
      { name: 'CSS', color: '#563d7c', bytes: 86000, percentage: 2.8 },
      { name: 'Java', color: '#b07219', bytes: 52000, percentage: 1.7 },
      { name: 'HTML', color: '#e34c26', bytes: 33000, percentage: 1.1 },
    ],
  };
}

async function main() {
  const isMock = process.argv.includes('--mock');
  const username = process.env.GITHUB_USERNAME || process.env.GITHUB_REPOSITORY_OWNER || 'lethanhkha';
  const token = process.env.PROFILE_STATS_TOKEN || process.env.GITHUB_TOKEN;
  const outDir = path.resolve(process.cwd(), 'dist');

  if (!isMock && !token) {
    throw new Error('Missing GITHUB_TOKEN (or PROFILE_STATS_TOKEN). Pass --mock for local preview.');
  }

  const { metrics, languages } = isMock
    ? getMockData(username)
    : await fetchGitHubData(username, token);

  await mkdir(outDir, { recursive: true });

  await Promise.all([
    writeFile(path.join(outDir, 'stats-dark.svg'), renderStatsSvg(metrics, 'dark'), 'utf8'),
    writeFile(path.join(outDir, 'stats-light.svg'), renderStatsSvg(metrics, 'light'), 'utf8'),
    writeFile(path.join(outDir, 'langs-dark.svg'), renderLanguagesSvg(languages, 'dark'), 'utf8'),
    writeFile(path.join(outDir, 'langs-light.svg'), renderLanguagesSvg(languages, 'light'), 'utf8'),
  ]);

  console.log(`Generated 4 metric SVGs for @${username} in ${outDir} (${isMock ? 'mock' : 'live'} mode)`);
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
