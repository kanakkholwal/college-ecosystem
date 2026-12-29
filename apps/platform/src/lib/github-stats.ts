import { cached } from "~/lib/cache/memo";
import { appConfig } from "~/project.config";

/** Cumulative stars at the end of `date` (`YYYY-MM-DD`, UTC); one row per day that gained stars. */
export interface StarPoint {
  date: string;
  stars: number;
}

export interface RepoStats {
  repo: string;
  url: string;
  stars: number;
  forks: number;
  /** Null when GitHub didn't answer the contributors call. */
  contributors: number | null;
  /** Null when the repo has too many stars to page through on one refresh. */
  history: StarPoint[] | null;
  generatedAt: string;
}

const TTL = 3600;
// 20 pages x 100 stargazers; past that the history is skipped rather than drawn from a partial list.
const MAX_STAR_PAGES = 20;

function githubToken() {
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: runtime secret, not a build input
  return process.env.GITHUB_TOKEN;
}

function headers(accept = "application/vnd.github+json"): HeadersInit {
  const token = githubToken();
  return {
    Accept: accept,
    "User-Agent": "college-ecosystem-platform",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

/** A GitHub API call with the token read per call (Worker secrets are not reliably set at import). */
export async function githubRequest<T>(path: string, accept?: string) {
  const res = await fetch(`https://api.github.com${path}`, {
    headers: headers(accept),
  });
  if (!res.ok) throw new Error(`GitHub ${path} ${res.status}`);
  return { data: (await res.json()) as T, link: res.headers.get("link") };
}

const isBot = (c: { login?: string; type?: string }) =>
  c.type === "Bot" || Boolean(c.login?.endsWith("[bot]"));

/** People who contributed, bots (dependabot, github-actions) excluded; pages until a short page. */
async function countContributors(repo: string): Promise<number | null> {
  try {
    let people = 0;
    for (let page = 1; page <= 5; page++) {
      const { data } = await githubRequest<{ login?: string; type?: string }[]>(
        `/repos/${repo}/contributors?per_page=100&page=${page}&anon=false`
      );
      people += data.filter((c) => !isBot(c)).length;
      if (data.length < 100) break;
    }
    return people;
  } catch (error) {
    console.error("[github-stats] contributors failed:", error);
    return null;
  }
}

async function starHistory(
  repo: string,
  stars: number
): Promise<StarPoint[] | null> {
  const pages = Math.ceil(stars / 100);
  if (pages === 0) return [];
  // GitHub answers 401 to anonymous stargazer listings.
  if (!githubToken()) return null;
  if (pages > MAX_STAR_PAGES) return null;
  try {
    const results = await Promise.all(
      Array.from({ length: pages }, (_, i) =>
        githubRequest<{ starred_at: string }[]>(
          `/repos/${repo}/stargazers?per_page=100&page=${i + 1}`,
          "application/vnd.github.star+json"
        )
      )
    );
    const days = results
      .flatMap((r) => r.data.map((s) => s.starred_at.slice(0, 10)))
      .sort();
    const points: StarPoint[] = [];
    for (const [i, date] of days.entries()) {
      const last = points.at(-1);
      if (last?.date === date) last.stars = i + 1;
      else points.push({ date, stars: i + 1 });
    }
    return points;
  } catch (error) {
    console.error("[github-stats] stargazers failed:", error);
    return null;
  }
}

async function fetchRepoStats(repo: string): Promise<RepoStats> {
  const { data } = await githubRequest<{
    stargazers_count: number;
    forks_count: number;
    html_url: string;
  }>(`/repos/${repo}`);
  const [contributors, history] = await Promise.all([
    countContributors(repo),
    starHistory(repo, data.stargazers_count),
  ]);
  return {
    repo,
    url: data.html_url,
    stars: data.stargazers_count,
    forks: data.forks_count,
    contributors,
    history,
    generatedAt: new Date().toISOString(),
  };
}

/** Live repo counts and star history, cached for an hour; null when GitHub is down or rate limited. */
export function getRepoStatsCached(
  repo: string = appConfig.githubUri
): Promise<RepoStats | null> {
  return cached(`platform-stats:github:${repo}`, TTL, () =>
    fetchRepoStats(repo)
  );
}

type GithubContributor = {
  login: string;
  type: string;
  avatar_url: string;
  contributions: number;
};

export type RepoContributor = {
  name: string;
  username: string;
  avatar: string;
  contributions: number;
};

/** People who contributed (bots excluded), cached for an hour; empty when GitHub can't be reached. */
export async function getRepoContributors(
  repoUri: string = appConfig.githubUri
): Promise<RepoContributor[]> {
  const list = await cached(
    `github:contributors:${repoUri}`,
    3600,
    async () => {
      const { data } = await githubRequest<GithubContributor[]>(
        `/repos/${repoUri}/contributors?per_page=100`
      );
      return data
        .filter((c) => c.type !== "Bot" && !c.login.endsWith("[bot]"))
        .map((c) => ({
          name: c.login,
          username: c.login,
          avatar: c.avatar_url,
          contributions: c.contributions,
        }));
    }
  );
  return list ?? [];
}
