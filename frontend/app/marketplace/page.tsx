"use client";

import { useState } from "react";
import { usePersona } from "@/app/providers";
import { Button, Field, Notice, PageTitle, Panel, Pill, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import type { Entitlement, Listing } from "@/lib/types";
import { run, useResource } from "@/lib/use-resource";

export default function MarketplacePage() {
  const { userId, refresh } = usePersona();
  const { data: listings } = useResource<Listing[]>("/api/listings");
  const { data: passes } = useResource<Entitlement[]>(`/api/entitlements?user_id=${userId}`);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [minPrice, setMinPrice] = useState("60");
  const [offerPrice, setOfferPrice] = useState("64");

  const sellable = (passes || []).filter((pass) => pass.active && pass.transferable && !pass.lockedListingId);

  async function act(path: string, body: unknown) {
    setBusy(true);
    const result = await run(() => api(path, { method: "POST", body: JSON.stringify(body) }), setError);
    if (result) refresh();
    setBusy(false);
  }

  return (
    <div>
      <PageTitle
        kicker="Recovery marketplace"
        title="Sell the months you will not use."
        lede="The pass is locked while it is listed, so it cannot be used and sold at the same time. Payment and access move together."
      />
      {error ? <div className="mb-4"><Notice tone="bad">{error}</Notice></div> : null}

      <div className="space-y-4">
        {(listings || []).map((listing) => (
          <Panel key={listing.id}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs uppercase tracking-[0.16em] text-muted">{listing.seller}</p>
                <h2 className="mt-1 font-serif text-3xl">{listing.product}</h2>
              </div>
              <Pill status={listing.status} />
            </div>
            <div className="mt-5 grid gap-4 text-sm md:grid-cols-4">
              <Metric label="New price" value={`${listing.originalPrice || "—"} HBAR`} />
              <Metric label="Minimum" value={`${listing.minPrice} HBAR`} />
              <Metric label="Term left" value={`${listing.remaining} HBAR`} />
              <Metric label="Open until" value={listing.expiresLabel} />
            </div>
            <div className="mt-5 divide-y divide-line">
              {listing.offers.map((offer) => (
                <div key={offer.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-medium">{offer.buyer}</p>
                    <p className="text-muted">{offer.aboveMinimum ? "Clears the minimum" : "Below the minimum"}{offer.note ? ` · ${offer.note}` : ""}</p>
                  </div>
                  <p className="num">{offer.price} HBAR</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {listing.status === "accepted" && listing.buyerId === userId ? (
                <Button variant="lime" disabled={busy} onClick={() => act(`/api/listings/${listing.id}/buy`, { user_id: userId })}>
                  Pay {listing.price} HBAR and take the pass
                </Button>
              ) : null}
              {listing.status === "active" && listing.sellerId !== userId ? (
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="Your offer">
                    <input className={`${inputClass} w-32`} value={offerPrice} onChange={(event) => setOfferPrice(event.target.value)} />
                  </Field>
                  <Button disabled={busy} onClick={() => act(`/api/listings/${listing.id}/offers`, { user_id: userId, price: offerPrice })}>
                    Submit offer
                  </Button>
                </div>
              ) : null}
            </div>
          </Panel>
        ))}
      </div>

      {sellable.length > 0 ? (
        <Panel className="mt-6">
          <h2 className="font-medium">List a pass</h2>
          <p className="mt-1 text-sm text-muted">You set the floor. The broker will not accept less.</p>
          {sellable.map((pass) => (
            <div key={pass.id} className="mt-4 flex flex-wrap items-end gap-3">
              <p className="text-sm">{pass.product}</p>
              <Field label="Minimum HBAR">
                <input className={`${inputClass} w-32`} value={minPrice} onChange={(event) => setMinPrice(event.target.value)} />
              </Field>
              <Button
                variant="lime"
                disabled={busy}
                onClick={() => act("/api/listings", { user_id: userId, entitlement_id: pass.id, min_price: minPrice, days: 14 })}
              >
                List for 14 days
              </Button>
            </div>
          ))}
        </Panel>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-muted">{label}</p>
      <p className="num mt-1 font-medium">{value}</p>
    </div>
  );
}
