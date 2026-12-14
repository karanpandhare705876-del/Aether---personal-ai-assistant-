import { getDecryptedSecret, getIntegrationRecord } from "./integrationsVault.ts";

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  source:
    | "Wikipedia"
    | "Hacker News"
    | "Stack Overflow"
    | "GitHub"
    | "Tavily"
    | "Brave"
    | "Web";
}

export interface LiveSearchResponse {
  query: string;
  results: WebSearchResult[];
  errors: string[];
  conflictNotes: string[];
  cacheHit: boolean;
  fetchedAt: number;
}

interface CacheEntry {
  expiresAt: number;
  response: Omit<LiveSearchResponse, "cacheHit">;
}

const SEARCH_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 80;
const searchCache = new Map<string, CacheEntry>();

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 4500,
  externalSignal?: AbortSignal
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onExternalAbort, { once: true });
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        "User-Agent": "AETHER-Assistant/3.0",
        Accept: "application/json",
        ...(init.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

async function searchWikipedia(query: string, signal?: AbortSignal): Promise<WebSearchResult[]> {
  const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
    query
  )}&srlimit=4&utf8=&format=json`;
  const resp = await fetchWithTimeout(url, {}, 4500, signal);
  if (!resp.ok) throw new Error(`Wikipedia HTTP ${resp.status}`);
  const data = (await resp.json()) as {
    query?: {
      search?: Array<{ title: string; snippet: string; pageid: number }>;
    };
  };
  return (data.query?.search ?? []).map((item) => ({
    title: `${item.title} — Wikipedia`,
    url: `https://en.wikipedia.org/wiki/${encodeURIComponent(
      item.title.replace(/\s+/g, "_")
    )}`,
    snippet: stripHtmlTags(item.snippet),
    source: "Wikipedia",
  }));
}

async function searchHackerNews(query: string, signal?: AbortSignal): Promise<WebSearchResult[]> {
  const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
    query
  )}&hitsPerPage=4&tags=story`;
  const resp = await fetchWithTimeout(url, {}, 4500, signal);
  if (!resp.ok) throw new Error(`Hacker News HTTP ${resp.status}`);
  const data = (await resp.json()) as {
    hits?: Array<{
      title?: string;
      url?: string;
      objectID: string;
      points?: number;
      num_comments?: number;
    }>;
  };
  return (data.hits ?? [])
    .filter((h) => h.title)
    .map((h) => ({
      title: h.title!,
      url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
      snippet: `Community discussion · ${h.points ?? 0} points · ${
        h.num_comments ?? 0
      } comments`,
      source: "Hacker News",
    }));
}

async function searchStackOverflow(query: string, signal?: AbortSignal): Promise<WebSearchResult[]> {
  const url = `https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&q=${encodeURIComponent(
    query
  )}&site=stackoverflow&pagesize=3`;
  const resp = await fetchWithTimeout(url, {}, 4500, signal);
  if (!resp.ok) throw new Error(`Stack Overflow HTTP ${resp.status}`);
  const data = (await resp.json()) as {
    items?: Array<{
      title?: string;
      link?: string;
      is_answered?: boolean;
      score?: number;
      tags?: string[];
    }>;
  };
  return (data.items ?? [])
    .filter((i) => i.title && i.link)
    .map((i) => ({
      title: stripHtmlTags(i.title!),
      url: i.link!,
      snippet: `${i.is_answered ? "Answered" : "Question"} · Score ${
        i.score ?? 0
      } · Tags: ${(i.tags ?? []).slice(0, 4).join(", ")}`,
      source: "Stack Overflow",
    }));
}

async function searchGitHubRepos(query: string, signal?: AbortSignal): Promise<WebSearchResult[]> {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(
    query
  )}&sort=stars&per_page=3`;
  const resp = await fetchWithTimeout(url, {}, 4500, signal);
  if (!resp.ok) throw new Error(`GitHub HTTP ${resp.status}`);
  const data = (await resp.json()) as {
    items?: Array<{
      full_name?: string;
      html_url?: string;
      description?: string;
      stargazers_count?: number;
      language?: string;
    }>;
  };
  return (data.items ?? [])
    .filter((r) => r.full_name && r.html_url)
    .map((r) => ({
      title: `${r.full_name} (GitHub)`,
      url: r.html_url!,
      snippet: `${r.description || "Repository"} · ${
        r.language || "Code"
      } · ${(r.stargazers_count ?? 0).toLocaleString()} stars`,
      source: "GitHub",
    }));
}

async function searchDuckDuckGo(query: string, signal?: AbortSignal): Promise<WebSearchResult[]> {
  const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(
    query
  )}&format=json&no_html=1&skip_disambig=1`;
  const resp = await fetchWithTimeout(url, {}, 4500, signal);
  if (!resp.ok) throw new Error(`DuckDuckGo HTTP ${resp.status}`);
  const data = (await resp.json()) as {
    Heading?: string;
    AbstractText?: string;
    AbstractURL?: string;
    AbstractSource?: string;
    RelatedTopics?: Array<{
      Text?: string;
      FirstURL?: string;
    }>;
  };
  const out: WebSearchResult[] = [];
  if (data.AbstractURL && (data.AbstractText || data.Heading)) {
    out.push({
      title: data.Heading || data.AbstractSource || "Reference",
      url: data.AbstractURL,
      snippet: data.AbstractText || data.Heading || "",
      source: "Web",
    });
  }
  for (const topic of data.RelatedTopics ?? []) {
    if (topic.FirstURL && topic.Text && out.length < 4) {
      out.push({
        title: topic.Text.split(" - ")[0]?.slice(0, 80) || "Web Result",
        url: topic.FirstURL,
        snippet: topic.Text,
        source: "Web",
      });
    }
  }
  return out;
}

async function searchConnectedTavily(query: string, signal?: AbortSignal): Promise<WebSearchResult[]> {
  const rec = getIntegrationRecord("tavily_search");
  const secret = getDecryptedSecret("tavily_search");
  if (!rec?.enabled || !rec.permissions.readData || !secret?.apiKey) return [];
  const resp = await fetchWithTimeout(
    "https://api.tavily.com/search",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: secret.apiKey,
        query,
        max_results: 5,
      }),
    },
    5000,
    signal
  );
  if (!resp.ok) throw new Error(`Tavily HTTP ${resp.status}`);
  const data = (await resp.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string }>;
  };
  return (data.results ?? [])
    .filter((r) => r.title && r.url)
    .map((r) => ({
      title: r.title!,
      url: r.url!,
      snippet: (r.content ?? "").slice(0, 260),
      source: "Tavily",
    }));
}

async function searchConnectedBrave(query: string, signal?: AbortSignal): Promise<WebSearchResult[]> {
  const rec = getIntegrationRecord("brave_search");
  const secret = getDecryptedSecret("brave_search");
  if (!rec?.enabled || !rec.permissions.readData || !secret?.apiKey) return [];
  const resp = await fetchWithTimeout(
    `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=5`,
    { headers: { "X-Subscription-Token": secret.apiKey } },
    5000,
    signal
  );
  if (!resp.ok) throw new Error(`Brave Search HTTP ${resp.status}`);
  const data = (await resp.json()) as {
    web?: { results?: Array<{ title?: string; url?: string; description?: string }> };
  };
  return (data.web?.results ?? [])
    .filter((r) => r.title && r.url)
    .map((r) => ({
      title: r.title!,
      url: r.url!,
      snippet: (r.description ?? "").slice(0, 260),
      source: "Brave",
    }));
}

function detectSourceConflicts(results: WebSearchResult[]): string[] {
  const notes: string[] = [];
  const yearMentions = new Map<string, number>();
  for (const r of results) {
    const years = r.snippet.match(/\b(202[0-9])\b/g) ?? [];
    for (const y of years) {
      yearMentions.set(y, (yearMentions.get(y) ?? 0) + 1);
    }
  }
  if (yearMentions.size >= 3) {
    notes.push(
      `Sources reference multiple timelines (${[...yearMentions.keys()].sort().join(", ")}); verify dates on cited links.`
    );
  }
  return notes;
}

export async function performLiveWebSearch(
  rawQuery: string,
  signal?: AbortSignal
): Promise<LiveSearchResponse> {
  const query = rawQuery.trim();
  if (!query) {
    return {
      query: "",
      results: [],
      errors: ["Search query cannot be empty."],
      conflictNotes: [],
      cacheHit: false,
      fetchedAt: Date.now(),
    };
  }

  const cacheKey = query.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ...cached.response,
      cacheHit: true,
    };
  }

  const providers: Array<Promise<WebSearchResult[]>> = [
    searchConnectedTavily(query, signal),
    searchConnectedBrave(query, signal),
    searchDuckDuckGo(query, signal),
    searchWikipedia(query, signal),
    searchHackerNews(query, signal),
    searchStackOverflow(query, signal),
    searchGitHubRepos(query, signal),
  ];

  const settled = await Promise.allSettled(providers);

  const combined: WebSearchResult[] = [];
  const errors: string[] = [];
  const seenUrls = new Set<string>();

  for (const outcome of settled) {
    if (outcome.status === "fulfilled") {
      for (const item of outcome.value) {
        if (!seenUrls.has(item.url) && /^https?:\/\//i.test(item.url)) {
          seenUrls.add(item.url);
          combined.push(item);
        }
      }
    } else {
      errors.push(
        outcome.reason instanceof Error
          ? outcome.reason.message
          : "Search provider unavailable"
      );
    }
  }

  const limited = combined.slice(0, 10);
  const conflictNotes = detectSourceConflicts(limited);
  const response: Omit<LiveSearchResponse, "cacheHit"> = {
    query,
    results: limited,
    errors,
    conflictNotes,
    fetchedAt: Date.now(),
  };

  if (limited.length > 0) {
    if (searchCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = searchCache.keys().next().value;
      if (oldestKey) searchCache.delete(oldestKey);
    }
    searchCache.set(cacheKey, {
      expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
      response,
    });
  }

  return {
    ...response,
    cacheHit: false,
  };
}
