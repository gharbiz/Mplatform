import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

export const CREDIT_COSTS = {
  icp: 80,
  marketingStrategy: 50,
  contentCreation: 50,
  smmStrategy: 20,
} as const;

export const INSUFFICIENT_CREDITS_MESSAGE = 'Crédits insuffisants. Rechargez votre compte pour continuer.';

export function isInsufficientCreditsError(error: unknown): boolean {
  return error instanceof Error && (
    error.message === INSUFFICIENT_CREDITS_MESSAGE ||
    error.message === 'INSUFFICIENT_CREDITS'
  );
}

export function announceCreditsChanged(usage?: { used: number; remaining: number }): void {
  window.dispatchEvent(new CustomEvent('credits:changed', { detail: usage }));
}

export function useCreditBalance() {
  const [credits, setCredits] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      setCredits(null);
      return null;
    }
    const { data } = await supabase
      .from('user_credits')
      .select('credits')
      .eq('user_id', session.user.id)
      .maybeSingle();
    const nextCredits = data?.credits ?? 0;
    setCredits(nextCredits);
    return nextCredits;
  }, []);

  useEffect(() => {
    refresh();
    const handleChange = () => { refresh(); };
    window.addEventListener('credits:changed', handleChange);
    return () => window.removeEventListener('credits:changed', handleChange);
  }, [refresh]);

  return { credits, refresh };
}

export function parseCreditError(responseStatus: number, errorValue: unknown): Error {
  if (responseStatus === 402 || errorValue === 'INSUFFICIENT_CREDITS' || errorValue === INSUFFICIENT_CREDITS_MESSAGE) {
    return new Error(INSUFFICIENT_CREDITS_MESSAGE);
  }
  return new Error(typeof errorValue === 'string' ? errorValue : 'Generation failed');
}
