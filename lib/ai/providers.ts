export interface ProviderOption {
  id: string;
  label: string;
}

export const PROVIDER_OPTIONS: ProviderOption[] = [
  { id: "openai", label: "OpenAI" },
  { id: "anthropic", label: "Anthropic" },
  { id: "google", label: "Google Gemini" },
  { id: "xai", label: "xAI" },
  { id: "groq", label: "Groq" },
  { id: "custom", label: "Custom Provider" },
];

export function providerLabel(providerId: string): string {
  return (
    PROVIDER_OPTIONS.find((provider) => provider.id === providerId)?.label ??
    "AI Provider"
  );
}
