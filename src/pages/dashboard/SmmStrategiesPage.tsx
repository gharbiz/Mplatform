import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, ArrowLeft, Briefcase, Check, ChevronRight, Copy, Cpu, Download, ExternalLink, LockKeyhole, Megaphone,
  RefreshCw, ShieldCheck, Sparkles, Target, Trash2, TrendingUp, Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../lib/i18n';
import { InsufficientCreditsModal } from '../../components/InsufficientCreditsModal';
import { announceCreditsChanged, isInsufficientCreditsError, parseCreditError, useCreditBalance } from '../../lib/credits';

interface Business { id: string; name: string; website: string; }

interface TechItem {
  name: string;
  tag: string;
  categories: string[];
  link: string;
}

interface StrategyRecord {
  id: string;
  business_id: string | null;
  business_name: string;
  website: string;
  strategy_data: Record<string, unknown>;
  smm_strategy: SmmStrategy | null;
  tech_stack?: TechItem[] | null;
}

interface MarketContribution { source: string; customers: number; anchor?: string }
interface MarketFilter { criterion: string; justification: string }

interface MarketLayer {
  description: string;
  potentialCustomers: number;
  acv: number;
  marketValue: number;
  rationale: string;
  basedOnEstimates?: boolean;
  contributions?: MarketContribution[];
  targetSector?: string;
  filters?: MarketFilter[];
  penetrationOfTam?: number;
  funnelPotentialCustomers?: number;
  salesCapacityPerYear?: number | null;
  salesCapacityRationale?: string;
  cappedByCapacity?: boolean;
  cappedBySam?: boolean;
  customersAnchor?: string;
  sources?: { title: string; link: string }[];
}

interface Persona {
  name: string;
  role: string;
  description: string;
  motivations: string[];
  painPoints: string[];
  kpis: string[];
  responsibilities: string[];
  reportingTo: string;
  buyingRole: string;
}

interface SmmStrategy {
  tam: MarketLayer;
  sam: MarketLayer;
  som: MarketLayer;
  personas: Persona[];
}

type Lang = 'fr' | 'en';

const L = {
  fr: {
    back: 'Retour', title: 'Stratégies SMM', subtitle: 'Taille de marché (TAM, SAM, SOM) et buyer personas calculés à partir de votre stratégie et de votre ICP.',
    addBizTitle: 'Ajoutez d\'abord une entreprise', addBizMsg: 'Il faut une entreprise avec une stratégie marketing pour générer une analyse SMM.', addBizCta: 'Ajouter une entreprise',
    noStratTitle: 'Générez d\'abord une stratégie marketing', noStratMsg: 'Elsa a besoin d\'une stratégie marketing et d\'un ICP pour calculer TAM, SAM, SOM et les personas.', noStratCta: 'Créer une stratégie',
    generate: 'Générer l\'analyse', regenerate: 'Régénérer', thinking: 'Elsa calcule…', cost: '20 crédits',
    generating: 'Elsa calcule votre marché…', generatingDesc: 'Recherche du secteur, calcul TAM → SAM → SOM et construction des personas.', wait: 'Comptez 1 à 2 minutes.',
    error: 'L\'analyse SMM n\'a pas pu être générée. Réessayez.',
    del: 'Supprimer l\'analyse', delConfirm: 'Supprimer l\'analyse SMM de « {name} » ?\n\nSeront effacés : TAM, SAM, SOM, buyer personas et scan technologique. La stratégie marketing est conservée.\n\nCette action est irréversible.',
    copy: 'Copier', copied: 'Copié', download: 'Markdown',
    sizing: 'Taille de marché', overview: 'Vue d\'ensemble', ofTam: 'du TAM', ofSam: 'du SAM',
    customers: 'Clients potentiels', acv: 'Valeur annuelle / client', value: 'Valeur de marché', range: 'Fourchette',
    sector: 'Secteur ciblé', estimates: 'Repose en partie sur des estimations', sourced: 'Chiffre sourcé',
    filters: 'Filtres appliqués au TAM', funnel: 'Détail du calcul (canaux, année 1)', estimate: 'estimation',
    capped: 'Plafonné par votre capacité commerciale : {cap} clients/an, contre {funnel} selon le funnel.',
    cappedSam: 'Plafonné au SAM : le SOM ne peut pas dépasser le marché accessible.',
    sources: 'Sources de la recherche sectorielle',
    method: 'Méthode', methodTam: 'TAM = nombre d\'entreprises du secteur × valeur annuelle par client',
    methodSam: 'SAM = TAM × part retenue par les filtres ({pct})', methodSom: 'SOM = somme des clients gagnables par canal en année 1, plafonnée par la capacité commerciale et par le SAM',
    cred: 'Indice de crédibilité', credDesc: 'Contrôles automatiques de cohérence, comme le ferait un analyste en due diligence.',
    chk: {
      samInTam: 'Le SAM est inclus dans le TAM', somInSam: 'Le SOM est inclus dans le SAM',
      share: 'Part de marché visée en année 1 : {pct} du SAM', shareOk: 'réaliste pour une jeune entreprise (< 5 %)', shareMid: 'ambitieuse : à justifier (5–10 %)', shareHigh: 'peu crédible pour un investisseur (> 10 %)',
      tamSourced: 'Nombre d\'entreprises du TAM sourcé', tamEst: 'TAM estimé : à confirmer (INSEE / SIRENE, fédération professionnelle)',
      capacity: 'Capacité commerciale prise en compte', capacityMissing: 'Capacité commerciale non renseignée : SOM non plafonné',
      acv: 'Valeur par client cohérente entre TAM, SAM et SOM', acvKo: 'Valeurs par client divergentes entre les niveaux : à justifier',
    },
    personas: 'Buyer personas', reports: 'Rend compte à', buying: 'Rôle dans l\'achat',
    motivations: 'Motivations', pains: 'Points de douleur', kpis: 'KPIs', resp: 'Responsabilités',
    empty: 'Aucune analyse SMM pour cette entreprise.', emptyDesc: 'Cliquez sur « Générer l\'analyse » pour calculer TAM, SAM, SOM et les personas.',
    private: 'Votre analyse SMM est privée et enregistrée automatiquement.',
    tech: 'Scan technologique', techDesc: 'Détecte les technologies utilisées sur {site} (analytics, CRM, publicité, CMS…) pour qualifier les points d\'entrée.',
    scan: 'Lancer le scan', rescan: 'Relancer le scan', scanning: 'Scan en cours…', noScan: 'Aucun scan effectué pour le moment.',
    th: ['Technologie', 'Tag', 'Catégories', 'Lien'],
  },
  en: {
    back: 'Back', title: 'SMM strategies', subtitle: 'Market sizing (TAM, SAM, SOM) and buyer personas computed from your strategy and ICP.',
    addBizTitle: 'Add a business first', addBizMsg: 'You need a business with a marketing strategy before generating an SMM analysis.', addBizCta: 'Add a business',
    noStratTitle: 'Generate a marketing strategy first', noStratMsg: 'Elsa needs a marketing strategy and ICP to compute TAM, SAM, SOM and personas.', noStratCta: 'Create a strategy',
    generate: 'Generate analysis', regenerate: 'Regenerate', thinking: 'Elsa is computing…', cost: '20 credits',
    generating: 'Elsa is sizing your market…', generatingDesc: 'Sector search, TAM → SAM → SOM computation and persona building.', wait: 'Allow 1–2 minutes.',
    error: 'The SMM analysis could not be generated. Please try again.',
    del: 'Delete analysis', delConfirm: 'Delete the SMM analysis for "{name}"?\n\nThis erases: TAM, SAM, SOM, buyer personas and technology scan. The marketing strategy is kept.\n\nThis cannot be undone.',
    copy: 'Copy', copied: 'Copied', download: 'Markdown',
    sizing: 'Market sizing', overview: 'Overview', ofTam: 'of TAM', ofSam: 'of SAM',
    customers: 'Potential customers', acv: 'Annual value / customer', value: 'Market value', range: 'Range',
    sector: 'Target sector', estimates: 'Partly based on estimates', sourced: 'Sourced figure',
    filters: 'Filters applied to the TAM', funnel: 'Calculation detail (channels, year 1)', estimate: 'estimate',
    capped: 'Capped by your sales capacity: {cap} customers/year vs {funnel} from the funnel.',
    cappedSam: 'Capped at the SAM: the SOM cannot exceed the accessible market.',
    sources: 'Sector research sources',
    method: 'Method', methodTam: 'TAM = number of companies in the sector × annual value per customer',
    methodSam: 'SAM = TAM × share kept by the filters ({pct})', methodSom: 'SOM = sum of customers winnable per channel in year 1, capped by sales capacity and by the SAM',
    cred: 'Credibility index', credDesc: 'Automatic consistency checks, as an analyst would run in due diligence.',
    chk: {
      samInTam: 'SAM is included in TAM', somInSam: 'SOM is included in SAM',
      share: 'Year-1 market share targeted: {pct} of SAM', shareOk: 'realistic for a young company (< 5%)', shareMid: 'ambitious: needs justification (5–10%)', shareHigh: 'not credible to an investor (> 10%)',
      tamSourced: 'TAM company count is sourced', tamEst: 'TAM is estimated: confirm with official business registries or trade federations',
      capacity: 'Sales capacity taken into account', capacityMissing: 'Sales capacity missing: SOM not capped',
      acv: 'Value per customer consistent across TAM, SAM and SOM', acvKo: 'Value per customer differs across levels: needs justification',
    },
    personas: 'Buyer personas', reports: 'Reports to', buying: 'Buying role',
    motivations: 'Motivations', pains: 'Pain points', kpis: 'KPIs', resp: 'Responsibilities',
    empty: 'No SMM analysis for this business yet.', emptyDesc: 'Click "Generate analysis" to compute TAM, SAM, SOM and personas.',
    private: 'Your SMM analysis is private and saved automatically.',
    tech: 'Technology scan', techDesc: 'Detects the technologies used on {site} (analytics, CRM, ads, CMS…) to qualify entry points.',
    scan: 'Run scan', rescan: 'Run again', scanning: 'Scanning…', noScan: 'No scan yet.',
    th: ['Technology', 'Tag', 'Categories', 'Link'],
  },
};

type Dict = typeof L.fr;

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

function formatNumber(n: number, lang: Lang): string {
  return n.toLocaleString(lang === 'en' ? 'en-GB' : 'fr-FR', { maximumFractionDigits: 0 });
}

function formatEuro(n: number, lang: Lang): string {
  const dec = lang === 'en' ? '.' : ',';
  const f = (x: number, d = 1) => x.toFixed(d).replace(/\.0$/, '').replace('.', dec);
  if (n >= 1e9) return `${f(n / 1e9)} Md€`;
  if (n >= 1e6) return `${f(n / 1e6)} M€`;
  if (n >= 1e3) return `${f(n / 1e3, 0)} k€`;
  return `${formatNumber(n, lang)} €`;
}

function pct(n: number, lang: Lang): string {
  const v = n * 100;
  const s = v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2);
  return `${lang === 'en' ? s : s.replace('.', ',')} %`;
}

/** Uncertainty band: tighter when the inputs are sourced, wider when estimated (SOM widest). */
function band(layer: MarketLayer, kind: 'tam' | 'sam' | 'som'): [number, number] {
  const u = !layer.basedOnEstimates ? 0.15 : kind === 'som' ? 0.4 : 0.3;
  const v = num(layer.marketValue);
  return [v * (1 - u), v * (1 + u)];
}

interface Check { ok: boolean; warn?: boolean; label: string }

function credibilityChecks(s: SmmStrategy, t: Dict, lang: Lang): Check[] {
  const tamC = num(s.tam.potentialCustomers), samC = num(s.sam.potentialCustomers), somC = num(s.som.potentialCustomers);
  const share = samC > 0 ? somC / samC : 0;
  const acvs = [num(s.tam.acv), num(s.sam.acv), num(s.som.acv)].filter(x => x > 0);
  const acvOk = acvs.length > 0 && Math.max(...acvs) / Math.min(...acvs) <= 1.5;
  const tamSourced = s.tam.customersAnchor ? s.tam.customersAnchor.trim().toLowerCase() !== 'estimate' : !s.tam.basedOnEstimates;
  const hasCapacity = typeof s.som.salesCapacityPerYear === 'number' && s.som.salesCapacityPerYear > 0;
  return [
    { ok: samC <= tamC, label: t.chk.samInTam },
    { ok: somC <= samC, label: t.chk.somInSam },
    {
      ok: share <= 0.05, warn: share > 0.05 && share <= 0.1,
      label: `${t.chk.share.replace('{pct}', pct(share, lang))} : ${share <= 0.05 ? t.chk.shareOk : share <= 0.1 ? t.chk.shareMid : t.chk.shareHigh}`,
    },
    { ok: tamSourced, label: tamSourced ? t.chk.tamSourced : t.chk.tamEst },
    { ok: hasCapacity, label: hasCapacity ? t.chk.capacity : t.chk.capacityMissing },
    { ok: acvOk, label: acvOk ? t.chk.acv : t.chk.acvKo },
  ];
}

function toMarkdown(name: string, s: SmmStrategy, t: Dict, lang: Lang): string {
  const lines = [`# ${t.title} — ${name}`, ''];
  ([['TAM', s.tam, 'tam'], ['SAM', s.sam, 'sam'], ['SOM', s.som, 'som']] as [string, MarketLayer, 'tam' | 'sam' | 'som'][]).forEach(([label, layer, k]) => {
    const [lo, hi] = band(layer, k);
    lines.push(`## ${label} — ${formatEuro(num(layer.marketValue), lang)} (${t.range} ${formatEuro(lo, lang)} – ${formatEuro(hi, lang)})`);
    if (layer.targetSector) lines.push(`- ${t.sector} : ${layer.targetSector}`);
    lines.push(`- ${t.customers} : ${formatNumber(num(layer.potentialCustomers), lang)}`, `- ${t.acv} : ${formatEuro(num(layer.acv), lang)}`);
    if (layer.filters?.length) lines.push(...layer.filters.map(f => `- ${f.criterion} — ${f.justification}`));
    if (layer.contributions?.length) lines.push(...layer.contributions.map(c => `- ${c.source} : ${formatNumber(num(c.customers), lang)}${c.anchor?.trim().toLowerCase() === 'estimate' ? ` (${t.estimate})` : ''}`));
    lines.push('', layer.description, '', layer.rationale, '');
  });
  lines.push(`## ${t.personas}`);
  s.personas.forEach(p => lines.push(`### ${p.name} — ${p.role}`, p.description, `- ${t.buying} : ${p.buyingRole}`, `- ${t.pains} : ${p.painPoints.join(' ; ')}`, ''));
  return lines.join('\n');
}

export function SmmStrategiesPage() {
  const navigate = useNavigate();
  const { lang: rawLang } = useLanguage();
  const lang: Lang = rawLang === 'en' ? 'en' : 'fr';
  const t = L[lang];
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [strategies, setStrategies] = useState<StrategyRecord[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const [smmStrategy, setSmmStrategy] = useState<SmmStrategy | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState('');
  const [expandedPersona, setExpandedPersona] = useState<number | null>(0);
  const [techStack, setTechStack] = useState<TechItem[] | null>(null);
  const [isScrapingTech, setIsScrapingTech] = useState(false);
  const [techError, setTechError] = useState('');
  const [copied, setCopied] = useState(false);
  const [showInsufficientCredits, setShowInsufficientCredits] = useState(false);
  const { credits } = useCreditBalance();

  const selectedStrategy = useMemo(
    () => strategies.find(s => s.business_id === selectedBusinessId) ?? null,
    [strategies, selectedBusinessId],
  );

  useEffect(() => {
    const loadData = async () => {
      const [{ data: bizData }, { data: stratData }] = await Promise.all([
        supabase.from('businesses').select('id, name, website').order('name'),
        supabase.from('marketing_strategies').select('id, business_id, business_name, website, strategy_data, smm_strategy, tech_stack').order('created_at', { ascending: false }),
      ]);
      const biz = (bizData ?? []) as Business[];
      const strats = (stratData ?? []) as StrategyRecord[];
      setBusinesses(biz);
      setStrategies(strats);
      const firstWithStrategy = biz.find(b => strats.some(s => s.business_id === b.id));
      if (firstWithStrategy) setSelectedBusinessId(firstWithStrategy.id);
      else if (biz[0]) setSelectedBusinessId(biz[0].id);
      setIsLoading(false);
    };
    loadData();
  }, []);

  useEffect(() => {
    if (!selectedStrategy) { setSmmStrategy(null); setTechStack(null); return; }
    setSmmStrategy(selectedStrategy.smm_strategy ?? null);
    setTechStack(selectedStrategy.tech_stack ?? null);
    setExpandedPersona(0);
    setTechError('');
    setError('');
  }, [selectedStrategy]);

  const generateSmm = async () => {
    if (!selectedStrategy) return;
    if (credits !== null && credits < 20) {
      setShowInsufficientCredits(true);
      return;
    }
    setIsGenerating(true);
    setError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Session expirée, veuillez vous reconnecter.');

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-content`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ mode: 'smm_strategy', strategy: selectedStrategy.strategy_data }),
      });
      const result = await response.json();
      if (!response.ok) throw parseCreditError(response.status, result?.error);
      if (!result.tam || !result.sam || !result.som || !Array.isArray(result.personas)) {
        throw new Error('Invalid SMM strategy response');
      }
      const generated = result as SmmStrategy;
      setSmmStrategy(generated);
      await supabase.from('marketing_strategies').update({ smm_strategy: generated }).eq('id', selectedStrategy.id);
      setStrategies(prev => prev.map(s => s.id === selectedStrategy.id ? { ...s, smm_strategy: generated } : s));
      announceCreditsChanged({ used: 20, remaining: Number(result._meta?.creditsRemaining ?? 0) });
    } catch (caught) {
      if (isInsufficientCreditsError(caught)) setShowInsufficientCredits(true);
      else setError(t.error);
    } finally {
      setIsGenerating(false);
    }
  };

  const deleteSmm = async () => {
    if (!selectedStrategy) return;
    if (!confirm(t.delConfirm.replace('{name}', selectedStrategy.business_name))) return;
    setIsDeleting(true);
    const { error: delError } = await supabase.from('marketing_strategies').update({ smm_strategy: null, tech_stack: null }).eq('id', selectedStrategy.id);
    setIsDeleting(false);
    if (delError) { setError(delError.message); return; }
    setSmmStrategy(null);
    setTechStack(null);
    setStrategies(prev => prev.map(s => s.id === selectedStrategy.id ? { ...s, smm_strategy: null, tech_stack: null } : s));
  };

  const scrapeTechnology = async () => {
    if (!selectedStrategy) return;
    setIsScrapingTech(true);
    setTechError('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Session expirée, veuillez vous reconnecter.');

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/scrape-technology`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ website: selectedStrategy.website, strategyId: selectedStrategy.id }),
      });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.items)) {
        throw new Error(typeof result.error === 'string' ? result.error : 'Technology scan failed');
      }
      setTechStack(result.items as TechItem[]);
      setStrategies(prev => prev.map(s => s.id === selectedStrategy.id ? { ...s, tech_stack: result.items } : s));
    } catch (e) {
      setTechError(e instanceof Error ? e.message : 'Le scan technologique a échoué. Réessayez.');
    } finally {
      setIsScrapingTech(false);
    }
  };

  const markdown = smmStrategy && selectedStrategy ? toMarkdown(selectedStrategy.business_name, smmStrategy, t, lang) : '';
  const downloadMarkdown = () => {
    if (!markdown || !selectedStrategy) return;
    const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedStrategy.business_name.replace(/\s+/g, '_')}_SMM.md`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const copyMarkdown = () => navigator.clipboard.writeText(markdown).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); });

  const hasStrategy = (bizId: string) => strategies.some(s => s.business_id === bizId);

  if (isLoading) {
    return <div className="flex justify-center py-32"><div className="w-8 h-8 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" /></div>;
  }

  const businessesWithStrategy = businesses.filter(b => hasStrategy(b.id));
  const checks = smmStrategy ? credibilityChecks(smmStrategy, t, lang) : [];
  const score = checks.filter(c => c.ok).length;

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto">
      <button onClick={() => navigate('/dashboard')} className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors font-medium text-sm mb-6">
        <ArrowLeft size={17} /> {t.back}
      </button>

      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">{t.title}</h1>
          <p className="text-sm text-gray-500 mt-1 max-w-xl">{t.subtitle}</p>
        </div>
        {businessesWithStrategy.length > 0 && (
          <select
            value={selectedBusinessId}
            onChange={e => setSelectedBusinessId(e.target.value)}
            className="px-3 py-2.5 border border-gray-200 rounded-xl text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 lg:min-w-[240px]"
          >
            {businessesWithStrategy.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </div>

      {businesses.length === 0 ? (
        <EmptyState title={t.addBizTitle} message={t.addBizMsg} cta={t.addBizCta} onClick={() => navigate('/dashboard/businesses')} />
      ) : businessesWithStrategy.length === 0 ? (
        <EmptyState title={t.noStratTitle} message={t.noStratMsg} cta={t.noStratCta} onClick={() => navigate('/strategy')} />
      ) : !selectedStrategy ? null : (
        <>
          {/* Business bar */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6 p-4 bg-white rounded-2xl border border-gray-200">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-100 flex items-center justify-center flex-shrink-0">
                <Briefcase size={18} className="text-blue-600" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-gray-900 truncate">{selectedStrategy.business_name}</p>
                <p className="text-xs text-gray-400 truncate">{selectedStrategy.website || '—'}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {smmStrategy && !isGenerating && (
                <>
                  <button onClick={copyMarkdown} className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-sm text-gray-700">
                    {copied ? <Check size={15} className="text-green-600" /> : <Copy size={15} />} <span className="hidden sm:inline">{copied ? t.copied : t.copy}</span>
                  </button>
                  <button onClick={downloadMarkdown} className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-white border border-gray-200 hover:bg-gray-50 text-sm text-gray-700">
                    <Download size={15} /> <span className="hidden sm:inline">{t.download}</span>
                  </button>
                  <button onClick={deleteSmm} disabled={isDeleting} title={t.del} aria-label={t.del}
                    className="p-2.5 rounded-xl bg-white border border-gray-200 hover:bg-red-50 disabled:opacity-50">
                    <Trash2 size={16} className="text-red-500" />
                  </button>
                </>
              )}
              <button
                onClick={generateSmm}
                disabled={isGenerating || (credits !== null && credits < 20)}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-green-500 hover:bg-green-600 disabled:bg-green-300 text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
              >
                {isGenerating ? <RefreshCw size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {isGenerating ? t.thinking : smmStrategy ? t.regenerate : t.generate}
                <span className="text-xs font-normal opacity-80">· {t.cost}</span>
              </button>
            </div>
          </div>

          {error && <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-xl text-sm">{error}</div>}

          {isGenerating && (
            <div className="bg-white rounded-2xl border border-gray-200 p-8 mb-6 text-center">
              <div className="w-10 h-10 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin mx-auto mb-4" />
              <p className="text-base font-semibold text-gray-800">{t.generating}</p>
              <p className="text-sm text-gray-500 mt-1">{t.generatingDesc}</p>
              <p className="text-xs text-gray-400 mt-2">{t.wait}</p>
            </div>
          )}

          {smmStrategy && !isGenerating && (
            <>
              {/* Overview */}
              <section className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-4 mb-6">
                <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
                  <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2 mb-4"><Target size={19} className="text-blue-600" /> {t.overview}</h2>
                  <MarketRings s={smmStrategy} t={t} lang={lang} />
                </div>
                <div className="bg-white rounded-2xl border border-gray-200 p-5 sm:p-6">
                  <div className="flex items-start justify-between gap-3 mb-1">
                    <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2"><ShieldCheck size={19} className="text-blue-600" /> {t.cred}</h2>
                    <span className={`text-2xl font-bold ${score >= 5 ? 'text-green-600' : score >= 3 ? 'text-amber-600' : 'text-red-600'}`}>{score}/{checks.length}</span>
                  </div>
                  <p className="text-xs text-gray-500 mb-4">{t.credDesc}</p>
                  <ul className="space-y-2">
                    {checks.map((c, i) => (
                      <li key={i} className="flex gap-2.5 text-sm">
                        {c.ok ? <Check size={17} className="text-green-600 flex-shrink-0 mt-0.5" />
                          : <AlertTriangle size={17} className={`${c.warn ? 'text-amber-500' : 'text-red-500'} flex-shrink-0 mt-0.5`} />}
                        <span className={c.ok ? 'text-gray-700' : c.warn ? 'text-amber-800' : 'text-red-700'}>{c.label}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-5 pt-4 border-t border-gray-100">
                    <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{t.method}</p>
                    <ul className="space-y-1 text-xs text-gray-600">
                      <li><span className="font-semibold text-blue-700">TAM</span> · {t.methodTam}</li>
                      <li><span className="font-semibold text-green-700">SAM</span> · {t.methodSam.replace('{pct}', pct(num(smmStrategy.tam.potentialCustomers) > 0 ? num(smmStrategy.sam.potentialCustomers) / num(smmStrategy.tam.potentialCustomers) : 0, lang))}</li>
                      <li><span className="font-semibold text-amber-700">SOM</span> · {t.methodSom}</li>
                    </ul>
                  </div>
                </div>
              </section>

              {/* Layers */}
              <section className="space-y-4 mb-8">
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2"><TrendingUp size={19} className="text-blue-600" /> {t.sizing}</h2>
                <MarketCard layer={smmStrategy.tam} kind="tam" label="TAM" title="Total Addressable Market" color="blue" t={t} lang={lang} />
                <MarketCard layer={smmStrategy.sam} kind="sam" label="SAM" title="Serviceable Available Market" color="green" t={t} lang={lang}
                  share={num(smmStrategy.tam.potentialCustomers) > 0 ? `${pct(num(smmStrategy.sam.potentialCustomers) / num(smmStrategy.tam.potentialCustomers), lang)} ${t.ofTam}` : undefined} />
                <MarketCard layer={smmStrategy.som} kind="som" label="SOM" title="Serviceable Obtainable Market" color="amber" t={t} lang={lang}
                  share={num(smmStrategy.sam.potentialCustomers) > 0 ? `${pct(num(smmStrategy.som.potentialCustomers) / num(smmStrategy.sam.potentialCustomers), lang)} ${t.ofSam}` : undefined} />
              </section>

              {/* Personas */}
              <section className="mb-6">
                <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2 mb-4"><Users size={19} className="text-blue-600" /> {t.personas}</h2>
                <div className="grid md:grid-cols-2 gap-3 items-start">
                  {smmStrategy.personas.map((persona, index) => {
                    const isExpanded = expandedPersona === index;
                    return (
                      <div key={index} className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                        <button onClick={() => setExpandedPersona(isExpanded ? null : index)} className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-gray-50 transition-colors">
                          <div className="w-11 h-11 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 text-white flex items-center justify-center font-bold flex-shrink-0">
                            {persona.name.charAt(0)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold text-gray-900 text-sm">{persona.name}</p>
                            <p className="text-xs text-gray-500 truncate">{persona.role}</p>
                            <span className="inline-block mt-1 text-[11px] font-medium text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">{persona.buyingRole}</span>
                          </div>
                          <ChevronRight size={18} className={`text-gray-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                        </button>
                        {isExpanded && (
                          <div className="px-5 pb-5 space-y-4 border-t border-gray-100 pt-4">
                            <p className="text-sm text-gray-700 leading-relaxed">{persona.description}</p>
                            <div className="grid sm:grid-cols-2 gap-4">
                              <PersonaList title={t.motivations} items={persona.motivations} color="text-green-600" />
                              <PersonaList title={t.pains} items={persona.painPoints} color="text-red-500" />
                              <PersonaList title={t.kpis} items={persona.kpis} color="text-blue-600" />
                              <PersonaList title={t.resp} items={persona.responsibilities} color="text-gray-500" />
                            </div>
                            <p className="text-xs text-gray-500"><span className="text-gray-400">{t.reports} : </span><span className="text-gray-700 font-medium">{persona.reportingTo}</span></p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              <div className="flex items-center gap-2 text-xs text-gray-400">
                <LockKeyhole size={13} /> {t.private}
              </div>
            </>
          )}

          {!smmStrategy && !isGenerating && (
            <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-10 text-center">
              <Megaphone size={36} className="text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-600 mb-1">{t.empty}</p>
              <p className="text-xs text-gray-400">{t.emptyDesc}</p>
            </div>
          )}

          {/* Technology scan */}
          <section className="mt-8 bg-white rounded-2xl border border-gray-200 p-5 sm:p-8">
            <div className="flex items-center justify-between gap-4 mb-2">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2"><Cpu size={19} className="text-blue-600" /> {t.tech}</h2>
              <button onClick={scrapeTechnology} disabled={isScrapingTech}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold transition-colors flex items-center gap-2">
                {isScrapingTech ? <><RefreshCw size={14} className="animate-spin" /> {t.scanning}</> : techStack ? <><RefreshCw size={14} /> {t.rescan}</> : <><Cpu size={14} /> {t.scan}</>}
              </button>
            </div>
            <p className="text-sm text-gray-500 mb-4">{t.techDesc.replace('{site}', selectedStrategy.website || '—')}</p>
            {techError && <p className="text-sm text-red-600 mb-4">{techError}</p>}
            {techStack && techStack.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wide border-b border-gray-100">
                      {t.th.map((h, i) => <th key={h} className={`py-2 ${i < 3 ? 'pr-4' : ''}`}>{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {techStack.map((tech, i) => (
                      <tr key={i} className="border-b border-gray-50 last:border-0">
                        <td className="py-2 pr-4 font-medium text-gray-900 whitespace-nowrap">{tech.name}</td>
                        <td className="py-2 pr-4"><span className="text-xs font-medium text-gray-600 bg-gray-100 px-2 py-0.5 rounded-full">{tech.tag}</span></td>
                        <td className="py-2 pr-4 text-gray-600">{tech.categories.join(', ') || '—'}</td>
                        <td className="py-2">
                          {tech.link && <a href={tech.link} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline text-xs">{tech.link.replace(/^https?:\/\//, '')}</a>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : !isScrapingTech && !techError ? (
              <p className="text-sm text-gray-400">{t.noScan}</p>
            ) : null}
          </section>
        </>
      )}
      <InsufficientCreditsModal open={showInsufficientCredits} onClose={() => setShowInsufficientCredits(false)} />
    </div>
  );
}

function EmptyState({ title, message, cta, onClick }: { title: string; message: string; cta: string; onClick: () => void }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
      <Sparkles size={40} className="text-blue-500 mx-auto mb-4" />
      <h2 className="text-xl font-bold text-gray-900 mb-2">{title}</h2>
      <p className="text-gray-500 mb-6 max-w-md mx-auto">{message}</p>
      <button onClick={onClick} className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors">{cta}</button>
    </div>
  );
}

/** Concentric TAM ⊃ SAM ⊃ SOM rings, sized by sqrt of the market value (area-proportional, with minimums for legibility). */
function MarketRings({ s, t, lang }: { s: SmmStrategy; t: Dict; lang: Lang }) {
  const tam = Math.max(num(s.tam.marketValue), 1);
  const samR = Math.min(0.82, Math.max(0.5, Math.sqrt(num(s.sam.marketValue) / tam)));
  const somR = Math.min(samR * 0.7, Math.max(0.26, Math.sqrt(num(s.som.marketValue) / tam)));
  const rows: [string, MarketLayer, string, string][] = [['TAM', s.tam, 'bg-blue-600', 'text-blue-700'], ['SAM', s.sam, 'bg-green-500', 'text-green-700'], ['SOM', s.som, 'bg-amber-500', 'text-amber-700']];
  return (
    <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-6">
      <div className="relative w-44 h-44 flex-shrink-0">
        <div className="absolute inset-0 rounded-full bg-blue-100 border-2 border-blue-300" />
        <div className="absolute rounded-full bg-green-100 border-2 border-green-400" style={{ width: `${samR * 100}%`, height: `${samR * 100}%`, left: `${(1 - samR) * 50}%`, bottom: '4%' }} />
        <div className="absolute rounded-full bg-amber-200 border-2 border-amber-500 flex items-center justify-center" style={{ width: `${somR * 100}%`, height: `${somR * 100}%`, left: `${(1 - somR) * 50}%`, bottom: '8%' }}>
          <span className="text-[10px] font-bold text-amber-800">SOM</span>
        </div>
        <span className="absolute top-3 left-1/2 -translate-x-1/2 text-[10px] font-bold text-blue-800">TAM</span>
      </div>
      <ul className="flex-1 w-full space-y-3">
        {rows.map(([label, layer, dot, text]) => (
          <li key={label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-sm font-semibold text-gray-700"><span className={`w-2.5 h-2.5 rounded-full ${dot}`} />{label}</span>
            <span className="text-right">
              <span className={`block text-base font-bold ${text}`}>{formatEuro(num(layer.marketValue), lang)}</span>
              <span className="block text-[11px] text-gray-400">{formatNumber(num(layer.potentialCustomers), lang)} {t.customers.toLowerCase()}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const COLOR_MAP = {
  blue: { badge: 'bg-blue-600', border: 'border-blue-200', text: 'text-blue-700', soft: 'bg-blue-50' },
  green: { badge: 'bg-green-500', border: 'border-green-200', text: 'text-green-700', soft: 'bg-green-50' },
  amber: { badge: 'bg-amber-500', border: 'border-amber-200', text: 'text-amber-700', soft: 'bg-amber-50' },
};

function MarketCard({ layer, kind, label, title, color, share, t, lang }: {
  layer: MarketLayer; kind: 'tam' | 'sam' | 'som'; label: string; title: string; color: keyof typeof COLOR_MAP; share?: string; t: Dict; lang: Lang;
}) {
  const c = COLOR_MAP[color];
  const [lo, hi] = band(layer, kind);
  return (
    <div className={`rounded-2xl border ${c.border} bg-white overflow-hidden`}>
      <div className={`flex flex-wrap items-center gap-3 px-5 sm:px-6 py-4 ${c.soft}`}>
        <span className={`px-2.5 py-1 rounded-lg ${c.badge} text-white text-xs font-bold`}>{label}</span>
        <div className="min-w-0">
          <h3 className="font-bold text-gray-900">{title}</h3>
          {share && <p className={`text-xs font-medium ${c.text}`}>{share}</p>}
        </div>
        <div className="ml-auto text-right">
          <p className={`text-2xl font-bold ${c.text}`}>{formatEuro(num(layer.marketValue), lang)}</p>
          <p className="text-[11px] text-gray-500">{t.range} : {formatEuro(lo, lang)} – {formatEuro(hi, lang)}</p>
        </div>
      </div>

      <div className="px-5 sm:px-6 py-5">
        <div className="flex flex-wrap gap-2 mb-3">
          {layer.targetSector && <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-1 rounded-lg">{t.sector} : {layer.targetSector}</span>}
          {layer.basedOnEstimates
            ? <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-1 rounded-lg">{t.estimates}</span>
            : <span className="text-xs font-medium text-green-700 bg-green-50 px-2 py-1 rounded-lg">{t.sourced}</span>}
        </div>

        {/* Formula row */}
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-2 sm:gap-4 p-3 sm:p-4 rounded-xl bg-gray-50 mb-4">
          <div><p className="text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wide">{t.customers}</p><p className="text-sm sm:text-base font-bold text-gray-900">{formatNumber(num(layer.potentialCustomers), lang)}</p></div>
          <span className="text-gray-400 font-bold">×</span>
          <div><p className="text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wide">{t.acv}</p><p className="text-sm sm:text-base font-bold text-gray-900">{formatEuro(num(layer.acv), lang)}</p></div>
          <span className="text-gray-400 font-bold">=</span>
          <div><p className="text-[10px] sm:text-xs font-semibold text-gray-400 uppercase tracking-wide">{t.value}</p><p className={`text-sm sm:text-base font-bold ${c.text}`}>{formatEuro(num(layer.marketValue), lang)}</p></div>
        </div>

        <p className="text-sm text-gray-700 leading-relaxed mb-4">{layer.description}</p>

        {layer.filters && layer.filters.length > 0 && (
          <div className="mb-4">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{t.filters}</p>
            <ul className="space-y-1.5">
              {layer.filters.map((f, i) => (
                <li key={i} className="flex gap-2 text-sm text-gray-600"><Check size={15} className="text-green-600 mt-0.5 flex-shrink-0" /><span><span className="font-medium text-gray-800">{f.criterion}</span> — {f.justification}</span></li>
              ))}
            </ul>
          </div>
        )}

        {layer.contributions && layer.contributions.length > 0 && (
          <div className="mb-4">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{t.funnel}</p>
            <ul className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
              {layer.contributions.map((c2, i) => (
                <li key={i} className="flex justify-between gap-3 px-3 py-2 text-sm">
                  <span className="text-gray-700">{c2.source}{c2.anchor?.trim().toLowerCase() === 'estimate' && <span className="ml-1.5 text-xs text-amber-600">({t.estimate})</span>}</span>
                  <span className="font-semibold text-gray-900">{formatNumber(num(c2.customers), lang)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {layer.cappedByCapacity && (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg mb-3">
            {t.capped.replace('{cap}', formatNumber(num(layer.salesCapacityPerYear), lang)).replace('{funnel}', formatNumber(num(layer.funnelPotentialCustomers), lang))} {layer.salesCapacityRationale}
          </p>
        )}
        {layer.cappedBySam && (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg mb-3">{t.cappedSam}</p>
        )}

        {layer.rationale && <p className="text-xs text-gray-500 leading-relaxed">{layer.rationale}</p>}

        {layer.sources && layer.sources.length > 0 && (
          <div className="mt-4 pt-3 border-t border-gray-100">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1.5">{t.sources}</p>
            <ul className="space-y-1">
              {layer.sources.map((src, i) => (
                <li key={i}>
                  <a href={src.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline">
                    <ExternalLink size={11} /> {src.title || src.link}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

function PersonaList({ title, items, color }: { title: string; items: string[]; color: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{title}</p>
      <ul className="space-y-1.5">
        {(items ?? []).map((item, i) => (
          <li key={i} className="flex gap-2 text-sm text-gray-700">
            <span className={`font-bold flex-shrink-0 ${color}`}>·</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
