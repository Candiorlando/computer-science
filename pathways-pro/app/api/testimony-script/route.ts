import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import {
  buildTestimonyScript,
  isTestimonyKind,
  scriptStaysInsideFacts,
  type TestimonyFacts,
  type TestimonyKind,
} from "@/lib/testimony-script";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => null) as { facts?: TestimonyFacts } | null;
  const kind = body?.facts?.kind;
  if (!body?.facts || typeof kind !== "string" || !isTestimonyKind(kind)) {
    return NextResponse.json({ error: "Send a testimony kind and the case facts." }, { status: 400 });
  }
  const facts = { ...body.facts, kind: kind as TestimonyKind };
  const template = buildTestimonyScript(facts);
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ origin: "template", text: template, note: "No AI key is set. This is the template draft." });
  }
  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: "claude-opus-4-8",
      max_tokens: 4096,
      system: "You edit expert-testimony prep. Use only the facts already in the draft. Do not add names, numbers, credentials, jobs, dates, or opinions. Keep every [FILL IN]. Keep the DRAFT watermark line. If you cannot comply, return the draft unchanged.",
      messages: [{ role: "user", content: template }],
    });
    const text = response.content.find((block) => block.type === "text");
    const candidate = text && text.type === "text" ? text.text.trim() : "";
    if (!candidate || !scriptStaysInsideFacts(template, candidate)) {
      return NextResponse.json({
        origin: "template",
        text: template,
        note: "The model draft added material that was not in the case file, so the template was kept.",
      });
    }
    return NextResponse.json({ origin: "ai", text: candidate, note: "AI draft. The expert still edits and approves it." });
  } catch {
    return NextResponse.json({
      origin: "template",
      text: template,
      note: "The AI draft was unavailable, so the template was kept.",
    });
  }
}
