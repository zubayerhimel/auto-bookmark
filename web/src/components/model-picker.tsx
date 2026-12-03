"use client";

import { ChevronsUpDownIcon, SparklesIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { FieldDescription } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Spinner } from "@/components/ui/spinner";
import { listModelsAction } from "@/lib/actions";
import { PROVIDERS, type AiProvider } from "@/lib/ai-providers";
import type { ModelList, ModelOption } from "@/lib/model-catalog";

function price(n: number) {
  if (n === 0) return "free";
  return `$${n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
}

function priceLabel(m: ModelOption | undefined) {
  if (!m || m.inputPrice === null || m.outputPrice === null) return null;
  if (m.inputPrice === 0 && m.outputPrice === 0) return "free";
  return `${price(m.inputPrice)} / ${price(m.outputPrice)}`;
}

function ModelRow({ model }: { model: ModelOption }) {
  const label = priceLabel(model);
  return (
    <>
      <span className="min-w-0 truncate font-mono">{model.id}</span>
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {model.lowCost ? <Badge variant="secondary">Low cost</Badge> : null}
        {label ? <span className="text-xs text-muted-foreground tabular-nums">{label}</span> : null}
      </span>
    </>
  );
}

/**
 * Picks the chat model: the provider's default, one the provider lists, or any ID typed in.
 * Submits as the `model` form field, empty for the default.
 */
export function ModelPicker({
  provider,
  apiKey,
  defaultValue,
  keepsKey,
}: {
  provider: AiProvider;
  /** The key typed in the form (once the field loses focus), used to list that key's models. */
  apiKey: string;
  defaultValue: string;
  keepsKey: boolean;
}) {
  const info = PROVIDERS[provider];
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const requestKey = `${provider}\n${apiKey}`;
  const [result, setResult] = useState<{ key: string; list: ModelList } | null>(null);
  const loading = result?.key !== requestKey;
  const list = result?.list;

  useEffect(() => {
    let cancelled = false;
    listModelsAction(provider, apiKey || undefined)
      .then((list) => !cancelled && setResult({ key: requestKey, list }))
      .catch(() => !cancelled && setResult({ key: requestKey, list: { models: [], suggested: null } }));
    return () => {
      cancelled = true;
    };
  }, [provider, apiKey, requestKey]);

  const find = (id: string) => list?.models.find((m) => m.id === id);
  const suggested = list?.suggested ? find(list.suggested) : undefined;
  const current = value ? find(value) : find(info.defaultModel);
  const typed = search.trim();
  const choose = (id: string) => {
    setValue(id);
    setSearch("");
    setOpen(false);
  };

  return (
    <>
      <input type="hidden" name="model" value={value} />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id="ai-model"
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="w-full justify-between bg-card font-mono font-normal"
          >
            <span className="truncate">{value || `Default (${info.defaultModel})`}</span>
            <ChevronsUpDownIcon data-icon="inline-end" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-80 p-0">
          <Command>
            <CommandInput value={search} onValueChange={setSearch} placeholder="Search or type a model ID" />
            <CommandList>
              <CommandEmpty>{loading ? "Loading models…" : "No models match."}</CommandEmpty>
              <CommandGroup>
                <CommandItem value={`default ${info.defaultModel}`} data-checked={!value} onSelect={() => choose("")}>
                  <span className="truncate">
                    Default <span className="font-mono text-muted-foreground">({info.defaultModel})</span>
                  </span>
                </CommandItem>
                {typed && !find(typed) && typed !== value ? (
                  <CommandItem value={`custom ${typed}`} forceMount onSelect={() => choose(typed)}>
                    <span className="truncate">
                      Use <span className="font-mono">{typed}</span>
                    </span>
                  </CommandItem>
                ) : null}
              </CommandGroup>
              {suggested ? (
                <CommandGroup heading="Newest low-cost">
                  <CommandItem
                    value={`suggested ${suggested.id}`}
                    data-checked={value === suggested.id}
                    onSelect={() => choose(suggested.id)}
                  >
                    <ModelRow model={suggested} />
                  </CommandItem>
                </CommandGroup>
              ) : null}
              {loading ? (
                <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground">
                  <Spinner />
                  Loading models…
                </div>
              ) : list?.models.length ? (
                <CommandGroup heading="All models, newest first">
                  {list.models.map((m) => (
                    <CommandItem key={m.id} value={m.id} data-checked={value === m.id} onSelect={() => choose(m.id)}>
                      <ModelRow model={m} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              ) : (
                <p className="px-2 py-3 text-sm text-muted-foreground">
                  Add your {info.name} key to list its models, or type a model ID above.
                </p>
              )}
            </CommandList>
            <p className="border-t px-3 py-2 text-xs text-muted-foreground">
              Prices per 1M input / output tokens, from OpenRouter. &ldquo;Low cost&rdquo; is under $1 in and $5 out.
            </p>
          </Command>
        </PopoverContent>
      </Popover>
      <FieldDescription>
        {value ? "Runs every summary, filing and answer." : `Default: ${info.defaultModel}.`}
        {priceLabel(current) ? ` ${priceLabel(current)} per 1M tokens.` : null}
        {keepsKey ? " To change only the model, leave the key blank." : null}
      </FieldDescription>
      {list?.warning ? <FieldDescription>{list.warning}</FieldDescription> : null}
      {suggested && value !== suggested.id ? (
        <FieldDescription className="flex flex-wrap items-center gap-x-1.5">
          <SparklesIcon className="size-3.5" aria-hidden />
          Newest low-cost model:
          <Button
            type="button"
            variant="link"
            className="h-auto p-0 font-mono"
            onClick={() => setValue(suggested.id)}
          >
            {suggested.id}
          </Button>
          ({priceLabel(suggested)} per 1M tokens)
        </FieldDescription>
      ) : null}
    </>
  );
}
