'use client';

import { createContext, useContext, type ReactNode } from 'react';

import type { SafeAuthContext } from './auth-api';

export interface FirmValue {
  orgId: string;
  firm: SafeAuthContext['memberships'][number];
  identity: SafeAuthContext['identity'];
  /** Shapes the screen only. The server checks every request again. */
  can: (permission: string) => boolean;
}

const FirmContext = createContext<FirmValue | null>(null);

export function FirmProvider({ value, children }: { value: FirmValue; children: ReactNode }) {
  return <FirmContext.Provider value={value}>{children}</FirmContext.Provider>;
}

export function useFirm(): FirmValue {
  const value = useContext(FirmContext);
  if (!value) throw new Error('useFirm must be used inside a firm page.');
  return value;
}
