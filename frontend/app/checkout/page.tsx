"use client";

import { useState } from "react";
import { useAccount, useSendTransaction, useSignTypedData, useSwitchChain } from "wagmi";
import { sepolia } from "wagmi/chains";
import { usePersona } from "@/app/providers";
import { Button, Field, Notice, PageTitle, Panel, inputClass } from "@/components/ui";
import { api } from "@/lib/api";
import { formatToken } from "@/lib/format";
import type { Product, Purchase, QuoteResponse } from "@/lib/types";
import { run, useResource } from "@/lib/use-resource";

export default function CheckoutPage() {
  const { userId, user } = usePersona();
  const { data: products } = useResource<Product[]>("/api/products");
  const [selected, setSelected] = useState<number | null>(null);
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const product = products?.find((item) => item.id === (selected ?? products[0]?.id)) || null;

  async function pay() {
    if (!product || user?.role !== "customer") {
      setError("Switch to a customer to pay.");
      return;
    }
    setBusy(true);
    const opened = await run(
      () => api<Purchase>("/api/purchases", { method: "POST", body: JSON.stringify({ user_id: userId, product_id: product.id }) }),
      setError,
    );
    if (!opened) {
      setBusy(false);
      return;
    }
    const funded = await run(
      () =>
        api<Purchase>(`/api/purchases/${opened.id}/fund`, {
          method: "POST",
          body: JSON.stringify({ user_id: userId }),
        }),
      setError,
    );
    setPurchase(funded);
    setBusy(false);
  }

  return (
    <div>
      <PageTitle
        kicker="Protected checkout"
        title="Pay only if it shows up."
        lede="The amount stays locked until the merchant confirms delivery. If the deadline passes, the full amount can come back."
      />
      {error ? <div className="mb-4"><Notice tone="bad">{error}</Notice></div> : null}
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-3">
          {(products || []).map((item) => {
            const active = product?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelected(item.id);
                  setPurchase(null);
                }}
                className={`w-full rounded-2xl border p-5 text-left ${active ? "border-ink bg-sheet" : "border-line bg-sheet/60"}`}
              >
                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-medium">{item.name}</p>
                  <p className="num text-sm">{item.price} HBAR</p>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.summary}</p>
              </button>
            );
          })}
        </div>
        {product ? (
          <Panel>
            <p className="text-xs uppercase tracking-[0.16em] text-muted">Conditions</p>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed">
              <li>Amount locked: <span className="num font-medium">{product.price} HBAR</span> on Hedera.</li>
              <li>Delivery window: {product.deliveryDays} day{product.deliveryDays === 1 ? "" : "s"}.</li>
              <li>{product.autoFulfill ? "Access is issued as soon as the payment locks." : "The merchant confirms delivery before they are paid."}</li>
              <li>{product.transferable ? "The pass can be resold later." : "This purchase is not transferable."}</li>
              <li>If the deadline passes with no delivery, the customer can recover the full amount.</li>
            </ul>
            {purchase ? (
              <div className="mt-6">
                <Notice>
                  {purchase.status === "released"
                    ? `${purchase.product} is paid and the access pass is issued.`
                    : `${purchase.amount} HBAR is protected until ${purchase.deadlineLabel}.`}
                </Notice>
              </div>
            ) : (
              <Button className="mt-6" variant="lime" disabled={busy} onClick={pay}>
                {busy ? "Locking…" : `Lock ${product.price} HBAR`}
              </Button>
            )}
            <p className="mt-4 text-xs leading-relaxed text-muted">
              This checkout uses the settlement coordinator, which enforces the same rules as PurchaseEscrow. A deployed testnet contract is used when its address is configured.
            </p>
          </Panel>
        ) : null}
      </div>
      <SwapPanel />
    </div>
  );
}

function SwapPanel() {
  const { address, isConnected, chainId } = useAccount();
  const { switchChain } = useSwitchChain();
  const { signTypedDataAsync } = useSignTypedData();
  const { sendTransaction, isPending } = useSendTransaction();
  const [amount, setAmount] = useState("0.05");
  const [slippage, setSlippage] = useState("0.5");
  const [quote, setQuote] = useState<QuoteResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function requestQuote() {
    setBusy(true);
    const result = await run(
      () =>
        api<QuoteResponse>("/api/swaps/quote", {
          method: "POST",
          body: JSON.stringify({
            amount,
            slippage: Number(slippage),
            swapper: address || "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266",
          }),
        }),
      setError,
    );
    if (result) setQuote(result);
    setBusy(false);
  }

  async function execute() {
    if (!quote || !isConnected) {
      setError("Connect a wallet on Sepolia to sign.");
      return;
    }
    if (chainId !== sepolia.id) {
      switchChain({ chainId: sepolia.id });
      return;
    }
    setBusy(true);
    try {
      const permit = quote.quote.permitData;
      let signature: string | undefined;
      if (permit) {
        signature = await signTypedDataAsync({
          domain: permit.domain,
          types: permit.types,
          primaryType: "PermitSingle",
          message: permit.values,
        } as never);
      }
      const built = await api<{ swap: { to: `0x${string}`; data: `0x${string}`; value?: string; chainId: number } }>(
        "/api/swaps/build",
        {
          method: "POST",
          body: JSON.stringify({
            quote: quote.quote.quote || quote.quote,
            signature,
            permit_data: permit,
          }),
        },
      );
      const tx = built.swap;
      if (!tx?.data || tx.data === "0x") {
        setError("The swap came back without transaction data.");
        setBusy(false);
        return;
      }
      sendTransaction({ to: tx.to, data: tx.data, value: BigInt(tx.value || 0), chainId: tx.chainId });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The swap could not be built.");
    }
    setBusy(false);
  }

  const output = quote?.assessment.outputAmount;
  const outputText = output ? `${formatToken(output, 6)} USDC` : null;

  return (
    <Panel className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Another currency</p>
          <h2 className="mt-2 font-serif text-3xl">Convert on Sepolia, then pay there.</h2>
        </div>
      </div>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
        Uniswap does not settle Hedera balances. This route quotes ETH into USDC on Sepolia. A purchase uses one network, so a Sepolia payment funds the Sepolia escrow rather than the Hedera one.
      </p>
      <div className="mt-5 grid gap-4 md:grid-cols-[1fr_140px_auto] md:items-end">
        <Field label="You pay (ETH)">
          <input className={inputClass} value={amount} onChange={(event) => setAmount(event.target.value)} />
        </Field>
        <Field label="Slippage %">
          <input className={inputClass} value={slippage} onChange={(event) => setSlippage(event.target.value)} />
        </Field>
        <Button variant="dark" disabled={busy} onClick={requestQuote}>
          {busy ? "Quoting…" : "Get a quote"}
        </Button>
      </div>
      {error ? <div className="mt-4"><Notice tone="bad">{error}</Notice></div> : null}
      {quote ? (
        <div className="mt-5 grid gap-3 text-sm md:grid-cols-3">
          <div>
            <p className="text-muted">Expected output</p>
            <p className="num mt-1 text-lg">{outputText || "—"}</p>
          </div>
          <div>
            <p className="text-muted">Source</p>
            <p className="mt-1">{quote.quote.source === "uniswap" ? "Uniswap" : "Local estimate"}</p>
          </div>
          <div>
            <p className="text-muted">Agent</p>
            <p className="mt-1 leading-relaxed">{quote.assessment.summary}</p>
          </div>
          {quote.quote.executable ? (
            <Button variant="lime" disabled={busy || isPending} onClick={execute}>
              {isPending ? "Waiting for the wallet…" : "Sign and swap"}
            </Button>
          ) : null}
        </div>
      ) : null}
    </Panel>
  );
}
