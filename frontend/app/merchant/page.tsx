"use client";

import { useState } from "react";
import { usePersona } from "@/app/providers";
import { Button, Field, Notice, PageTitle, Panel, Pill, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import type { Dashboard } from "@/lib/types";
import { run, useResource } from "@/lib/use-resource";

export default function MerchantPage() {
  const { userId, user, refresh } = usePersona();
  const { data } = useResource<Dashboard>(user?.role === "merchant" ? `/api/dashboard?user_id=${userId}` : null);
  const [evidence, setEvidence] = useState("Workspace handed over.");
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    summary: "",
    price: "40",
    delivery_days: "5",
    duration_days: "0",
    transferable: false,
    kind: "service",
  });

  if (user && user.role !== "merchant") {
    return (
      <div>
        <PageTitle title="This desk is for the merchant." lede="Switch to Studio in the header to confirm deliveries and add products." />
      </div>
    );
  }

  async function confirm(id: number) {
    const updated = await run(
      () => api(`/api/purchases/${id}/confirm`, { method: "POST", body: JSON.stringify({ user_id: userId, evidence }) }),
      setError,
    );
    if (!updated) return;
    await run(() => api(`/api/purchases/${id}/release`, { method: "POST", body: JSON.stringify({ user_id: userId }) }), setError);
    refresh();
  }

  async function createProduct() {
    const created = await run(
      () =>
        api("/api/products", {
          method: "POST",
          body: JSON.stringify({
            user_id: userId,
            name: form.name,
            summary: form.summary,
            price: form.price,
            delivery_days: Number(form.delivery_days),
            duration_days: Number(form.duration_days),
            transferable: form.transferable,
            auto_fulfill: form.kind === "subscription",
            kind: form.kind,
          }),
        }),
      setError,
    );
    if (created) {
      setForm({ ...form, name: "", summary: "" });
      refresh();
    }
  }

  const waiting = (data?.purchases || []).filter((purchase) => purchase.status === "funded" || purchase.status === "disputed");

  return (
    <div>
      <PageTitle
        kicker="Reclaim Studio"
        title="Deliver, then get paid."
        lede="Confirming delivery releases the locked payment. A subscription also issues an access pass the product itself will check."
      />
      {error ? <div className="mb-4"><Notice tone="bad">{error}</Notice></div> : null}
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3">
          <h2 className="text-sm uppercase tracking-[0.16em] text-muted">Waiting on you</h2>
          {waiting.map((purchase) => (
            <Panel key={purchase.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium">{purchase.product}</p>
                  <p className="mt-1 text-sm text-muted">{purchase.customer} · {purchase.amount} HBAR · due {purchase.deadlineLabel}</p>
                </div>
                <Pill status={purchase.status} />
              </div>
              <Field label="What was delivered">
                <input className={`${inputClass} mt-2`} value={evidence} onChange={(event) => setEvidence(event.target.value)} />
              </Field>
              <Button className="mt-4" variant="lime" onClick={() => confirm(purchase.id)}>
                Confirm and release {purchase.amount} HBAR
              </Button>
            </Panel>
          ))}
          {waiting.length === 0 ? <Notice>Nothing is waiting. Late orders can still be refunded by the customer or by Guardian.</Notice> : null}
          <h2 className="pt-4 text-sm uppercase tracking-[0.16em] text-muted">Catalogue</h2>
          {(data?.products || []).map((product) => (
            <Panel key={product.id}>
              <div className="flex items-baseline justify-between">
                <p className="font-medium">{product.name}</p>
                <p className="num text-sm">{product.price} HBAR</p>
              </div>
              <p className="mt-2 text-sm text-muted">{product.summary}</p>
            </Panel>
          ))}
        </div>
        <Panel>
          <h2 className="font-medium">New product</h2>
          <div className="mt-4 space-y-3">
            <Field label="Name">
              <input className={inputClass} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </Field>
            <Field label="Summary">
              <textarea className={inputClass} rows={3} value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price, HBAR">
                <input className={inputClass} value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} />
              </Field>
              <Field label="Delivery days">
                <input className={inputClass} value={form.delivery_days} onChange={(event) => setForm({ ...form, delivery_days: event.target.value })} />
              </Field>
            </div>
            <Field label="Kind">
              <select className={inputClass} value={form.kind} onChange={(event) => setForm({ ...form, kind: event.target.value })}>
                <option value="service">Service</option>
                <option value="subscription">Subscription</option>
              </select>
            </Field>
            {form.kind === "subscription" ? (
              <Field label="Length, days">
                <input className={inputClass} value={form.duration_days} onChange={(event) => setForm({ ...form, duration_days: event.target.value })} />
              </Field>
            ) : null}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.transferable} onChange={(event) => setForm({ ...form, transferable: event.target.checked })} />
              Buyer may resell the pass
            </label>
            <Button variant="dark" onClick={createProduct}>
              Add product
            </Button>
          </div>
        </Panel>
      </div>
    </div>
  );
}
