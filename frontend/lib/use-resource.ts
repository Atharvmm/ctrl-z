"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { usePersona } from "@/app/providers";

export function useResource<T>(path: string | null) {
  const { refreshKey } = usePersona();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    api<T>(path)
      .then((value) => {
        if (!cancelled) {
          setData(value);
          setError(null);
        }
      })
      .catch((reason: Error) => {
        if (!cancelled) setError(reason.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [path, refreshKey]);

  return { data, error, loading };
}

export async function run<T>(action: () => Promise<T>, setError: (message: string | null) => void) {
  try {
    setError(null);
    return await action();
  } catch (reason) {
    setError(reason instanceof ApiError ? reason.message : "Something went wrong.");
    return null;
  }
}
