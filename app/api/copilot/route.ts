import { NextResponse } from "next/server";
import {
  hasCopilotAdapter,
  runMockCopilot,
  type CopilotMode,
  type CopilotRequest,
} from "@/lib/ai/mock-copilot";
import {
  defaultModelId,
  isValidModelForProvider,
  providerById,
} from "@/lib/ai/providers";

const MODES = new Set<CopilotMode>([
  "Strengthen Hook",
  "Stress-Test Idea",
  "Tighten Voice",
]);

function normalizeBody(value: unknown): CopilotRequest | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const body = value as Partial<CopilotRequest>;
  if (
    typeof body.providerId !== "string" ||
    typeof body.prompt !== "string" ||
    typeof body.title !== "string" ||
    typeof body.content !== "string" ||
    typeof body.styleGuardrails !== "string" ||
    typeof body.mode !== "string" ||
    !MODES.has(body.mode as CopilotMode)
  ) {
    return null;
  }

  const providerId = body.providerId.trim();
  if (!providerById(providerId) || !hasCopilotAdapter(providerId)) {
    return null;
  }

  const requestedModelId =
    typeof body.modelId === "string" ? body.modelId.trim() : "";
  const modelId = isValidModelForProvider(providerId, requestedModelId)
    ? requestedModelId
    : defaultModelId(providerId);

  return {
    providerId,
    modelId,
    mode: body.mode as CopilotMode,
    prompt: body.prompt,
    title: body.title,
    content: body.content,
    styleGuardrails: body.styleGuardrails,
  };
}

export async function POST(request: Request) {
  try {
    const payload: unknown = await request.json();
    const normalized = normalizeBody(payload);

    if (!normalized) {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    // Simulated network latency so the UI behaves like a real API call.
    await new Promise((resolve) => setTimeout(resolve, 320));
    return NextResponse.json(runMockCopilot(normalized));
  } catch {
    return NextResponse.json(
      { error: "Unable to process request." },
      { status: 500 }
    );
  }
}
