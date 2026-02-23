export interface VoiceProfile {
  id: string;
  label: string;
  instructions: string;
}

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    id: "candid-builder",
    label: "Candid Builder",
    instructions:
      "Write in a direct, personal voice. Admit uncertainty when needed. Prioritize concrete examples over abstract claims.",
  },
  {
    id: "sharp-analyst",
    label: "Sharp Analyst",
    instructions:
      "Use concise, high-signal prose. Lead with a clear thesis, then support it with practical reasoning and specific tradeoffs.",
  },
  {
    id: "playful-honest",
    label: "Playful + Honest",
    instructions:
      "Keep tone conversational with light humor. Avoid performative hype. Keep every paragraph grounded in a real point.",
  },
  {
    id: "story-first",
    label: "Story First",
    instructions:
      "Open with a vivid moment or tension point. Maintain narrative momentum. End sections with a concrete takeaway.",
  },
];

export function voiceProfileById(profileId: string): VoiceProfile | null {
  return VOICE_PROFILES.find((profile) => profile.id === profileId) ?? null;
}

export function defaultVoiceProfileId(): string {
  return VOICE_PROFILES[0]?.id ?? "candid-builder";
}
