import { api } from "@/lib/api";
import { hashscan } from "@/lib/hedera";
import type { Activity, AgentRecord, Dashboard, Health, Listing, Purchase, QuoteResponse } from "@/lib/types";
import type { ConfirmSpec, ResultSpec } from "./store";

const ALICE = "alice";

async function campaignRefund() {
  const dash = await loadWallet();
  const purchase = dash.purchases?.find((item) => item.product === "Priority onboarding");
  if (!purchase) throw new Error("The prepared ledger has no Priority onboarding payment.");
  return purchase;
}

export async function inspectRefund(): Promise<string> {
  const purchase = await campaignRefund();
  return `${purchase.product} is ${purchase.status}. Amount ${purchase.amount} HBAR. Deadline ${purchase.deadlineLabel}. ${purchase.refundReason} ${purchase.conditions}`;
}

export async function prepareRefund(): Promise<ConfirmSpec> {
  const [purchase, health] = await Promise.all([campaignRefund(), api<Health>("/api/health")]);
  if (!purchase.refundEligible && purchase.status !== "refunded") throw new Error(purchase.refundReason);
  return {
    title: purchase.status === "refunded" ? "Review Guardian’s refund" : "Authorize Guardian",
    action: "refund", purchaseId: purchase.id,
    note: "Recovery applies to Alice’s prepared payment.",
    rows: [
      { label: "Asset", value: purchase.product },
      { label: "Amount", value: `${purchase.amount} HBAR` },
      { label: "Recipient", value: health.refundWallet || purchase.customer },
      { label: "Network", value: health.chainMode === "hedera" ? "Hedera testnet" : "Local demo ledger" },
      { label: "Deadline", value: purchase.deadlineLabel },
    ],
  };
}

export async function authorizeRefund(purchaseId: number): Promise<ResultSpec> {
  const purchase = await campaignRefund();
  if (purchase.id !== purchaseId) throw new Error("The payment changed. Review the refund again.");
  const updated = purchase.status === "refunded" ? purchase : await api<Purchase>(`/api/purchases/${purchaseId}/refund`, {
    method: "POST", body: JSON.stringify({ user_id: ALICE }),
  });
  if (updated.status !== "refunded") throw new Error("The ledger has not confirmed the refund.");
  const explorer = hashscan(updated.txRef);
  return {
    ok: true,
    title: purchase.status === "refunded" ? "Refund already recorded" : "Refund settled",
    lines: [`${updated.amount} HBAR returned to ${updated.customer}.`],
    tx: explorer ? updated.txRef : null,
    explorer,
    network: explorer ? "Hedera testnet" : "Local demo ledger",
  };
}

export async function campaignListing() {
  const listings = await api<Listing[]>("/api/listings");
  const listing = listings.find((item) => item.product === "Annual Pro" && item.sellerId === ALICE);
  if (!listing) throw new Error("Alice’s Annual Pro pass is unavailable.");
  return listing;
}

export async function negotiate(listing: Listing, minimum: string) {
  return api<Listing>(`/api/listings/${listing.id}/negotiate`, {
    method: "POST", body: JSON.stringify({ user_id: ALICE, min_price: minimum }),
  });
}

export function prepareSettlement(listing: Listing): ConfirmSpec {
  if (!listing.buyerId || !listing.acceptedOfferId || !listing.price ||
      !["accepted", "funded", "settled"].includes(listing.status)) {
    throw new Error("Broker needs an accepted offer before settlement.");
  }
  return {
    title: listing.status === "settled" ? "Review the resale" : "Approve the resale",
    action: "settle", listingId: listing.id, buyerId: listing.buyerId, offerId: listing.acceptedOfferId,
    price: listing.price, fee: listing.fee,
    note: "This sale uses the prepared demo ledger and a simulated buyer. Studio checks access on the server.",
    rows: [
      { label: "Pass", value: listing.product },
      { label: "Sale price", value: `${listing.price} HBAR` },
      { label: "Broker fee", value: `${listing.fee} HBAR` },
      { label: listing.seller, value: `Receives ${listing.proceeds} HBAR` },
      { label: listing.buyer || listing.buyerId, value: "Receives the Studio pass" },
    ],
  };
}

async function transferStatus(listing: Listing) {
  if (!listing.buyerId) throw new Error("The listing has no accepted buyer.");
  const query = (id: string) => api<{ allowed: boolean; reason: string; entitlementId?: number }>(
    `/api/studio/access?user_id=${encodeURIComponent(id)}`
  );
  const [seller, buyer, passes] = await Promise.all([
    query(listing.sellerId), query(listing.buyerId || ""),
    api<{ id: number; ownerId: string; active: boolean }[]>(`/api/entitlements?user_id=${encodeURIComponent(listing.buyerId || "")}`),
  ]);
  const moved = listing.status === "settled" && !seller.allowed && buyer.allowed &&
    passes.some((pass) => pass.id === listing.entitlementId && pass.ownerId === listing.buyerId && pass.active);
  return { seller, buyer, moved };
}

export async function settleResale(confirmed: Extract<ConfirmSpec, { action: "settle" }>): Promise<ResultSpec> {
  const settled = await api<Listing>(`/api/listings/${confirmed.listingId}/buy`, {
    method: "POST",
    body: JSON.stringify({ user_id: confirmed.buyerId, offer_id: confirmed.offerId, sale_price: confirmed.price, broker_fee: confirmed.fee }),
  });
  const { seller, buyer, moved } = await transferStatus(settled);
  return {
    ok: moved,
    title: moved ? "Pass transferred" : "Studio access needs verification",
    lines: [
      `Sale: ${settled.price} HBAR · Broker fee: ${settled.fee} HBAR · Seller proceeds: ${settled.proceeds} HBAR.`,
      `${settled.seller}: ${seller.reason}`,
      `${settled.buyer}: ${buyer.reason}`,
    ],
    network: "Local demo ledger · Server-verified entitlement",
  };
}

export async function discover(name: string): Promise<ResultSpec> {
  const resolved = await api<AgentRecord>(`/api/agents/resolve?name=${encodeURIComponent(name)}`);
  const live = resolved.source === "ens";
  const endpoint = resolved.records?.["agent.endpoint"];
  let answered = false;
  let cardNote = "The identity did not publish an endpoint.";
  try {
    if (endpoint) {
      const url = new URL(endpoint);
      if (live && url.protocol !== "https:") throw new Error("The ENS endpoint must use HTTPS.");
      const path = live ? url.href : url.pathname;
      if (!live && !/^\/a2a\/[a-z]+$/.test(path)) throw new Error("The catalog endpoint is invalid.");
      const card = await api<{ name: string; records: Record<string, string> }>(path);
      if (card.name !== name || !card.records) throw new Error("The endpoint did not identify itself as the requested agent.");
      answered = true;
      cardNote = `Endpoint answered at ${url.pathname}. Capabilities: ${card.records["agent.capabilities"] || "—"}.`;
    }
  } catch (error) {
    cardNote = error instanceof Error ? error.message : "The endpoint did not answer.";
  }
  return {
    ok: answered,
    title: live ? "Read from ENS" : "Read from the published catalog",
    lines: [
      live
        ? `${name} resolved through the Universal Resolver on chain ${resolved.chainId}.`
        : `${name} was not found on ENS${resolved.chainError ? ` (${resolved.chainError})` : ""}. The records below are RECLAIM's published catalog, not a chain registration.`,
      `Payment chain ${resolved.records?.["agent.payment.chain"] || "—"}.`,
      `Payment address ${resolved.records?.["agent.payment.address"] || "—"}.`,
      cardNote,
    ],
    network: live ? `ENS chain ${resolved.chainId}` : "Published registry, ENS read attempted",
  };
}

export async function quoteSwap(): Promise<ResultSpec> {
  const quoted = await api<QuoteResponse>("/api/swaps/quote", {
    method: "POST",
    body: JSON.stringify({ amount: "0.05", slippage: 0.5 }),
  });
  const live = quoted.quote.source === "uniswap" && quoted.quote.executable;
  const output = quoted.assessment.outputAmount;
  return {
    ok: live,
    title: live ? "Uniswap quote" : "Experimental quote",
    lines: [
      quoted.assessment.summary,
      output ? `Quoted output ${Number(output) / 1e6} USDC for 0.05 ETH on Sepolia.` : "No output amount was returned.",
      "This does not spend HBAR and does not fund the Hedera escrow.",
    ],
    network: live ? "Sepolia, Uniswap Trading API" : "Local estimate, not a route",
  };
}

export async function studioStatus(sample = "Tell the team the launch moved."): Promise<ResultSpec> {
  const alice = await api<{ allowed: boolean; reason: string }>(`/api/studio/access?user_id=alice`);
  const bob = await api<{ allowed: boolean; reason: string }>(`/api/studio/access?user_id=bob`);
  const aliceDraft = await draft("alice", sample);
  const bobDraft = await draft("bob", sample);
  return {
    ok: true,
    title: "Studio checked the pass",
    lines: [
      `Alice: ${alice.allowed ? "allowed" : "refused"}. ${alice.reason}`,
      `Alice draft: ${aliceDraft}`,
      `Bob: ${bob.allowed ? "allowed" : "refused"}. ${bob.reason}`,
      `Bob draft: ${bobDraft}`,
    ],
    network: "Server-side entitlement check",
  };
}

async function draft(userId: string, prompt: string) {
  try {
    const result = await api<{ text: string; source: string }>("/api/studio/draft", {
      method: "POST",
      body: JSON.stringify({ user_id: userId, prompt }),
    });
    return `${result.source}: ${result.text.slice(0, 140)}`;
  } catch (error) {
    return error instanceof Error ? error.message : "Refused.";
  }
}

export async function verifyMonolith(): Promise<ResultSpec> {
  const [listing, refund] = await Promise.all([campaignListing(), campaignRefund()]);
  const { seller, buyer, moved } = await transferStatus(listing);
  const verified = moved && refund.status === "refunded";
  return {
    ok: verified,
    title: verified ? "The monopoly breaks" : "Not yet",
    lines: verified
      ? [
          `Auditor verified Guardian’s refund and the pass transfer to ${listing.buyer}.`,
          "The pass, not the costume, decided the door.",
          "Aurelia takes the lights back.",
        ]
      : [
          "The access has not moved.",
          `${listing.seller}: ${seller.reason}`,
          `${listing.buyer}: ${buyer.reason}`,
          "Finish the Exchange settlement before the Monolith yields.",
        ],
    network: "Server-side entitlement check",
  };
}

export async function loadHistory() {
  return api<Activity[]>("/api/activity");
}

export async function loadWallet() {
  return api<Dashboard>(`/api/dashboard?user_id=${ALICE}`);
}
