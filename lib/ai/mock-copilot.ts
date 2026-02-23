import {
  PROVIDER_OPTIONS,
  modelLabel,
  providerById,
  providerLabel,
  providerMode,
  type ProviderOption,
} from "@/lib/ai/providers";

export type CopilotMode = "Strengthen Hook" | "Stress-Test Idea" | "Tighten Voice";

export interface CopilotRequest {
  providerId: string;
  modelId: string;
  mode: CopilotMode;
  prompt: string;
  title: string;
  content: string;
  styleGuardrails: string;
}

export interface CopilotResponse {
  revised: string;
  note: string;
  providerId: string;
  providerLabel: string;
  modelId: string;
  modelLabel: string;
  isMock: boolean;
}

interface CopilotAdapter {
  providerId: string;
  run: (input: CopilotRequest) => CopilotResponse;
}

function summarize(value: string, maxLength = 180): string {
  if (value.length <= maxLength) {
    return value;
  }

  return `${value.slice(0, maxLength).trimEnd()}...`;
}

function firstNonEmptyLine(value: string): string {
  const line = value
    .split("\n")
    .map((entry) => entry.trim())
    .find(Boolean);
  return line || "";
}

function providerHook(providerId: string): string {
  const hooks: Record<string, string> = {
    openai: "What if your real writing bottleneck is workflow, not ideas?",
    anthropic:
      "Most unfinished drafts are not failures of thought, but failures of process.",
    google:
      "I had no shortage of ideas; I had a system problem I could finally measure.",
    xai: "Hot take: the blank page was never my problem. My workflow was.",
    groq: "Fast truth: I wasn't blocked by ideas, I was blocked by friction.",
    custom:
      "I stopped waiting for perfect conditions and built a repeatable writing loop.",
  };

  return hooks[providerId] ?? hooks.custom;
}

function providerStress(providerId: string): string {
  const lines: Record<string, string> = {
    openai:
      "Counterpoint to address directly: using AI can flatten voice if you skip editing. The fix is strict human revision.",
    anthropic:
      "Counterpoint to address directly: transparency matters because trust is part of the work, not an afterthought.",
    google:
      "Counterpoint to address directly: speed gains are meaningless unless quality and fact checks keep pace.",
    xai:
      "Counterpoint to address directly: if this feels like cheating, ask whether private drafts gathering dust were better.",
    groq:
      "Counterpoint to address directly: output volume rises fast, so standards have to rise faster.",
    custom:
      "Counterpoint to address directly: assistance is useful only if the final argument still sounds like you.",
  };

  return lines[providerId] ?? lines.custom;
}

function runMockTransform(input: CopilotRequest): { revised: string; note: string } {
  const cleaned = input.content.trim();
  const opening = firstNonEmptyLine(cleaned);

  if (input.mode === "Strengthen Hook") {
    const revised = `${providerHook(input.providerId)}\n\n${cleaned}`;
    const note = `[Mock ${providerLabel(
      input.providerId
    )}] Hook strengthened while preserving your opener: "${summarize(
      opening,
      90
    )}"`;
    return { revised, note };
  }

  if (input.mode === "Stress-Test Idea") {
    const revised = `${cleaned}\n\n${providerStress(input.providerId)}`;
    const note = `[Mock ${providerLabel(
      input.providerId
    )}] Added a targeted counterargument section to pre-handle criticism.`;
    return { revised, note };
  }

  const tightened = cleaned
    .replace(/\bvery\b/gi, "")
    .replace(/\breally\b/gi, "")
    .replace(/\bjust\b/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const guardrails = summarize(
    input.styleGuardrails || input.prompt || input.title,
    70
  );
  const note = `[Mock ${providerLabel(
    input.providerId
  )}] Tightened filler words and spacing with guardrails: "${guardrails}"`;

  return { revised: tightened, note };
}

function createMockAdapter(provider: ProviderOption): CopilotAdapter {
  return {
    providerId: provider.id,
    run: (input: CopilotRequest) => {
      const output = runMockTransform(input);
      return {
        ...output,
        providerId: provider.id,
        providerLabel: provider.label,
        modelId: input.modelId,
        modelLabel: modelLabel(provider.id, input.modelId),
        isMock: providerMode(provider.id) === "mock",
      };
    },
  };
}

const ADAPTERS = Object.fromEntries(
  PROVIDER_OPTIONS.map((provider) => [provider.id, createMockAdapter(provider)])
) as Record<string, CopilotAdapter>;

export function hasCopilotAdapter(providerId: string): boolean {
  return Boolean(ADAPTERS[providerId]);
}

export function resolveCopilotAdapter(providerId: string): CopilotAdapter {
  const provider = providerById(providerId);
  if (provider && ADAPTERS[provider.id]) {
    return ADAPTERS[provider.id];
  }

  return ADAPTERS.custom;
}

export function runMockCopilot(input: CopilotRequest): CopilotResponse {
  const adapter = resolveCopilotAdapter(input.providerId);
  return adapter.run({
    ...input,
    providerId: adapter.providerId,
  });
}
