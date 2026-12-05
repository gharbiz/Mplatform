import { Wallet, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../lib/i18n';

interface InsufficientCreditsModalProps {
  open: boolean;
  onClose: () => void;
}

export function InsufficientCreditsModal({ open, onClose }: InsufficientCreditsModalProps) {
  const navigate = useNavigate();
  const { t } = useLanguage();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-labelledby="credits-modal-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100">
            <Wallet size={22} className="text-amber-700" />
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700" aria-label={t('credits.close')}>
            <X size={20} />
          </button>
        </div>
        <h2 id="credits-modal-title" className="mt-5 text-xl font-bold text-gray-900">{t('credits.insufficient')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-600">{t('credits.insufficientDesc')}</p>
        <div className="mt-6 flex gap-3">
          <button onClick={onClose} className="flex-1 rounded-xl border border-gray-200 px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50">{t('credits.close')}</button>
          <button onClick={() => navigate('/dashboard/balance')} className="flex-1 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700">{t('credits.recharge')}</button>
        </div>
      </div>
    </div>
  );
}
