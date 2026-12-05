"use client";

import { Notice, PageTitle, Panel } from "@/components/ui";
import type { Activity } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

export default function ActivityPage() {
  const { data, error, loading } = useResource<Activity[]>("/api/activity");

  return (
    <div>
      <PageTitle
        kicker="Records"
        title="Every movement has a line."
        lede="Coordinator records follow the contract functions. A Hedera transaction hash links out to HashScan."
      />
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {loading && !data ? <p className="text-muted">Loading records…</p> : null}
      <div className="overflow-hidden rounded-2xl border border-line bg-sheet">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-[0.14em] text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Who</th>
              <th className="px-4 py-3 font-medium">What</th>
              <th className="px-4 py-3 font-medium">Record</th>
            </tr>
          </thead>
          <tbody>
            {(data || []).map((item) => (
              <tr key={item.id} className="border-b border-line last:border-0">
                <td className="whitespace-nowrap px-4 py-3 text-muted">{item.atLabel}</td>
                <td className="px-4 py-3">{item.actor}</td>
                <td className="px-4 py-3">
                  <p>{item.summary}</p>
                  <p className="mt-1 text-xs uppercase tracking-[0.12em] text-muted">{item.action}</p>
                </td>
                <td className="px-4 py-3">
                  {item.explorer ? (
                    <a className="underline decoration-lime decoration-2 underline-offset-4" href={item.explorer} target="_blank" rel="noreferrer">
                      HashScan
                    </a>
                  ) : (
                    <span className="text-muted">{item.txRef?.startsWith("coord:") ? "Coordinator" : item.txRef || "—"}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Panel className="mt-4">
        <p className="text-sm leading-relaxed text-muted">
          PurchaseEscrow, PurchaseToken, and RecoveryMarketplace are the on-chain versions of these steps. The coordinator is what this demo runs so the story can be walked without a faucet. Point the API at a deployment and agent refunds can be submitted to Hedera testnet.
        </p>
      </Panel>
    </div>
  );
}
