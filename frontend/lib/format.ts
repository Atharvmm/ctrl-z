const LABELS: Record<string, string> = {
  created: "Awaiting payment",
  funded: "Protected",
  delivered: "Delivered",
  disputed: "Disputed",
  refunded: "Recovered",
  released: "Paid out",
  active: "Open",
  listed: "Listed",
  live: "Active",
  accepted: "Offer accepted",
  funded_listing: "Funded",
  settled: "Settled",
  cancelled: "Ended",
};

export function statusLabel(status: string) {
  return LABELS[status] || status;
}

export function shortAddress(value: string) {
  if (!value) return "";
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

export function formatToken(amount: string | null, decimals: number) {
  if (!amount) return "—";
  const negative = amount.startsWith("-");
  const digits = negative ? amount.slice(1) : amount;
  const padded = digits.padStart(decimals + 1, "0");
  const whole = padded.slice(0, -decimals) || "0";
  const fraction = padded.slice(-decimals).replace(/0+$/, "");
  const text = fraction ? `${whole}.${fraction.slice(0, 2)}` : whole;
  return negative ? `-${text}` : text;
}
