"use client";

import Link from "next/link";
import { usePersona } from "@/app/providers";

const STEPS = [
  {
    n: "01",
    title: "Pay into protection",
    body: "The money waits. The seller is paid when they deliver, and not before.",
  },
  {
    n: "02",
    title: "Keep the receipt useful",
    body: "A subscription becomes an access pass. The product checks it before letting anyone in.",
  },
  {
    n: "03",
    title: "Leave when you want",
    body: "An agent finds a buyer, the pass changes hands, and you get the price minus a small fee.",
  },
];

export default function HomePage() {
  const { setUserId } = usePersona();

  return (
    <div className="pb-8">
      <section className="overflow-hidden rounded-[28px] bg-charcoal text-paper">
        <div className="grid gap-10 px-8 py-12 md:grid-cols-[1.2fr_0.8fr] md:px-12 md:py-16">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-lime">Purchase protection</p>
            <h1 className="mt-4 max-w-xl font-serif text-5xl leading-[1.05] md:text-6xl">
              Spending, with a way back.
            </h1>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-[#d9d4c8]">
              RECLAIM holds a payment until the seller delivers, and resells access you no longer need. The agent finds the buyer. The contract moves the money.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/dashboard"
                onClick={() => setUserId("alice")}
                className="rounded-full bg-lime px-5 py-2.5 text-sm font-medium text-ink"
              >
                Open Alice&apos;s account
              </Link>
              <Link href="/marketplace" className="rounded-full border border-[#3a3d34] px-5 py-2.5 text-sm">
                See the marketplace
              </Link>
            </div>
          </div>
          <Receipt />
        </div>
      </section>

      <section className="mt-14 grid gap-8 md:grid-cols-3">
        {STEPS.map((step) => (
          <div key={step.n}>
            <p className="font-serif text-3xl text-muted">{step.n}</p>
            <h2 className="mt-3 text-lg font-medium">{step.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
          </div>
        ))}
      </section>

      <section className="mt-16 grid gap-6 md:grid-cols-2">
        <article className="rounded-2xl border border-line bg-sheet p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Protected checkout</p>
          <h2 className="mt-3 font-serif text-3xl">If it never arrives, the money returns.</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Alice paid 100 HBAR for onboarding that was due last week. Guardian can see the deadline has passed, and the contract will only release a refund when that is actually true.
          </p>
          <Link href="/checkout" className="mt-5 inline-block text-sm font-medium underline decoration-lime decoration-2 underline-offset-4">
            Start a protected payment
          </Link>
        </article>
        <article className="rounded-2xl border border-line bg-sheet p-6">
          <p className="text-xs uppercase tracking-[0.16em] text-muted">Recovery</p>
          <h2 className="mt-3 font-serif text-3xl">Unused access can find a new owner.</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Four months into an annual pass, Alice set a floor of 60 HBAR. Offers came in at 50, 58, and 64. The broker takes the one that clears the floor.
          </p>
          <Link href="/agents" className="mt-5 inline-block text-sm font-medium underline decoration-lime decoration-2 underline-offset-4">
            Watch the agents
          </Link>
        </article>
      </section>

      <section className="mt-16">
        <p className="text-xs uppercase tracking-[0.16em] text-muted">Agents</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">
          {[
            ["guardian.reclaim.eth", "Watches deadlines and submits refunds the contract already allows."],
            ["broker.reclaim.eth", "Reads offers and accepts the best price above your minimum. Fee 2%."],
            ["auditor.reclaim.eth", "Checks the pass is still valid before access changes hands."],
          ].map(([name, body]) => (
            <div key={name} className="border-t border-ink pt-4">
              <p className="font-medium">{name}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <p className="mt-16 text-sm text-muted">
        Payments settle on Hedera. Agents are discovered through ENS. A separate Sepolia checkout can convert ETH through Uniswap before funding an escrow on that network.
      </p>
    </div>
  );
}

function Receipt() {
  const rows = [
    ["Best offer", "64.00"],
    ["Broker fee, 2%", "1.28"],
    ["Alice receives", "62.72"],
  ];
  return (
    <div className="self-end rounded-2xl bg-sheet p-6 text-ink">
      <p className="text-xs uppercase tracking-[0.16em] text-muted">Annual Pro · resale</p>
      <p className="mt-4 font-serif text-2xl">Four months used. Eight left.</p>
      <dl className="mt-6 space-y-3 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between border-b border-line pb-2">
            <dt className="text-muted">{label}</dt>
            <dd className="num font-medium">{value} HBAR</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-muted">
        Bob receives the pass and can open Studio immediately. Alice&apos;s access ends in the same step.
      </p>
    </div>
  );
}
