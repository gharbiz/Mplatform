import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Lightbulb, Trash2, ChevronRight, Globe, Calendar, Search, Phone, Target } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../lib/i18n';

interface SavedStrategy {
  id: string;
  business_name: string;
  website: string;
  strategy_data: Record<string, unknown>;
  created_at: string;
  business_id: string | null;
}

const L = {
  fr: {
    title: 'Stratégies marketing',
    subtitle: 'Une stratégie par client : cible, canaux, tactiques et kit de prospection prêts à l\'emploi.',
    create: 'Nouvelle stratégie',
    search: 'Rechercher un client ou un site…',
    emptyTitle: 'Transformons votre client idéal en stratégie gagnante.',
    emptyDesc: 'Créez votre première stratégie marketing à partir du site web de votre client : l\'IA génère la cible, les canaux et le kit de prospection.',
    noResult: 'Aucune stratégie ne correspond à cette recherche.',
    tactics: 'tactiques',
    confirmDel: 'Supprimer définitivement la stratégie de « {name} » ?\n\nAttention : toutes les données liées à ce client seront aussi supprimées :\n• profil client idéal (ICP)\n• analyse SMM : TAM, SAM, SOM et buyer personas\n• scan technologique\n• versions de stratégie avancée\n\nCette action est irréversible.',
    del: 'Supprimer',
    open: 'Ouvrir',
    count: '{n} stratégie(s)',
    playbook: 'Playbook leads',
  },
  en: {
    title: 'Marketing strategies',
    subtitle: 'One strategy per client: target, channels, tactics and a ready-to-use prospecting kit.',
    create: 'New strategy',
    search: 'Search a client or website…',
    emptyTitle: 'Now let\'s turn your ideal customer into a winning strategy.',
    emptyDesc: 'Create your first marketing strategy from your client\'s website: the AI generates the target, channels and prospecting kit.',
    noResult: 'No strategy matches this search.',
    tactics: 'tactics',
    confirmDel: 'Permanently delete the strategy for "{name}"?\n\nWarning: all data linked to this client will also be deleted:\n• ideal customer profile (ICP)\n• SMM analysis: TAM, SAM, SOM and buyer personas\n• technology scan\n• advanced strategy versions\n\nThis cannot be undone.',
    del: 'Delete',
    open: 'Open',
    count: '{n} strategy(ies)',
    playbook: 'Lead playbook',
  },
};

const channelName = (ch: string) => ch.replace(/\s*\(.*\)\s*$/, '').trim();

export function MarketingStrategiesPage() {
  const navigate = useNavigate();
  const { lang } = useLanguage();
  const l = L[lang === 'en' ? 'en' : 'fr'];
  const [strategies, setStrategies] = useState<SavedStrategy[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    supabase
      .from('marketing_strategies')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data }) => {
        setStrategies(data ?? []);
        setIsLoading(false);
      });
  }, []);

  const handleDelete = async (id: string) => {
    const target = strategies.find(s => s.id === id);
    if (!confirm(l.confirmDel.replace('{name}', target?.business_name ?? ''))) return;
    await supabase.from('marketing_strategies').delete().eq('id', id);
    setStrategies(prev => prev.filter(s => s.id !== id));
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(lang === 'en' ? 'en-GB' : 'fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

  const getChannels = (s: SavedStrategy): string[] => {
    const channels = s.strategy_data?.channels as Record<string, unknown> | undefined;
    return Array.isArray(channels?.primary) ? (channels!.primary as unknown[]).filter((c): c is string => typeof c === 'string') : [];
  };
  const getTacticCount = (s: SavedStrategy): number => (Array.isArray(s.strategy_data?.tactics) ? (s.strategy_data.tactics as unknown[]).length : 0);
  const getJobTitle = (s: SavedStrategy): string => {
    const kit = s.strategy_data?.prospectingKit as Record<string, unknown> | undefined;
    return typeof kit?.prospectJobTitle === 'string' ? kit.prospectJobTitle : '';
  };
  const getPositioning = (s: SavedStrategy): string => {
    const sa = s.strategy_data?.siteAnalysis as Record<string, unknown> | undefined;
    if (typeof sa?.positioning === 'string') return sa.positioning;
    const icp = s.strategy_data?.icp as { description?: { overview?: string } } | undefined;
    return icp?.description?.overview ?? '';
  };
  const hasPlaybook = (s: SavedStrategy) => !!s.strategy_data?.leadGenPlaybook;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return strategies;
    return strategies.filter(s => `${s.business_name} ${s.website}`.toLowerCase().includes(q));
  }, [strategies, query]);

  return (
    <div className="p-5 sm:p-8 max-w-screen-xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{l.title}</h1>
          <p className="text-sm text-gray-500 mt-1">{l.subtitle}</p>
        </div>
        <button
          onClick={() => navigate('/strategy')}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-500 hover:bg-green-600 text-white text-sm font-semibold rounded-xl transition-colors"
        >
          <Plus size={18} />
          {l.create}
        </button>
      </div>
      <p className="text-sm text-gray-400 mb-6 flex items-center gap-2">
        <span className="px-2 py-0.5 bg-blue-50 text-blue-600 text-xs font-semibold rounded-full">Inception Engineering</span>
        <span>Powered by PBN + farmPHONE methodology</span>
      </p>

      {isLoading ? (
        <div className="space-y-3">
          {[0, 1, 2].map(i => <div key={i} className="h-24 bg-white rounded-2xl border border-gray-200 animate-pulse" />)}
        </div>
      ) : strategies.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-24 text-center bg-white rounded-2xl border border-dashed border-gray-300">
          <Lightbulb size={44} className="text-gray-300 mb-5" />
          <h2 className="text-xl sm:text-2xl font-bold text-gray-800 mb-2 px-4">{l.emptyTitle}</h2>
          <p className="text-gray-500 text-sm max-w-md px-4">{l.emptyDesc}</p>
          <button
            onClick={() => navigate('/strategy')}
            className="mt-7 flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors"
          >
            <Plus size={18} />
            {l.create}
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
            <div className="relative flex-1 max-w-md">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={l.search}
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <span className="text-xs text-gray-400">{l.count.replace('{n}', String(filtered.length))}</span>
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-gray-500 py-12 text-center">{l.noResult}</p>
          ) : (
            <div className="grid gap-3">
              {filtered.map(s => {
                const jobTitle = getJobTitle(s);
                const positioning = getPositioning(s);
                const channels = getChannels(s);
                return (
                  <div
                    key={s.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(`/dashboard/strategies/${s.id}`)}
                    onKeyDown={e => { if (e.key === 'Enter') navigate(`/dashboard/strategies/${s.id}`); }}
                    className="group bg-white rounded-2xl border border-gray-200 hover:border-blue-200 hover:shadow-md transition-all cursor-pointer px-4 sm:px-6 py-4 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-4 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0 text-blue-700 font-bold">
                          {s.business_name?.charAt(0)?.toUpperCase() || <Lightbulb size={18} />}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-gray-900 truncate">{s.business_name}</h3>
                            {hasPlaybook(s) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 text-emerald-700 text-xs font-medium rounded-full"><Target size={11} /> {l.playbook}</span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-0.5">
                            <span className="flex items-center gap-1 text-xs text-gray-400"><Globe size={12} /> {s.website || '—'}</span>
                            <span className="flex items-center gap-1 text-xs text-gray-400"><Calendar size={12} /> {formatDate(s.created_at)}</span>
                            {jobTitle && <span className="flex items-center gap-1 text-xs text-blue-600 font-medium"><Phone size={12} /> {jobTitle}</span>}
                          </div>
                          {positioning && <p className="text-sm text-gray-500 mt-2 line-clamp-2 max-w-3xl">{positioning}</p>}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <button
                          onClick={e => { e.stopPropagation(); handleDelete(s.id); }}
                          className="p-2 hover:bg-red-50 rounded-lg transition-colors"
                          aria-label={l.del}
                          title={l.del}
                        >
                          <Trash2 size={16} className="text-red-400" />
                        </button>
                        <ChevronRight size={18} className="text-gray-300 group-hover:text-blue-500 transition-colors" aria-label={l.open} />
                      </div>
                    </div>

                    {(channels.length > 0 || getTacticCount(s) > 0) && (
                      <div className="hidden sm:flex flex-wrap items-center gap-1.5 mt-3 pl-14">
                        {channels.slice(0, 4).map((ch, i) => (
                          <span key={i} className="px-2 py-0.5 bg-gray-50 border border-gray-200 text-gray-600 text-xs rounded-full whitespace-nowrap">{channelName(ch)}</span>
                        ))}
                        <span className="text-xs text-gray-400 ml-1">· {getTacticCount(s)} {l.tactics}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
