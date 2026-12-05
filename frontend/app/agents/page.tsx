"use client";

import { useState } from "react";
import { usePersona } from "@/app/providers";
import { Button, Field, Notice, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { readAgentRecords } from "@/lib/ens";
import type { AgentRecord, AgentRun } from "@/lib/types";
import { run, useResource } from "@/lib/use-resource";

export default function AgentsPage() {
  const { refresh } = usePersona();
  const { data: agents } = useResource<AgentRecord[]>("/api/agents");
  const { data: runs, loading } = useResource<AgentRun[]>("/api/agents/runs");
  const { data: ledger } = useResource<{ earned: string; entries: { id: number; atLabel: string; agentId: string; amount: string; memo: string }[] }>("/api/ledger");
  const [name, setName] = useState("broker.reclaim.eth");
  const [resolved, setResolved] = useState<AgentRecord | null>(null);
  const [chainNote, setChainNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = runs?.[0];

  async function cycle() {
    setBusy(true);
    const result = await run(() => api("/api/agents/run", { method: "POST" }), setError);
    if (result) refresh();
    setBusy(false);
  }

  async function lookup() {
    setChainNote(null);
    const record = await run(() => api<AgentRecord>(`/api/agents/resolve?name=${encodeURIComponent(name)}`), setError);
    if (record) setResolved(record);
    try {
      const live = await readAgentRecords(name);
      const found = Object.values(live.records).some(Boolean);
      setChainNote(
        found
          ? `ENS on chain ${live.chainId} returned records for ${live.name}.`
          : `ENS on chain ${live.chainId} has no text records for ${live.name}. Showing the published RECLAIM record.`,
      );
      if (found && record) {
        const merged: Record<string, string> = { ...record.records };
        for (const [key, value] of Object.entries(live.records)) {
          if (value) merged[key] = value;
        }
        setResolved({ ...record, source: "ens", records: merged, chainId: live.chainId });
      }
    } catch (reason) {
      setChainNote(reason instanceof Error ? reason.message : "The browser could not reach ENS.");
    }
  }

  return (
    <div className="-mx-5 -mt-10 bg-charcoal px-5 py-12 text-paper md:-mx-0 md:rounded-[28px] md:px-10">
      <p className="text-xs uppercase tracking-[0.18em] text-lime">Recovery centre</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="max-w-xl font-serif text-5xl leading-tight">The agents do the watching.</h1>
        <Button variant="lime" disabled={busy} onClick={cycle}>
          {busy ? "Working…" : "Run a recovery cycle"}
        </Button>
      </div>
      <p className="mt-4 max-w-xl text-[#d9d4c8]">
        Guardian refunds a late delivery. Broker accepts the best offer at or above the floor. Neither one holds a customer key. The contract checks the rules again.
      </p>
      {error ? <p className="mt-4 text-sm text-[#ffb4a2]">{error}</p> : null}

      <section className="mt-8 rounded-2xl bg-[#1c1e18] p-5">
        {loading && !latest ? <p className="text-sm text-[#b7b2a6]">No cycle has run yet.</p> : null}
        {latest ? (
          <>
            <p className="text-xs uppercase tracking-[0.16em] text-lime">{latest.source === "gemini" ? "Gemini" : "Policy engine"} · {latest.atLabel}</p>
            <p className="mt-3 max-w-3xl leading-relaxed">{latest.narration}</p>
            <ol className="mt-5 space-y-2 text-sm">
              {latest.trace.map((step, index) => (
                <li key={`${step.tool}-${index}`} className="grid grid-cols-[140px_1fr] gap-3 border-t border-[#2c2e26] py-2">
                  <span className="text-[#b7b2a6]">{step.tool}</span>
                  <span className={step.ok ? "" : "text-[#ffb4a2]"}>{step.summary}</span>
                </li>
              ))}
            </ol>
          </>
        ) : !loading ? (
          <p className="text-sm text-[#b7b2a6]">Run a cycle to refund the late onboarding and answer the three offers.</p>
        ) : null}
      </section>

      <section className="mt-8 grid gap-4 md:grid-cols-3">
        {(agents || []).map((agent) => (
          <article key={agent.name} className="rounded-2xl border border-[#2c2e26] p-4">
            <p className="font-medium">{agent.name}</p>
            <p className="mt-2 text-sm leading-relaxed text-[#d9d4c8]">{agent.records.description}</p>
            <p className="mt-3 text-xs text-[#b7b2a6]">{agent.records["agent.endpoint"]}</p>
            <p className="num mt-1 text-xs text-lime">
              {agent.records["agent.fee.bps"]} bps · chain {agent.records["agent.payment.chain"]}
            </p>
          </article>
        ))}
      </section>

      <section className="mt-8 grid gap-6 md:grid-cols-[1.1fr_0.9fr]">
        <div>
          <h2 className="font-serif text-3xl">Look up an agent</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Field label="">
              <input className={`${inputClass} min-w-64 bg-[#1c1e18] text-paper`} value={name} onChange={(event) => setName(event.target.value)} />
            </Field>
            <Button variant="ghost" className="border-[#3a3d34] text-paper" onClick={lookup}>
              Resolve
            </Button>
          </div>
          {chainNote ? <p className="mt-3 text-sm text-[#b7b2a6]">{chainNote}</p> : null}
          {resolved ? (
            <dl className="mt-4 space-y-2 text-sm">
              {Object.entries(resolved.records).map(([key, value]) => (
                <div key={key} className="grid grid-cols-[180px_1fr] gap-3 border-t border-[#2c2e26] py-2">
                  <dt className="text-[#b7b2a6]">{key}</dt>
                  <dd className="break-all">{value}</dd>
                </div>
              ))}
              <p className="pt-2 text-xs uppercase tracking-[0.14em] text-lime">Source · {resolved.source}</p>
            </dl>
          ) : null}
        </div>
        <div className="rounded-2xl bg-sheet p-5 text-ink">
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Broker ledger</p>
          <p className="num mt-3 font-serif text-4xl">{ledger?.earned || "0.00"}</p>
          <p className="text-sm text-muted">HBAR earned</p>
          <div className="mt-4 space-y-3">
            {(ledger?.entries || []).slice(0, 4).map((entry) => (
              <div key={entry.id} className="text-sm">
                <p>{entry.memo}</p>
                <p className="num text-muted">{entry.amount} HBAR · {entry.atLabel}</p>
              </div>
            ))}
            {(ledger?.entries || []).length === 0 ? <p className="text-sm text-muted">Fees appear here after a resale settles. Refunds are recorded at zero revenue.</p> : null}
          </div>
        </div>
      </section>
    </div>
  );
}
