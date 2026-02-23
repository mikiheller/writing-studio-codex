import { NextResponse } from "next/server";
import {
  runMockCopilot,
  type CopilotMode,
  type MockCopilotRequest,
} from "@/lib/ai/mock-copilot";

interface CopilotApiResponse {
  revised: string;
  note: string;
  isMock: boolean;
}

const MODES = new Set<CopilotMode>([
  "Strengthen Hook",
  "Stress-Test Idea",
  "Tighten Voice",
]);

function isValidBody(value: unknown): value is MockCopilotRequest {
  if (!value || typeof value !== "object") {
    return false;
  }

  const body = value as Partial<MockCopilotRequest>;
  return (
    typeof body.providerId === "string" &&
    typeof body.prompt === "string" &&
    typeof body.title === "string" &&
    typeof body.content === "string" &&
    typeof body.styleGuardrails === "string" &&
    typeof body.mode === "string" &&
    MODES.has(body.mode as CopilotMode)
  );
}

export async function POST(request: Request) {
  try {
    const payload: unknown = await request.json();

    if (!isValidBody(payload)) {
      return NextResponse.json(
        { error: "Invalid request payload." },
        { status: 400 }
      );
    }

    // Simulated network latency so the UI behaves like a real API call.
    await new Promise((resolve) => setTimeout(resolve, 320));
    const output = runMockCopilot(payload);

    const response: CopilotApiResponse = {
      ...output,
      isMock: true,
    };

    return NextResponse.json(response);
  } catch {
    return NextResponse.json(
      { error: "Unable to process request." },
      { status: 500 }
    );
  }
}
