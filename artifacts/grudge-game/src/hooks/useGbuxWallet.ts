import { useCallback, useEffect, useState } from "react";
import {
  connectSolanaWallet,
  disconnectSolanaWallet,
  fetchGbuxBalance,
  formatGbuxShort,
  getWalletAddress,
  getSolanaProvider,
} from "@/lib/gbuxWallet";

export interface GbuxWalletState {
  address: string | null;
  balance: number | null;
  connecting: boolean;
  loadingBalance: boolean;
  hasProvider: boolean;
  shortBalance: string;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
  refresh: () => Promise<void>;
}

export function useGbuxWallet(): GbuxWalletState {
  const [address, setAddress] = useState<string | null>(() => getWalletAddress());
  const [balance, setBalance] = useState<number | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [loadingBalance, setLoadingBalance] = useState(false);
  const [hasProvider, setHasProvider] = useState(() => !!getSolanaProvider());

  const refresh = useCallback(async () => {
    const addr = getWalletAddress();
    setAddress(addr);
    if (!addr) {
      setBalance(null);
      return;
    }
    setLoadingBalance(true);
    try {
      setBalance(await fetchGbuxBalance(true));
    } finally {
      setLoadingBalance(false);
    }
  }, []);

  useEffect(() => {
    setHasProvider(!!getSolanaProvider());
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const provider = getSolanaProvider();
    if (!provider?.on) return;

    const onAccount = () => {
      void refresh();
    };
    provider.on("accountChanged", onAccount);
    return () => {
      provider.removeListener?.("accountChanged", onAccount);
    };
  }, [refresh]);

  const connect = useCallback(async () => {
    setConnecting(true);
    try {
      await connectSolanaWallet();
      await refresh();
    } finally {
      setConnecting(false);
    }
  }, [refresh]);

  const disconnect = useCallback(async () => {
    await disconnectSolanaWallet();
    setAddress(null);
    setBalance(null);
  }, []);

  return {
    address,
    balance,
    connecting,
    loadingBalance,
    hasProvider,
    shortBalance: balance == null ? "—" : formatGbuxShort(balance),
    connect,
    disconnect,
    refresh,
  };
}