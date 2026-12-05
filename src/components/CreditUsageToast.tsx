import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

interface CreditUsage {
  used: number;
  remaining: number;
}

export function CreditUsageToast() {
  const { t } = useLanguage();
  const [usage, setUsage] = useState<CreditUsage | null>(null);

  useEffect(() => {
    let timeoutId: number | undefined;
    const handleChange = (event: Event) => {
      const detail = (event as CustomEvent<CreditUsage | undefined>).detail;
      if (!detail) return;
      setUsage(detail);
      if (timeoutId) window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => setUsage(null), 4500);
    };
    window.addEventListener('credits:changed', handleChange);
    return () => {
      window.removeEventListener('credits:changed', handleChange);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  if (!usage) return null;

  return (
    <div className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-xl border border-green-200 bg-white px-4 py-3 shadow-lg" role="status">
      <CheckCircle2 size={19} className="text-green-600" />
      <div className="text-sm">
        <p className="font-semibold text-gray-900">-{usage.used} {t('credits.used')}</p>
        <p className="text-gray-500">{t('credits.balanceAfter')}: {usage.remaining}</p>
      </div>
    </div>
  );
}
