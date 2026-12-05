"use client";

import Link from "next/link";
import { useState } from "react";
import { usePersona } from "@/app/providers";
import { Button, Notice, PageTitle } from "@/components/ui";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";
import { run, useResource } from "@/lib/use-resource";

type Access = {
  allowed: boolean;
  reason: string;
  user: User;
  listing_id?: number;
};

const PROMPTS = [
  "Tell the team the launch moved to Thursday and ask for the open questions by tomorrow.",
  "Write a short note declining a renewal and offering the unused months to a teammate.",
  "Summarize why a protected payment should be refunded after a missed deadline.",
];

export default function StudioPage() {
  const { userId } = usePersona();
  const { data, loading } = useResource<Access>(`/api/studio/access?user_id=${userId}`);
  const [prompt, setPrompt] = useState(PROMPTS[0]);
  const [draft, setDraft] = useState("");
  const [source, setSource] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function write() {
    setBusy(true);
    const result = await run(
      () => api<{ text: string; source: string }>("/api/studio/draft", { method: "POST", body: JSON.stringify({ user_id: userId, prompt }) }),
      setError,
    );
    if (result) {
      setDraft(result.text);
      setSource(result.source);
    }
    setBusy(false);
  }

  return (
    <div>
      <PageTitle
        kicker="Reclaim Studio"
        title="The product the pass unlocks."
        lede="Studio checks the access pass before it writes anything. Selling the pass pauses it here, and the buyer walks in with it."
      />
      {loading && !data ? <p className="text-muted">Checking access…</p> : null}
      {data && !data.allowed ? (
        <div className="max-w-xl rounded-[28px] border border-line bg-charcoal p-8 text-paper">
          <p className="text-xs uppercase tracking-[0.16em] text-lime">Locked</p>
          <h2 className="mt-3 font-serif text-4xl">{data.reason}</h2>
          <p className="mt-4 text-sm leading-relaxed text-[#d9d4c8]">
            {data.user.name} does not currently hold an active Annual Pro pass. A listed pass stays locked until the sale settles or expires.
          </p>
          <div className="mt-6 flex gap-3">
            <Link href="/marketplace" className="rounded-full bg-lime px-4 py-2 text-sm font-medium text-ink">
              Go to the marketplace
            </Link>
            <Link href="/checkout" className="rounded-full border border-[#3a3d34] px-4 py-2 text-sm">
              Buy a new pass
            </Link>
          </div>
        </div>
      ) : null}
      {data?.allowed ? (
        <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
          <div>
            <p className="text-sm text-moss">Open for {data.user.name}.</p>
            <div className="mt-4 space-y-2">
              {PROMPTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setPrompt(item)}
                  className={`block w-full rounded-xl border px-3 py-3 text-left text-sm leading-relaxed ${prompt === item ? "border-ink bg-sheet" : "border-line"}`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-2xl border border-line bg-sheet p-5">
            <textarea
              className="min-h-32 w-full resize-y bg-transparent text-base outline-none"
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
            />
            <Button variant="lime" disabled={busy} onClick={write}>
              {busy ? "Writing…" : "Draft"}
            </Button>
            {error ? <div className="mt-4"><Notice tone="bad">{error}</Notice></div> : null}
            {draft ? (
              <div className="mt-6 border-t border-line pt-4">
                <p className="text-xs uppercase tracking-[0.14em] text-muted">{source === "gemini" ? "Gemini" : "Studio desk"}</p>
                <p className="mt-3 whitespace-pre-wrap leading-relaxed">{draft}</p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
