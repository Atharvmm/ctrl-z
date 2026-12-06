"use client";

import { usePathname } from "next/navigation";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { WagmiProvider } from "wagmi";
import { Shell } from "@/components/shell";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";
import { wagmiConfig } from "@/lib/wallet";

const queryClient = new QueryClient();

type PersonaValue = {
  userId: string;
  user: User | null;
  users: User[];
  setUserId: (id: string) => void;
  refreshKey: number;
  refresh: () => void;
  apiError: string | null;
};

const PersonaContext = createContext<PersonaValue | null>(null);

export function usePersona() {
  const value = useContext(PersonaContext);
  if (!value) throw new Error("usePersona must be used inside Providers");
  return value;
}

function PersonaProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserIdState] = useState("alice");
  const [users, setUsers] = useState<User[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [apiError, setApiError] = useState<string | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem("reclaim.user");
    if (stored) setUserIdState(stored);
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<User[]>("/api/users")
      .then((rows) => {
        if (cancelled) return;
        setUsers(rows);
        setApiError(null);
      })
      .catch((error: Error) => {
        if (!cancelled) setApiError(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const setUserId = (id: string) => {
    setUserIdState(id);
    window.localStorage.setItem("reclaim.user", id);
  };

  const value = useMemo<PersonaValue>(
    () => ({
      userId,
      user: users.find((item) => item.id === userId) || null,
      users,
      setUserId,
      refreshKey,
      refresh: () => setRefreshKey((key) => key + 1),
      apiError,
    }),
    [userId, users, refreshKey, apiError],
  );

  return <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>;
}

function Frame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/") return <>{children}</>;
  return <Shell>{children}</Shell>;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <PersonaProvider>
          <Frame>{children}</Frame>
        </PersonaProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}
