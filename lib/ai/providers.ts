export type ProviderMode = "mock" | "live";

export interface ProviderModelOption {
  id: string;
  label: string;
}

export interface ProviderOption {
  id: string;
  label: string;
  mode: ProviderMode;
  description: string;
  models: ProviderModelOption[];
}

export const PROVIDER_OPTIONS: ProviderOption[] = [
  {
    id: "openai",
    label: "OpenAI",
    mode: "mock",
    description: "Mocked adapter, designed to mirror a chat-completions style flow.",
    models: [
      { id: "gpt-4.1", label: "GPT-4.1" },
      { id: "gpt-4o", label: "GPT-4o" },
      { id: "gpt-4o-mini", label: "GPT-4o mini" },
    ],
  },
  {
    id: "anthropic",
    label: "Anthropic",
    mode: "mock",
    description: "Mocked adapter with Claude-style prompt framing.",
    models: [
      { id: "claude-sonnet", label: "Claude Sonnet" },
      { id: "claude-opus", label: "Claude Opus" },
      { id: "claude-haiku", label: "Claude Haiku" },
    ],
  },
  {
    id: "google",
    label: "Google Gemini",
    mode: "mock",
    description: "Mocked adapter for Gemini-oriented routing.",
    models: [
      { id: "gemini-pro", label: "Gemini Pro" },
      { id: "gemini-flash", label: "Gemini Flash" },
    ],
  },
  {
    id: "xai",
    label: "xAI",
    mode: "mock",
    description: "Mocked adapter for Grok-oriented responses.",
    models: [
      { id: "grok-3", label: "Grok 3" },
      { id: "grok-fast", label: "Grok Fast" },
    ],
  },
  {
    id: "groq",
    label: "Groq",
    mode: "mock",
    description: "Mocked adapter for high-speed inference workflows.",
    models: [
      { id: "llama-3.3-70b", label: "Llama 3.3 70B" },
      { id: "mixtral-8x7b", label: "Mixtral 8x7B" },
    ],
  },
  {
    id: "custom",
    label: "Custom Provider",
    mode: "mock",
    description: "Mocked adapter for your own API endpoint.",
    models: [
      { id: "custom-default", label: "Custom Default" },
      { id: "custom-experimental", label: "Custom Experimental" },
    ],
  },
];

export function providerById(providerId: string): ProviderOption | null {
  return PROVIDER_OPTIONS.find((provider) => provider.id === providerId) ?? null;
}

export function providerLabel(providerId: string): string {
  return providerById(providerId)?.label ?? "AI Provider";
}

export function providerMode(providerId: string): ProviderMode {
  return providerById(providerId)?.mode ?? "mock";
}

export function modelsForProvider(providerId: string): ProviderModelOption[] {
  return providerById(providerId)?.models ?? [];
}

export function defaultModelId(providerId: string): string {
  return modelsForProvider(providerId)[0]?.id ?? "custom-default";
}

export function isValidModelForProvider(
  providerId: string,
  modelId: string
): boolean {
  return modelsForProvider(providerId).some((model) => model.id === modelId);
}

export function modelLabel(providerId: string, modelId: string): string {
  return (
    modelsForProvider(providerId).find((model) => model.id === modelId)?.label ??
    "Model"
  );
}
