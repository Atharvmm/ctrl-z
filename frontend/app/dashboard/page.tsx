"use client";

import Link from "next/link";
import { useState } from "react";
import { usePersona } from "@/app/providers";
import { Button, Notice, PageTitle, Panel, Pill, Stat } from "@/components/ui";
import { api } from "@/lib/api";
import type { Dashboard } from "@/lib/types";
import { run, useResource } from "@/lib/use-resource";

export default function DashboardPage() {
  const { userId, user, refresh } = usePersona();
  const { data, error, loading } = useResource<Dashboard>(`/api/dashboard?user_id=${userId}`);
  const [message, setMessage] = useState<string | null>(null);

  async function refund(id: number) {
    const result = await run(() => api(`/api/purchases/${id}/refund`, { method: "POST", body: JSON.stringify({ user_id: userId }) }), setMessage);
    if (result) refresh();
  }

  if (loading && !data) return <p className="text-muted">Loading the account…</p>;
  if (!data) return <Notice tone="bad">{error || "No account loaded."}</Notice>;

  const first = user?.name.split(" ")[0] || "there";
  const merchant = data.role === "merchant";

  return (
    <div>
      <PageTitle
        kicker={data.clock.label}
        title={merchant ? `${first}'s desk` : `Hello, ${first}`}
        lede={
          merchant
            ? "Confirm delivery to release a protected payment. Access passes are issued when a subscription is paid out."
            : "Money in protection, access you still hold, and what has already come back."
        }
      />
      {message ? <div className="mb-4"><Notice tone="bad">{message}</Notice></div> : null}
      {merchant ? (
        <div className="grid gap-4 md:grid-cols-3">
          <Stat label="Held for customers" value={data.stats.held} hint="HBAR" />
          <Stat label="Released to you" value={data.stats.released} hint="HBAR" />
          <Stat label="Balance" value={data.stats.balance} hint="HBAR" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-4">
          <Stat label="Protected" value={data.stats.protected} hint="HBAR still locked" />
          <Stat label="Recoverable" value={data.stats.recoverable} hint="HBAR of term left" />
          <Stat label="Recovered" value={data.stats.recovered} hint="HBAR returned" />
          <Stat label="Balance" value={data.stats.balance} hint="HBAR available" />
        </div>
      )}

      {(data.awaitingPayment || []).length > 0 ? (
        <Panel className="mt-6 border-ink">
          <p className="text-sm text-muted">Your offer was accepted.</p>
          {data.awaitingPayment?.map((listing) => (
            <div key={listing.id} className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="font-medium">
                {listing.product} · {listing.price} HBAR
              </p>
              <Link href="/marketplace" className="rounded-full bg-lime px-4 py-2 text-sm font-medium">
                Complete the purchase
              </Link>
            </div>
          ))}
        </Panel>
      ) : null}

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-sm uppercase tracking-[0.16em] text-muted">{merchant ? "Orders" : "Payments"}</h2>
          <div className="space-y-3">
            {(data.purchases || []).map((purchase) => (
              <Panel key={purchase.id}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{purchase.product}</p>
                    <p className="num mt-1 text-sm text-muted">{purchase.amount} HBAR · due {purchase.deadlineLabel}</p>
                  </div>
                  <Pill status={purchase.status} />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{purchase.refundEligible ? purchase.refundReason : purchase.conditions}</p>
                {purchase.refundEligible ? (
                  <Button className="mt-4" variant="lime" onClick={() => refund(purchase.id)}>
                    Recover {purchase.amount} HBAR
                  </Button>
                ) : null}
              </Panel>
            ))}
            {(data.purchases || []).length === 0 ? <Notice>No payments yet.</Notice> : null}
          </div>
        </div>
        {!merchant ? (
          <div>
            <h2 className="mb-3 text-sm uppercase tracking-[0.16em] text-muted">Access</h2>
            <div className="space-y-3">
              {(data.entitlements || []).map((pass) => (
                <Panel key={pass.id}>
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">{pass.product}</p>
                    <Pill status={pass.lockedListingId ? "listed" : pass.active ? "live" : "cancelled"} />
                  </div>
                  <p className="num mt-2 text-sm text-muted">
                    {pass.remaining} HBAR of term left · until {pass.expiresLabel}
                  </p>
                  <p className="mt-3 text-sm text-muted">
                    {pass.lockedListingId
                      ? "Listed for resale, so Studio is paused until the sale ends."
                      : pass.active
                        ? "This pass opens Studio."
                        : "This pass is no longer active."}
                  </p>
                  <Link href={pass.lockedListingId ? "/marketplace" : "/studio"} className="mt-4 inline-block text-sm font-medium underline decoration-lime decoration-2 underline-offset-4">
                    {pass.lockedListingId ? "View the listing" : "Open Studio"}
                  </Link>
                </Panel>
              ))}
              {(data.entitlements || []).length === 0 ? <Notice>No access passes yet. The marketplace is where used ones are sold.</Notice> : null}
            </div>
          </div>
        ) : (
          <div>
            <h2 className="mb-3 text-sm uppercase tracking-[0.16em] text-muted">Next</h2>
            <Panel>
              <p className="text-sm leading-relaxed text-muted">
                Delivery confirmation and new products live on the merchant desk. Customers never share a wallet key with the agents.
              </p>
              <Link href="/merchant" className="mt-4 inline-block text-sm font-medium underline decoration-lime decoration-2 underline-offset-4">
                Open the merchant desk
              </Link>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}
