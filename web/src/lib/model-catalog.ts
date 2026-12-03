import "server-only";
import type { AiProvider } from "./ai-providers";

/** One chat model the user can pick. Prices are USD per 1M tokens, null when unknown. */
export type ModelOption = {
  id: string;
  created: number | null;
  inputPrice: number | null;
  outputPrice: number | null;
  lowCost: boolean;
};

export type ModelList = {
  models: ModelOption[];
  /** The newest low-cost model, or null when prices aren't known. */
  suggested: string | null;
  /** Set when the provider couldn't list models for the key, so OpenRouter's list is shown instead. */
  warning?: string;
};

/** "Low cost": under $1 per 1M input tokens and at most $5 per 1M output tokens. */
const LOW_COST = { input: 1, output: 5 };

type OpenRouterModel = {
  id: string;
  created?: number;
  pricing?: { prompt?: string; completion?: string };
  architecture?: { output_modalities?: string[] };
  supported_parameters?: string[];
};

type CatalogEntry = {
  id: string;
  created: number;
  inputPrice: number | null;
  outputPrice: number | null;
  textOnly: boolean;
  structured: boolean;
};

const CATALOG_TTL_MS = 6 * 60 * 60 * 1000;
let catalogCache: { at: number; entries: CatalogEntry[] } | null = null;

function perMillion(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n * 1_000_000 : null;
}

/**
 * OpenRouter's public model list: the one source with prices and release dates for every major
 * provider. Needs no key. Kept in memory for a few hours; a failed fetch reuses the last copy.
 */
async function catalog(): Promise<CatalogEntry[]> {
  if (catalogCache && Date.now() - catalogCache.at < CATALOG_TTL_MS) return catalogCache.entries;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/models", {
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`OpenRouter answered ${res.status}`);
    const { data } = (await res.json()) as { data: OpenRouterModel[] };
    const entries = data.map((m) => {
      const outputs: string[] = m.architecture?.output_modalities ?? ["text"];
      const params: string[] = m.supported_parameters ?? [];
      return {
        id: String(m.id),
        created: Number(m.created) || 0,
        inputPrice: perMillion(m.pricing?.prompt),
        outputPrice: perMillion(m.pricing?.completion),
        textOnly: outputs.length === 1 && outputs[0] === "text",
        structured: params.includes("structured_outputs") || params.includes("response_format"),
      };
    });
    catalogCache = { at: Date.now(), entries };
    return entries;
  } catch (err) {
    console.error("[models] couldn't load the OpenRouter catalog", err);
    return catalogCache?.entries ?? [];
  }
}

/** Word parts of model IDs that mark a non-chat model (embeddings, speech, images, video…). */
const NOT_CHAT =
  /(^|[-/._])(embed|embedding|whisper|tts|transcribe|realtime|audio|image|imagen|veo|dall|sora|moderation|guard|search|computer|robotics|lyria|aqa|orpheus|playai|live|banana|babbage|davinci|gemma)([-/._]|$)/i;

/** Compares IDs across providers: "claude-haiku-5-5" and "anthropic/claude-haiku-5.5" match. */
function normalize(id: string) {
  return id
    .toLowerCase()
    .replace(/^~/, "")
    .replace(/^models\//, "")
    .replace(/-(\d{4}-\d{2}-\d{2}|\d{8})$/, "")
    .replace(/\./g, "-");
}

const CATALOG_PREFIX: Partial<Record<AiProvider, string>> = {
  openai: "openai/",
  anthropic: "anthropic/",
  google: "google/",
};

/** Finds a provider model's catalog entry. Groq hosts other labs' models, so any lab matches. */
function catalogIndex(provider: AiProvider, entries: CatalogEntry[]) {
  const prefix = CATALOG_PREFIX[provider];
  const index = new Map<string, CatalogEntry>();
  for (const e of entries) {
    if (e.id.includes(":")) continue;
    const id = e.id.replace(/^~/, "");
    if (prefix) {
      if (id.startsWith(prefix)) index.set(normalize(id.slice(prefix.length)), e);
    } else {
      index.set(normalize(id), e);
      index.set(normalize(id.slice(id.indexOf("/") + 1)), e);
    }
  }
  return (id: string) => index.get(normalize(id)) ?? index.get(normalize(id.slice(id.indexOf("/") + 1)));
}

function toOption(id: string, created: number | null, entry: CatalogEntry | undefined): ModelOption {
  const inputPrice = entry?.inputPrice ?? null;
  const outputPrice = entry?.outputPrice ?? null;
  return {
    id,
    created: created ?? entry?.created ?? null,
    inputPrice,
    outputPrice,
    lowCost: inputPrice !== null && outputPrice !== null && inputPrice < LOW_COST.input && outputPrice <= LOW_COST.output,
  };
}

/** Newest first; dated snapshots are dropped when their undated name is listed too. */
function finish(options: ModelOption[], suggestable: (id: string) => boolean): ModelList {
  const ids = new Set(options.map((o) => o.id));
  const models = options
    .filter((o) => {
      const base = o.id.replace(/-(\d{4}-\d{2}-\d{2}|\d{8})$/, "");
      return base === o.id || !ids.has(base);
    })
    .sort((a, b) => (b.created ?? 0) - (a.created ?? 0) || a.id.localeCompare(b.id));
  // Aliases ("…-latest") and previews can change or vanish, and free tiers are rate-limited.
  const suggested =
    models.find(
      (m) => m.lowCost && m.inputPrice! > 0 && suggestable(m.id) && !/latest|preview|exp|^~|^openrouter\//i.test(m.id),
    )?.id ?? null;
  return { models, suggested };
}

type ProviderModel = { id: string; created: number | null };

async function getJson<T>(url: string, headers: Record<string, string>): Promise<T> {
  const res = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json() as Promise<T>;
}

type Listed = { id: string; created?: number; created_at?: string; active?: boolean };

/** The chat models the provider offers this key. */
async function providerModels(provider: AiProvider, apiKey: string): Promise<ProviderModel[]> {
  switch (provider) {
    case "openai": {
      const { data } = await getJson<{ data: Listed[] }>("https://api.openai.com/v1/models", {
        Authorization: `Bearer ${apiKey}`,
      });
      return data.map((m) => ({ id: m.id, created: m.created ?? null }));
    }
    case "anthropic": {
      const { data } = await getJson<{ data: Listed[] }>("https://api.anthropic.com/v1/models?limit=1000", {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      });
      return data.map((m) => ({
        id: m.id,
        created: m.created_at ? Math.floor(Date.parse(m.created_at) / 1000) : null,
      }));
    }
    case "google": {
      const { models } = await getJson<{ models: { name: string; supportedGenerationMethods?: string[] }[] }>(
        "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
        { "x-goog-api-key": apiKey },
      );
      return models
        .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
        .map((m) => ({ id: m.name.replace(/^models\//, ""), created: null }));
    }
    case "groq": {
      const { data } = await getJson<{ data: Listed[] }>("https://api.groq.com/openai/v1/models", {
        Authorization: `Bearer ${apiKey}`,
      });
      return data.filter((m) => m.active !== false).map((m) => ({ id: m.id, created: m.created ?? null }));
    }
    case "openrouter":
      return [];
  }
}

/** The provider's models as named in OpenRouter's catalog, for when there's no key to ask with. */
function catalogModels(provider: AiProvider, entries: CatalogEntry[]): ProviderModel[] {
  if (provider === "openrouter") {
    return entries
      .filter((e) => e.textOnly && e.structured && (!e.id.includes(":") || e.id.endsWith(":free")))
      .map((e) => ({ id: e.id, created: e.created }));
  }
  const prefix = CATALOG_PREFIX[provider];
  if (!prefix) return [];
  return entries
    .filter((e) => e.id.startsWith(prefix) && !e.id.includes(":"))
    .map((e) => {
      const id = e.id.slice(prefix.length);
      // Anthropic writes versions with dashes ("claude-haiku-5-5"), OpenRouter with dots.
      return { id: provider === "anthropic" ? id.replace(/(\d)\.(\d)/g, "$1-$2") : id, created: e.created };
    });
}

/**
 * Chat models for the settings picker, newest first, with prices where OpenRouter knows them.
 * With a key, the list is what the provider offers that key; without one, OpenRouter's list.
 */
export async function listModels(provider: AiProvider, apiKey: string | null): Promise<ModelList> {
  const entries = await catalog();
  const lookup = provider === "openrouter" ? null : catalogIndex(provider, entries);
  const find = (id: string) => (lookup ? lookup(id) : entries.find((e) => e.id === id));

  let source: ProviderModel[] = [];
  let warning: string | undefined;
  if (apiKey && provider !== "openrouter") {
    try {
      source = await providerModels(provider, apiKey);
    } catch (err) {
      console.error(`[models] couldn't list ${provider} models`, err);
      warning = "Couldn't list the models for this key, so this is OpenRouter's list for the provider.";
    }
  }
  if (!source.length) source = catalogModels(provider, entries);

  const options = source
    .filter((m) => !NOT_CHAT.test(m.id))
    .map((m) => ({ model: m, entry: find(m.id) }))
    .filter(({ entry }) => !entry || entry.textOnly)
    .map(({ model, entry }) => toOption(model.id, model.created, entry));
  // OpenRouter carries hundreds of labs; suggest only from the ones this app's defaults come from.
  const suggestable = (id: string) =>
    (find(id)?.structured ?? false) && (provider !== "openrouter" || /^(openai|anthropic|google)\//.test(id));
  const list = finish(options, suggestable);
  return warning ? { ...list, warning } : list;
}
