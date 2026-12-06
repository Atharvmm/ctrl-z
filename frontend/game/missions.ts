import { api } from "@/lib/api";
import { hashscan } from "@/lib/hedera";
import type { Activity, AgentRecord, AgentRun, Dashboard, Listing, Purchase, QuoteResponse } from "@/lib/types";
import type { ResultSpec } from "./store";

const ALICE = "alice";

export async function inspectRefund(): Promise<string> {
  const dash = await api<Dashboard>(`/api/dashboard?user_id=${ALICE}`);
  const purchase = (dash.purchases || []).find((item) => item.product === "Priority onboarding");
  if (!purchase) return "The prepared ledger has no Priority onboarding payment.";
  return `${purchase.product} is ${purchase.status}. Amount ${purchase.amount} HBAR. Deadline ${purchase.deadlineLabel}. ${purchase.refundReason} ${purchase.conditions}`;
}

export async function authorizeRefund(): Promise<ResultSpec> {
  const dash = await api<Dashboard>(`/api/dashboard?user_id=${ALICE}`);
  const purchases = dash.purchases || [];
  const purchase = purchases.find((item) => item.refundEligible);
  const onboarding = purchases.find((item) => item.product === "Priority onboarding");
  if (!purchase && onboarding?.status === "refunded") {
    return {
      ok: true,
      title: "Already returned",
      lines: [
        "Priority onboarding is already refunded on this ledger. Alice Chen has the 100.00 HBAR back.",
        "No second refund was sent, and no transaction hash was invented.",
      ],
      network: "Coordinator, same rules as PurchaseEscrow",
    };
  }
  if (!purchase) {
    return {
      ok: false,
      title: "Nothing to refund",
      lines: [
        onboarding
          ? `Priority onboarding is ${onboarding.status}. ${onboarding.refundReason}`
          : "Guardian found no Priority onboarding payment. A refund is not invented to keep the scene moving.",
      ],
      network: "Hedera testnet",
    };
  }
  const updated = await api<Purchase>(`/api/purchases/${purchase.id}/refund`, {
    method: "POST",
    body: JSON.stringify({ user_id: ALICE }),
  });
  const explorer = hashscan(updated.txRef);
  const onChain = Boolean(updated.txRef && updated.txRef.startsWith("0x"));
  return {
    ok: true,
    title: "Refund settled",
    lines: [
      `${updated.amount} HBAR returned to ${updated.customer}.`,
      onChain
        ? "Hedera returned a transaction hash. The link below opens HashScan."
        : "The coordinator applied the contract rules and did not return a Hedera hash, so none is shown. Set CHAIN_MODE, the escrow address, and an agent key before this step is a testnet transaction.",
    ],
    tx: updated.txRef,
    explorer,
    network: onChain ? "Hedera testnet" : "Coordinator, same rules as PurchaseEscrow",
  };
}

export async function negotiate(): Promise<ResultSpec> {
  const run = await api<AgentRun>("/api/agents/run", { method: "POST" });
  const listings = await api<Listing[]>("/api/listings");
  const listing = listings.find((item) => item.product === "Annual Pro");
  const offers = (listing?.offers || []).map((offer) => `${offer.buyer} offered ${offer.price} HBAR. ${offer.note || ""}`.trim());
  return {
    ok: true,
    title: "Broker finished the round",
    lines: [
      run.narration,
      ...offers,
      listing
        ? `Listing is ${listing.status}. ${listing.price ? `Accepted price ${listing.price} HBAR.` : `Minimum ${listing.minPrice} HBAR.`}`
        : "No Annual Pro listing is open.",
      "Lane, Moss, and Bob are simulated buyer agents in the prepared ledger. They are not external customers.",
    ],
    network: "Prepared demo ledger",
  };
}

export async function settleResale(): Promise<ResultSpec> {
  const listings = await api<Listing[]>("/api/listings");
  const listing = listings.find((item) => item.product === "Annual Pro");
  if (!listing) {
    return { ok: false, title: "No listing", lines: ["Annual Pro is not listed."], network: "Prepared demo ledger" };
  }
  if (listing.status === "settled") {
    return { ok: true, title: "Already settled", lines: ["The pass has already moved. Studio access follows the current owner."], network: "Prepared demo ledger" };
  }
  if (listing.status !== "accepted" && listing.status !== "funded") {
    return {
      ok: false,
      title: "No accepted offer",
      lines: [`The listing is ${listing.status}. Let Broker negotiate before anyone is paid.`],
      network: "Prepared demo ledger",
    };
  }
  const buyer = listing.buyerId || "bob";
  const settled = await api<Listing>(`/api/listings/${listing.id}/buy`, {
    method: "POST",
    body: JSON.stringify({ user_id: buyer }),
  });
  const alice = await api<{ allowed: boolean; reason: string }>(`/api/studio/access?user_id=alice`);
  const bob = await api<{ allowed: boolean; reason: string }>(`/api/studio/access?user_id=bob`);
  const moved = alice.allowed === false && bob.allowed === true;
  return {
    ok: moved,
    title: moved ? "Pass transferred" : "Settlement did not move access",
    lines: [
      `Sale price ${settled.price || "64.00"} HBAR. Fee 1.28 HBAR. Seller proceeds 62.72 HBAR.`,
      `Alice: ${alice.allowed ? "still has Studio" : alice.reason}`,
      `Bob: ${bob.allowed ? "Studio is open" : bob.reason}`,
      "The buyer agents in this prepared story are simulated. The access check is server-side.",
    ],
    tx: null,
    network: "Coordinator marketplace rules, matching RecoveryMarketplace",
  };
}

export async function discover(name: string): Promise<ResultSpec> {
  const resolved = await api<AgentRecord>(`/api/agents/resolve?name=${encodeURIComponent(name)}`);
  const slug = name.split(".")[0];
  let endpoint = resolved.records?.["agent.endpoint"] || "";
  let cardNote = "The endpoint did not answer.";
  try {
    const card = await api<{ name: string; records: Record<string, string> }>(`/a2a/${slug}`);
    endpoint = card.records["agent.endpoint"] || endpoint;
    const url = new URL(endpoint);
    cardNote = `Endpoint answered at ${url.pathname}. Capabilities: ${card.records["agent.capabilities"] || "—"}. Payment ${card.records["agent.payment.chain"] || "—"} / ${card.records["agent.payment.address"] || "—"}.`;
  } catch (error) {
    cardNote = error instanceof Error ? error.message : "The endpoint refused the call.";
  }
  const live = resolved.source === "ens";
  return {
    ok: Boolean(resolved.records && Object.keys(resolved.records).length) && cardNote.startsWith("Endpoint answered"),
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

export async function studioStatus(): Promise<ResultSpec> {
  const alice = await api<{ allowed: boolean; reason: string }>(`/api/studio/access?user_id=alice`);
  const bob = await api<{ allowed: boolean; reason: string }>(`/api/studio/access?user_id=bob`);
  const sample = "Tell the team the launch moved.";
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
  const alice = await api<{ allowed: boolean; reason: string }>(`/api/studio/access?user_id=alice`);
  const bob = await api<{ allowed: boolean; reason: string }>(`/api/studio/access?user_id=bob`);
  const moved = !alice.allowed && bob.allowed;
  return {
    ok: moved,
    title: moved ? "The monopoly breaks" : "Not yet",
    lines: moved
      ? [
          "Auditor read the server. Alice cannot open Studio. Bob can.",
          "The pass, not the costume, decided the door.",
          "Aurelia takes the lights back.",
        ]
      : [
          "The access has not moved.",
          `Alice: ${alice.reason}`,
          `Bob: ${bob.reason}`,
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
