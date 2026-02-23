"use client";

import { useEffect, useMemo, useState } from "react";
import type { CopilotMode, CopilotResponse } from "@/lib/ai/mock-copilot";
import {
  PROVIDER_OPTIONS,
  defaultModelId,
  isValidModelForProvider,
  modelLabel,
  modelsForProvider,
  providerById,
  providerLabel,
  providerMode,
} from "@/lib/ai/providers";
import {
  VOICE_PROFILES,
  defaultVoiceProfileId,
  voiceProfileById,
} from "@/lib/writing/voice-profiles";

type IdeaKind = "Tweet" | "Long Post" | "Short Story";

interface Idea {
  id: string;
  kind: IdeaKind;
  title: string;
  notes: string;
  createdAt: number;
}

interface Snapshot {
  id: string;
  createdAt: number;
  label: string;
  content: string;
}

interface LogEntry {
  id: string;
  timestamp: number;
  message: string;
}

interface StudioState {
  providerId: string;
  modelId: string;
  voiceProfileId: string;
  activeIdeaId: string | null;
  ideas: Idea[];
  draftTitle: string;
  draftIntent: string;
  draftContent: string;
  styleGuardrails: string;
  brainstorm: string;
  copilotPrompt: string;
  copilotMode: CopilotMode;
  copilotOutput: string;
  snapshots: Snapshot[];
  selectedSnapshotId: string | null;
  transparencyLog: LogEntry[];
}

const STORAGE_KEY = "writer-studio-v1";

const INITIAL_STATE: StudioState = {
  providerId: "openai",
  modelId: defaultModelId("openai"),
  voiceProfileId: defaultVoiceProfileId(),
  activeIdeaId: null,
  ideas: [
    {
      id: "idea-starter-1",
      kind: "Long Post",
      title: "The honest case for using AI to write",
      notes:
        "Frame this as discipline infrastructure, not shortcut culture. Show why output published with editing is better than perfect drafts never written.",
      createdAt: Date.now() - 1000 * 60 * 60 * 24,
    },
    {
      id: "idea-starter-2",
      kind: "Tweet",
      title: "GLP-1 analogy for AI writing",
      notes:
        "Make the analogy crisp and funny, but preempt the obvious criticism with one sentence about ownership and disclosure.",
      createdAt: Date.now() - 1000 * 60 * 60 * 8,
    },
  ],
  draftTitle: "Why AI Is My Writing Gym, Not My Ghostwriter",
  draftIntent:
    "Publish a transparent, honest post about using AI to finally ship the ideas I kept delaying.",
  draftContent:
    "I have had writing ideas for years, including short stories and essays, and I still did not publish them. The issue was not a shortage of ideas. The issue was friction: blank-page dread, clunky revision loops, and no clear system to move from draft to publish.\n\nI am now treating AI as infrastructure. Not as a replacement for judgment. Not as a disguise. I want a loop where my voice gets sharper because I can draft, test, and revise quickly enough to stay in motion.\n\nMy rule is simple: I own the argument, I verify the facts, and I disclose the assistance. The model helps me explore and iterate, but I decide what survives.",
  styleGuardrails:
    "Voice: direct, self-aware, slightly humorous. Avoid cliches and inflated corporate phrasing.",
  brainstorm:
    "Angles to explore:\n- Why accountability beats private drafting\n- What prompts preserve voice best\n- The ethics of transparency\n- A short section on what AI still gets wrong",
  copilotPrompt:
    "Help me make the opening more punchy without sounding fake.",
  copilotMode: "Strengthen Hook",
  copilotOutput:
    "Copilot notes will appear here after each revision pass. You can keep this pane focused while editing in the main draft.",
  snapshots: [],
  selectedSnapshotId: null,
  transparencyLog: [],
};

function createId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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

function splitIntoChunks(value: string, chunkSize: number): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > chunkSize && current) {
      chunks.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }

  if (current) {
    chunks.push(current);
  }

  return chunks;
}

function buildTweet(title: string, content: string): string {
  const core = `${title}: ${firstNonEmptyLine(content)}`.replace(/\s+/g, " ");
  if (core.length <= 280) {
    return core;
  }

  return `${core.slice(0, 277).trimEnd()}...`;
}

function buildThread(title: string, content: string): string[] {
  const prepared = `${title}\n\n${content}`.replace(/\s+/g, " ").trim();
  const chunks = splitIntoChunks(prepared, 250).slice(0, 8);
  return chunks.map((chunk, index) => `${index + 1}/${chunks.length} ${chunk}`);
}

function buildNewsletterFormat(title: string, content: string): string {
  const firstParagraph = content.split("\n").find((entry) => entry.trim()) || "";
  return `Title: ${title}\n\nDeck: A transparent look at building a repeatable writing system with AI support.\n\nLead: ${firstParagraph}\n\nBody:\n${content}`;
}

export default function Home() {
  const [state, setState] = useState<StudioState>(INITIAL_STATE);
  const [hydrated, setHydrated] = useState(false);
  const [newIdeaTitle, setNewIdeaTitle] = useState("");
  const [newIdeaNotes, setNewIdeaNotes] = useState("");
  const [newIdeaKind, setNewIdeaKind] = useState<IdeaKind>("Long Post");
  const [copiedLabel, setCopiedLabel] = useState("");
  const [copilotBusy, setCopilotBusy] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StudioState>;
        const hydratedProviderId =
          typeof parsed.providerId === "string" && providerById(parsed.providerId)
            ? parsed.providerId
            : INITIAL_STATE.providerId;
        const hydratedModelId =
          typeof parsed.modelId === "string" &&
          isValidModelForProvider(hydratedProviderId, parsed.modelId)
            ? parsed.modelId
            : defaultModelId(hydratedProviderId);
        const hydratedVoiceProfileId =
          typeof parsed.voiceProfileId === "string" &&
          voiceProfileById(parsed.voiceProfileId)
            ? parsed.voiceProfileId
            : defaultVoiceProfileId();

        setState((previous) => ({
          ...previous,
          ...parsed,
          providerId: hydratedProviderId,
          modelId: hydratedModelId,
          voiceProfileId: hydratedVoiceProfileId,
          ideas: parsed.ideas?.length ? parsed.ideas : previous.ideas,
        }));
      }
    } catch {
      // Ignore malformed local data and continue with defaults.
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) {
      return;
    }

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, hydrated]);

  const activeIdea = useMemo(
    () => state.ideas.find((idea) => idea.id === state.activeIdeaId) ?? null,
    [state.activeIdeaId, state.ideas]
  );

  const selectedSnapshot = useMemo(
    () =>
      state.snapshots.find((snapshot) => snapshot.id === state.selectedSnapshotId) ??
      null,
    [state.selectedSnapshotId, state.snapshots]
  );

  const selectedProvider = useMemo(
    () => providerById(state.providerId),
    [state.providerId]
  );

  const selectedVoiceProfile = useMemo(
    () => voiceProfileById(state.voiceProfileId),
    [state.voiceProfileId]
  );

  const availableModels = useMemo(
    () => modelsForProvider(state.providerId),
    [state.providerId]
  );

  const adapterMode = useMemo(
    () => providerMode(state.providerId),
    [state.providerId]
  );

  const wordCount = useMemo(() => {
    return state.draftContent.trim().split(/\s+/).filter(Boolean).length;
  }, [state.draftContent]);

  const tweetDraft = useMemo(
    () => buildTweet(state.draftTitle, state.draftContent),
    [state.draftContent, state.draftTitle]
  );

  const threadDraft = useMemo(
    () => buildThread(state.draftTitle, state.draftContent),
    [state.draftContent, state.draftTitle]
  );

  const newsletterDraft = useMemo(
    () => buildNewsletterFormat(state.draftTitle, state.draftContent),
    [state.draftContent, state.draftTitle]
  );

  const pushLog = (message: string) => {
    const entry: LogEntry = {
      id: createId("log"),
      timestamp: Date.now(),
      message,
    };

    setState((previous) => ({
      ...previous,
      transparencyLog: [entry, ...previous.transparencyLog].slice(0, 20),
    }));
  };

  const handleAddIdea = () => {
    if (!newIdeaTitle.trim()) {
      return;
    }

    const idea: Idea = {
      id: createId("idea"),
      kind: newIdeaKind,
      title: newIdeaTitle.trim(),
      notes: newIdeaNotes.trim(),
      createdAt: Date.now(),
    };

    setState((previous) => ({
      ...previous,
      ideas: [idea, ...previous.ideas],
    }));
    setNewIdeaTitle("");
    setNewIdeaNotes("");
    setNewIdeaKind("Long Post");
    pushLog(`Saved new ${idea.kind.toLowerCase()} idea: "${idea.title}"`);
  };

  const handleLoadIdea = (idea: Idea) => {
    setState((previous) => ({
      ...previous,
      activeIdeaId: idea.id,
      draftTitle: idea.title,
      draftIntent:
        previous.draftIntent ||
        "Turn this idea into a publish-ready first draft today.",
      draftContent: idea.notes
        ? `${idea.notes}\n\nStart by telling the reader why this matters now.`
        : previous.draftContent,
    }));
    pushLog(`Loaded idea into draft studio: "${idea.title}"`);
  };

  const handleApplyVoiceProfile = () => {
    const profile = voiceProfileById(state.voiceProfileId);
    if (!profile) {
      return;
    }

    const profileLine = `Voice profile (${profile.label}): ${profile.instructions}`;
    if (state.styleGuardrails.includes(profileLine)) {
      pushLog(`Voice profile ${profile.label} already present in guardrails.`);
      return;
    }

    setState((previous) => ({
      ...previous,
      styleGuardrails: previous.styleGuardrails
        ? `${profileLine}\n${previous.styleGuardrails}`
        : profileLine,
    }));
    pushLog(`Applied voice profile: ${profile.label}.`);
  };

  const handleCopilotPass = async () => {
    if (copilotBusy) {
      return;
    }

    setCopilotBusy(true);
    const profileInstructions = selectedVoiceProfile
      ? `Voice profile (${selectedVoiceProfile.label}): ${selectedVoiceProfile.instructions}`
      : "";
    const effectiveGuardrails = [profileInstructions, state.styleGuardrails]
      .filter((entry) => entry.trim().length > 0)
      .join("\n");

    try {
      const response = await fetch("/api/copilot", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          providerId: state.providerId,
          modelId: state.modelId,
          mode: state.copilotMode,
          prompt: state.copilotPrompt,
          title: state.draftTitle,
          content: state.draftContent,
          styleGuardrails: effectiveGuardrails,
        }),
      });

      if (!response.ok) {
        throw new Error("Copilot request failed.");
      }

      const payload = (await response.json()) as CopilotResponse;
      setState((previous) => ({
        ...previous,
        draftContent: payload.revised,
        copilotOutput: payload.note,
      }));

      const modeLabel = payload.isMock ? "mock" : "live";
      const profileLabel = selectedVoiceProfile?.label ?? "No profile";
      pushLog(
        `${state.copilotMode} pass ran (${modeLabel}) with ${payload.providerLabel} / ${payload.modelLabel} using "${profileLabel}".`
      );
    } catch {
      setState((previous) => ({
        ...previous,
        copilotOutput:
          "Copilot request failed. The mock API route may be unavailable.",
      }));
      pushLog(
        `Copilot call failed for ${providerLabel(state.providerId)} / ${modelLabel(
          state.providerId,
          state.modelId
        )}.`
      );
    } finally {
      setCopilotBusy(false);
    }
  };

  const handleSaveSnapshot = () => {
    const snapshot: Snapshot = {
      id: createId("snap"),
      createdAt: Date.now(),
      label: state.draftTitle || "Untitled draft",
      content: state.draftContent,
    };

    setState((previous) => ({
      ...previous,
      snapshots: [snapshot, ...previous.snapshots],
      selectedSnapshotId: snapshot.id,
    }));
    pushLog(`Saved snapshot (${snapshot.label}).`);
  };

  const handleRestoreSnapshot = (snapshot: Snapshot) => {
    setState((previous) => ({
      ...previous,
      draftContent: snapshot.content,
      selectedSnapshotId: snapshot.id,
    }));
    pushLog(`Restored snapshot from ${formatDate(snapshot.createdAt)}.`);
  };

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedLabel(label);
      setTimeout(() => setCopiedLabel(""), 1400);
    } catch {
      setCopiedLabel("Clipboard blocked");
      setTimeout(() => setCopiedLabel(""), 1400);
    }
  };

  return (
    <main className="studio-shell text-[var(--ink)]">
      <section className="panel panel-strong enter-rise px-5 py-4 md:px-7 md:py-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <p className="kicker">Writer Studio</p>
            <h1 className="editor-font mt-1 text-3xl leading-[1.1] font-semibold tracking-tight md:text-5xl">
              From idea pile to publish-ready writing, without friction.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--ink-muted)] md:text-base">
              Build in public with AI assistance while keeping ownership of voice,
              judgment, and facts.
            </p>
          </div>
          <div className="grid min-w-[220px] gap-2 text-sm">
            <span className="chip">Words in draft: {wordCount}</span>
            <span className="chip">Snapshots: {state.snapshots.length}</span>
            <span className="chip">Current idea: {activeIdea?.kind ?? "None"}</span>
            <span className="chip">
              Voice profile: {selectedVoiceProfile?.label ?? "None"}
            </span>
          </div>
        </div>
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_360px]">
        <aside className="panel enter-rise p-4 md:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="section-title">Idea Inbox</h2>
            <span className="chip">{state.ideas.length} saved</span>
          </div>

          <div className="mt-4 space-y-2">
            <select
              className="select text-sm"
              value={newIdeaKind}
              onChange={(event) => setNewIdeaKind(event.target.value as IdeaKind)}
            >
              <option>Tweet</option>
              <option>Long Post</option>
              <option>Short Story</option>
            </select>
            <input
              className="input text-sm"
              placeholder="Idea title"
              value={newIdeaTitle}
              onChange={(event) => setNewIdeaTitle(event.target.value)}
            />
            <textarea
              className="textarea min-h-20 text-sm"
              placeholder="Rough notes"
              value={newIdeaNotes}
              onChange={(event) => setNewIdeaNotes(event.target.value)}
            />
            <button className="btn w-full" onClick={handleAddIdea}>
              Save Idea
            </button>
          </div>

          <div className="mt-4 max-h-[390px] space-y-2 pr-1 scroll-soft">
            {state.ideas.map((idea) => (
              <article
                key={idea.id}
                className={`rounded-xl border px-3 py-3 ${
                  state.activeIdeaId === idea.id
                    ? "border-[var(--mint)] bg-[#f2f9f8]"
                    : "border-[var(--border)] bg-[#fffdf8]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="chip">{idea.kind}</span>
                  <span className="text-xs text-[var(--ink-muted)]">
                    {formatDate(idea.createdAt)}
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold">{idea.title}</h3>
                <p className="mt-1 text-xs leading-5 text-[var(--ink-muted)]">
                  {summarize(idea.notes || "No notes yet.", 120)}
                </p>
                <button
                  className="btn btn-ghost mt-3 w-full"
                  onClick={() => handleLoadIdea(idea)}
                >
                  Load into Draft
                </button>
              </article>
            ))}
          </div>
        </aside>

        <section className="panel enter-rise p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="section-title">Draft Studio</h2>
            <div className="flex flex-wrap items-center gap-2">
              <button className="btn btn-ghost" onClick={handleSaveSnapshot}>
                Save Snapshot
              </button>
              <span className="chip">Auto-saved locally</span>
            </div>
          </div>

          <div className="mt-4 grid gap-3">
            <input
              className="input text-sm md:text-base"
              placeholder="Draft title"
              value={state.draftTitle}
              onChange={(event) =>
                setState((previous) => ({
                  ...previous,
                  draftTitle: event.target.value,
                }))
              }
            />
            <input
              className="input text-sm"
              placeholder="Intent for this draft"
              value={state.draftIntent}
              onChange={(event) =>
                setState((previous) => ({
                  ...previous,
                  draftIntent: event.target.value,
                }))
              }
            />
            <textarea
              className="textarea min-h-[340px] editor-font text-base leading-8 md:min-h-[460px]"
              value={state.draftContent}
              onChange={(event) =>
                setState((previous) => ({
                  ...previous,
                  draftContent: event.target.value,
                }))
              }
            />
            <textarea
              className="textarea min-h-20 text-sm"
              placeholder="Style guardrails (tone, forbidden phrases, rhythm...)"
              value={state.styleGuardrails}
              onChange={(event) =>
                setState((previous) => ({
                  ...previous,
                  styleGuardrails: event.target.value,
                }))
              }
            />
            <div className="rounded-xl border border-[var(--border)] bg-[#fffdf8] p-3">
              <p className="kicker">Voice Profile</p>
              <div className="mt-2 grid gap-2 md:grid-cols-[1fr_auto]">
                <select
                  className="select text-sm"
                  value={state.voiceProfileId}
                  onChange={(event) =>
                    setState((previous) => ({
                      ...previous,
                      voiceProfileId: event.target.value,
                    }))
                  }
                >
                  {VOICE_PROFILES.map((profile) => (
                    <option key={profile.id} value={profile.id}>
                      {profile.label}
                    </option>
                  ))}
                </select>
                <button className="btn btn-ghost" onClick={handleApplyVoiceProfile}>
                  Apply to Guardrails
                </button>
              </div>
              <p className="mt-2 text-xs leading-5 text-[var(--ink-muted)]">
                {selectedVoiceProfile?.instructions ?? "No profile selected."}
              </p>
            </div>
          </div>
        </section>

        <aside className="panel enter-rise p-4 md:p-5">
          <h2 className="section-title">AI Copilot</h2>
          <p className="mt-1 text-xs leading-5 text-[var(--ink-muted)]">
            Provider and model routing are wired through adapter interfaces. All
            providers are mocked right now and can be replaced with live adapters.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="chip">
              {adapterMode === "mock" ? "Mock adapter active" : "Live adapter active"}
            </span>
            <span className="chip">
              {providerLabel(state.providerId)} /{" "}
              {modelLabel(state.providerId, state.modelId)}
            </span>
          </div>
          {selectedProvider ? (
            <p className="mt-2 text-xs leading-5 text-[var(--ink-muted)]">
              {selectedProvider.description}
            </p>
          ) : null}

          <div className="mt-3 space-y-2">
            <label className="kicker">Provider</label>
            <select
              className="select text-sm"
              value={state.providerId}
              onChange={(event) => {
                const nextProviderId = event.target.value;
                setState((previous) => ({
                  ...previous,
                  providerId: nextProviderId,
                  modelId: defaultModelId(nextProviderId),
                }));
              }}
            >
              {PROVIDER_OPTIONS.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 space-y-2">
            <label className="kicker">Model</label>
            <select
              className="select text-sm"
              value={state.modelId}
              onChange={(event) =>
                setState((previous) => ({
                  ...previous,
                  modelId: event.target.value,
                }))
              }
            >
              {availableModels.map((model) => (
                <option key={model.id} value={model.id}>
                  {model.label}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 space-y-2">
            <label className="kicker">Revision Mode</label>
            <select
              className="select text-sm"
              value={state.copilotMode}
              onChange={(event) =>
                setState((previous) => ({
                  ...previous,
                  copilotMode: event.target.value as CopilotMode,
                }))
              }
            >
              <option>Strengthen Hook</option>
              <option>Stress-Test Idea</option>
              <option>Tighten Voice</option>
            </select>
          </div>

          <textarea
            className="textarea mt-3 min-h-24 text-sm"
            value={state.copilotPrompt}
            onChange={(event) =>
              setState((previous) => ({
                ...previous,
                copilotPrompt: event.target.value,
              }))
            }
          />
          <button
            className="btn mt-2 w-full disabled:cursor-not-allowed disabled:opacity-60"
            onClick={handleCopilotPass}
            disabled={copilotBusy}
          >
            {copilotBusy ? "Running..." : "Run Revision Pass"}
          </button>

          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[#fffdf8] p-3">
            <p className="kicker">Copilot Notes</p>
            <p className="mt-1 text-sm leading-6 text-[var(--ink-muted)]">
              {state.copilotOutput}
            </p>
          </div>

          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[#fffdf8] p-3">
            <p className="kicker">Parallel Brainstorm</p>
            <textarea
              className="textarea mt-2 min-h-28 text-sm"
              value={state.brainstorm}
              onChange={(event) =>
                setState((previous) => ({
                  ...previous,
                  brainstorm: event.target.value,
                }))
              }
            />
          </div>
        </aside>
      </section>

      <section className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.05fr]">
        <article className="panel enter-rise p-4 md:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="section-title">Version Timeline</h2>
            <span className="chip">{state.snapshots.length} snapshots</span>
          </div>

          <div className="mt-3 max-h-[260px] space-y-2 pr-1 scroll-soft">
            {state.snapshots.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">
                Save your first snapshot to start version tracking.
              </p>
            ) : (
              state.snapshots.map((snapshot) => (
                <div
                  key={snapshot.id}
                  className={`rounded-xl border px-3 py-3 ${
                    state.selectedSnapshotId === snapshot.id
                      ? "border-[var(--brand)] bg-[#fff4e8]"
                      : "border-[var(--border)] bg-[#fffdf8]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{snapshot.label}</h3>
                    <span className="text-xs text-[var(--ink-muted)]">
                      {formatDate(snapshot.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[var(--ink-muted)]">
                    {summarize(snapshot.content, 130)}
                  </p>
                  <button
                    className="btn btn-ghost mt-2 w-full"
                    onClick={() => handleRestoreSnapshot(snapshot)}
                  >
                    Restore This Snapshot
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[#fffdf8] p-3">
            <p className="kicker">Selected Snapshot</p>
            <p className="mt-1 text-xs leading-5 text-[var(--ink-muted)]">
              {selectedSnapshot
                ? summarize(selectedSnapshot.content, 220)
                : "No snapshot selected."}
            </p>
          </div>
        </article>

        <article className="panel enter-rise p-4 md:p-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="section-title">Publish Packager</h2>
            <span className="chip">From one source draft</span>
          </div>

          <div className="mt-3 space-y-3">
            <section className="rounded-xl border border-[var(--border)] bg-[#fffdf8] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="kicker">Tweet</p>
                <button
                  className="btn btn-ghost"
                  onClick={() => handleCopy(tweetDraft, "Tweet copied")}
                >
                  Copy
                </button>
              </div>
              <p className="mt-2 text-sm leading-6">{tweetDraft}</p>
            </section>

            <section className="rounded-xl border border-[var(--border)] bg-[#fffdf8] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="kicker">Thread</p>
                <button
                  className="btn btn-ghost"
                  onClick={() =>
                    handleCopy(threadDraft.join("\n\n"), "Thread copied")
                  }
                >
                  Copy
                </button>
              </div>
              <div className="mt-2 max-h-48 space-y-2 overflow-y-auto pr-1 text-sm leading-6">
                {threadDraft.map((chunk, index) => (
                  <p key={`${index}-${chunk.slice(0, 12)}`}>{chunk}</p>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-[var(--border)] bg-[#fffdf8] p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="kicker">Newsletter Draft</p>
                <button
                  className="btn btn-ghost"
                  onClick={() =>
                    handleCopy(newsletterDraft, "Newsletter format copied")
                  }
                >
                  Copy
                </button>
              </div>
              <pre className="mt-2 max-h-52 overflow-y-auto whitespace-pre-wrap text-sm leading-6">
                {newsletterDraft}
              </pre>
            </section>
          </div>

          <div className="mt-3 rounded-xl border border-[var(--border)] bg-[#fffdf8] p-3">
            <p className="kicker">Transparency Log</p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Keep these notes if you want to publish your AI process openly.
            </p>
            <div className="mt-2 max-h-28 space-y-1 overflow-y-auto text-xs leading-5 text-[var(--ink-muted)]">
              {state.transparencyLog.length === 0 ? (
                <p>No events yet.</p>
              ) : (
                state.transparencyLog.map((entry) => (
                  <p key={entry.id}>
                    {formatDate(entry.timestamp)}: {entry.message}
                  </p>
                ))
              )}
            </div>
          </div>

          <p className="mt-3 text-xs text-[var(--ink-muted)]">
            {hydrated
              ? "Draft state is saved to your browser local storage."
              : "Loading local draft cache..."}
            {copiedLabel ? ` ${copiedLabel}.` : ""}
          </p>
        </article>
      </section>
    </main>
  );
}
