"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { usePersona } from "@/app/providers";
import { cn } from "@/lib/cn";
import { shortAddress } from "@/lib/format";
import { hederaTestnet } from "@/lib/hedera";

const LINKS = [
  { href: "/dashboard", label: "Account" },
  { href: "/checkout", label: "Checkout" },
  { href: "/marketplace", label: "Marketplace" },
  { href: "/agents", label: "Recovery" },
  { href: "/studio", label: "Studio" },
  { href: "/merchant", label: "Merchant" },
  { href: "/activity", label: "Activity" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { users, userId, setUserId, apiError } = usePersona();
  const switchers = users.filter((user) => user.switcher);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-line bg-sheet">
        <div className="mx-auto max-w-6xl px-4 sm:px-5">
          <div className="flex items-center gap-3 py-3">
            <Link href="/?resume=1" className="flex shrink-0 items-center gap-2 text-sm font-semibold hover:underline">
              <span aria-hidden="true" className="grid h-6 w-6 place-items-center rounded-sm bg-ink text-lime">←</span>
              Back to game
            </Link>
            <nav className="hidden min-w-0 flex-1 items-center gap-1 text-sm md:flex">
              {LINKS.map((link) => (
                <NavLink key={link.href} href={link.href} active={pathname === link.href} label={link.label} />
              ))}
            </nav>
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <div className="flex rounded-full border border-line bg-paper p-0.5 sm:p-1">
                {switchers.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    onClick={() => setUserId(user.id)}
                    className={cn(
                      "rounded-full px-2 py-1 text-sm sm:px-3",
                      user.id === userId ? "bg-ink text-paper" : "text-muted",
                    )}
                  >
                    {user.id === "studio" ? "Studio" : user.name.split(" ")[0]}
                  </button>
                ))}
              </div>
              <WalletButton />
            </div>
          </div>
          <nav className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-3 text-sm md:hidden">
            {LINKS.map((link) => (
              <NavLink key={link.href} href={link.href} active={pathname === link.href} label={link.label} />
            ))}
          </nav>
        </div>
      </header>
      {apiError ? (
        <div className="bg-clay px-5 py-2 text-center text-sm text-white">
          The API is not running. Start it with <span className="font-medium">npm run dev</span> from the project root.
        </div>
      ) : null}
      <main className="mx-auto max-w-6xl px-5 py-10">{children}</main>
    </div>
  );
}

function NavLink({ href, active, label }: { href: string; active: boolean; label: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "shrink-0 rounded-full px-3 py-1.5 whitespace-nowrap",
        active ? "bg-ink text-paper" : "text-muted hover:text-ink",
      )}
    >
      {label}
    </Link>
  );
}

function WalletButton() {
  const { address, isConnected, chainId } = useAccount();
  const { connect, connectors, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain } = useSwitchChain();

  if (!isConnected) {
    return (
      <button
        type="button"
        onClick={() => connect({ connector: connectors[0] })}
        className="rounded-full border border-line px-3 py-1.5 text-sm hover:bg-paper"
      >
        {isPending ? "…" : (
          <>
            <span className="sm:hidden">Connect</span>
            <span className="hidden sm:inline">Connect wallet</span>
          </>
        )}
      </button>
    );
  }

  const onHedera = chainId === hederaTestnet.id;
  return (
    <div className="flex items-center gap-2 text-sm">
      {!onHedera ? (
        <button
          type="button"
          className="rounded-full bg-lime px-3 py-1.5"
          onClick={() => switchChain({ chainId: hederaTestnet.id })}
        >
          Switch to Hedera
        </button>
      ) : null}
      <button type="button" onClick={() => disconnect()} className="rounded-full border border-line px-3 py-1.5" title={error?.message}>
        {shortAddress(address || "")}
      </button>
    </div>
  );
}
