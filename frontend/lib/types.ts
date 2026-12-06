export type User = {
  id: string;
  name: string;
  role: "customer" | "merchant" | "agent" | string;
  wallet: string;
  balance: string;
  switcher: boolean;
};

export type Purchase = {
  id: number;
  product: string;
  productId: number;
  kind: string;
  customerId: string;
  customer: string;
  merchantId: string;
  merchant: string;
  amount: string;
  status: string;
  deadlineLabel: string;
  createdLabel: string;
  conditions: string;
  evidence: string | null;
  refundEligible: boolean;
  refundReason: string;
  txRef: string | null;
};

export type Entitlement = {
  id: number;
  product: string;
  slug: string;
  ownerId: string;
  owner: string;
  issuedLabel: string;
  expiresLabel: string;
  revoked: boolean;
  transferable: boolean;
  remaining: string;
  price: string;
  active: boolean;
  lockedListingId: number | null;
};

export type Offer = {
  id: number;
  buyerId: string;
  buyer: string;
  price: string;
  active: boolean;
  note: string | null;
  aboveMinimum: boolean;
  expiresLabel: string;
};

export type Listing = {
  id: number;
  entitlementId: number;
  product: string;
  sellerId: string;
  seller: string;
  buyerId: string | null;
  buyer: string | null;
  minPrice: string;
  price: string | null;
  status: string;
  expiresLabel: string;
  remaining: string;
  originalPrice: string | null;
  transferConfirmed: boolean;
  acceptedOfferId: number | null;
  fee: string;
  proceeds: string;
  offers: Offer[];
};

export type Product = {
  id: number;
  slug: string;
  name: string;
  summary: string;
  price: string;
  durationDays: number;
  deliveryDays: number;
  transferable: boolean;
  autoFulfill: boolean;
  kind: string;
};

export type Dashboard = {
  user: User;
  clock: { unix: number; label: string };
  role: string;
  stats: Record<string, string>;
  purchases?: Purchase[];
  entitlements?: Entitlement[];
  awaitingPayment?: Listing[];
  products?: Product[];
};

export type Activity = {
  id: number;
  atLabel: string;
  actor: string;
  kind: string;
  action: string;
  summary: string;
  txRef: string | null;
  explorer: string | null;
};

export type AgentRecord = {
  name: string;
  source: string;
  records: Record<string, string>;
  chainId?: number;
  chainError?: string | null;
};

export type AgentRun = {
  id: number;
  source: string;
  narration: string;
  atLabel: string;
  trace: { tool: string; ok: boolean; summary: string; origin?: string }[];
};

export type QuoteResponse = {
  request: { amount: string; tokenIn: string; tokenOut: string; tokenInChainId: number };
  quote: {
    source: string;
    executable: boolean;
    routing?: string;
    permitData?: {
      domain: Record<string, unknown>;
      types: Record<string, { name: string; type: string }[]>;
      values: Record<string, unknown>;
    } | null;
    quote?: { output?: { amount?: string; decimals?: number } };
    reason?: string;
  };
  assessment: {
    worthwhile: boolean;
    executable: boolean;
    outputAmount: string | null;
    summary: string;
    slippage: number;
  };
};

export type Health = {
  ok: boolean;
  chainMode: string;
  refundWallet: string | null;
  uniswap: boolean;
  gemini: boolean;
  ensChainId: number;
  contracts: { escrow: string | null; token: string | null; marketplace: string | null };
};
