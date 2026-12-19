import { useEffect, useRef, useState } from "react";
import { api } from "../lib/api";
import type { Device, TvState } from "../types/tv";
export function useTv() {
  const [tv, setTv] = useState<TvState | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [devices, setDevices] = useState<Device[] | null>(null);
  const locked = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const state = await api<TvState>("status", undefined, controller.signal);
        if (!controller.signal.aborted) {
          setTv(state);
        }
      } catch {
        if (!controller.signal.aborted) {
          setTv(null);
          setError("Ingen kontakt med servern. Försöker igen…");
        }
      } finally {
        if (!controller.signal.aborted) {
          timer = setTimeout(poll, 2000);
        }
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, []);
  async function run(task: () => Promise<void>) {
    if (locked.current) {
      return;
    }
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Något gick fel.");
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  return {
    tv,
    error,
    busy,
    devices,
    command: (action: string, value?: unknown) => {
      return run(async () => {
        setTv(await api<TvState>("command", { action, value }));
      });
    },
    connect: (host: string) => {
      return run(async () => {
        setTv(await api<TvState>("connect", { host }));
      });
    },
    discover: () => {
      return run(async () => {
        setDevices(await api<Device[]>("discover"));
      });
    },
  };
}
