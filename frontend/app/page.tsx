"use client";

import dynamic from "next/dynamic";

const GameApp = dynamic(() => import("@/game/ui/GameApp"), {
  ssr: false,
  loading: () => (
    <div className="grid h-screen place-items-center bg-[#14231e] text-sm text-[#C5FA83]">Waking Aurelia…</div>
  ),
});

export default function HomePage() {
  return <GameApp />;
}
