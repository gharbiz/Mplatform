import { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Download, Copy, Check, Trash2, Globe, Calendar, Phone, Mail, Target,
  Compass, Users, Megaphone, CalendarRange, Sparkles, Search, PenLine, ShieldCheck, AlertTriangle,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useLanguage } from '../../lib/i18n';
import {
  LeadGenPlaybookSection, hasLeadGenPlaybook, leadGenPlaybookToMarkdown, type LeadGenPlaybook,
} from '../../components/strategy/LeadGenPlaybook';

interface IcpDescription {
  overview: string;
  offer: string;
  howItWorks: string;
  capabilities: string[];
  benefits: string[];
  differentiation: string[];
}

interface IcpNeed { title: string; fulfillment: string; anchor?: string }
interface IcpProblem { title: string; context: string; anchor?: string }

interface Strategy {
  siteAnalysis?: { positioning?: string; usps?: string[]; offers?: string[]; proofPoints?: string[] };
  icp: {
    description: IcpDescription;
    needs: IcpNeed[];
    problems: IcpProblem[];
    demographics: string;
    psychographics: string;
    painPoints: string[];
    goals: string[];
  };
  channels: { primary: string[]; secondary: string[] };
  tactics: (string | { tactic: string; anchor?: string })[];
  // v2.4: kpis replaced by prospectingKit. Kept optional so strategies saved before this
  // change still render (falls back to a simple KPI list further down).
  kpis?: (string | { metric: string; anchor?: string })[];
  prospectingKit?: {
    prospectJobTitle: string;
    prospectJobTitleRationale: string;
    callValueProposition: string;
    callValuePropositionAnchor?: string;
    emailIcebreakerSubject: string;
    emailIcebreakerOpening: string;
    emailIcebreakerAnchor?: string;
  };
  leadGenPlaybook?: LeadGenPlaybook;
  timeline: string;
  _meta?: { siteDataConfidence?: string; dataSourcesUsed?: string[]; estimatedClaims?: string[] };
}

interface SavedStrategyRow {
  id: string;
  business_name: string;
  website: string;
  strategy_data: Strategy;
  created_at: string;
  business_id: string | null;
}

const L = {
  fr: {
    back: 'Retour aux stratégies',
    title: 'Stratégie marketing',
    subtitle: 'Profil client idéal, plan d\'acquisition et kit de prospection générés par l\'IA',
    notFound: 'Stratégie introuvable.',
    notFoundDesc: 'Elle a peut-être été supprimée.',
    del: 'Supprimer la stratégie',
    confirmDel: 'Supprimer définitivement la stratégie de « {name} » ?\n\nAttention : toutes les données liées à ce client seront aussi supprimées :\n• profil client idéal (ICP)\n• analyse SMM : TAM, SAM, SOM et buyer personas\n• scan technologique\n• versions de stratégie avancée\n\nCette action est irréversible.',
    copyAll: 'Copier en texte',
    copied: 'Copié',
    copy: 'Copier',
    download: 'Markdown',
    nav: { action: 'Passer à l\'action', positioning: 'Positionnement', icp: 'Cible', needs: 'Besoins & problèmes', channels: 'Canaux & tactiques', timeline: 'Calendrier' },
    target: 'Interlocuteur cible',
    primaryChannel: 'Canal n°1',
    tacticsCount: 'Tactiques',
    sources: 'Sources',
    confidence: { high: 'Données fiables', medium: 'Données partielles', low: 'Données limitées' } as Record<string, string>,
    kit: 'Kit de prospection',
    kitDesc: 'Prêt à utiliser pour un premier appel ou un premier e-mail à froid.',
    firstContact: 'Interlocuteur à cibler en premier',
    call: 'Script d\'appel — proposition de valeur',
    callHint: '≈ 20-30 secondes à l\'oral',
    email: 'E-mail d\'accroche',
    subject: 'Objet',
    estimate: 'estimation',
    positioning: 'Positionnement & offre',
    usps: 'Avantages distinctifs',
    offers: 'Offres identifiées',
    proof: 'Preuves disponibles',
    overview: 'Activité',
    offer: 'Ce que l\'entreprise propose',
    how: 'Comment ça marche',
    capabilities: 'Capacités clés',
    benefits: 'Bénéfices clients',
    differentiation: 'Pourquoi nous plutôt qu\'un concurrent',
    icp: 'Profil client idéal',
    demographics: 'Firmographie / démographie',
    psychographics: 'Comportement d\'achat',
    pains: 'Points de douleur',
    goals: 'Objectifs',
    needs: 'Besoins satisfaits',
    problems: 'Problèmes résolus',
    fulfil: 'Notre réponse',
    context: 'Contexte',
    basedOn: 'Basé sur',
    channels: 'Canaux d\'acquisition',
    primary: 'Prioritaires',
    secondary: 'Secondaires',
    tactics: 'Tactiques de génération de leads',
    timeline: 'Calendrier de déploiement',
    kpis: 'Indicateurs clés',
    next: 'Étapes suivantes',
    nextDesc: 'Transformez cette stratégie en pipeline.',
    nextLeads: 'Trouver des leads ICP',
    nextLeadsDesc: 'Profils clients et recherche de prospects',
    nextContent: 'Créer du contenu',
    nextContentDesc: 'Posts LinkedIn alignés sur la cible',
    nextSmm: 'Stratégie social media',
    nextSmmDesc: 'TAM/SAM/SOM et plan éditorial',
    nextAdv: 'Stratégie avancée',
    nextAdvDesc: 'Diagnostic, campagnes, budget, roadmap 90 j',
    estimatesWarn: '{n} élément(s) marqué(s) « estimation » : hypothèses de travail à valider avant de les présenter comme des faits.',
    md: {
      title: 'Stratégie marketing', website: 'Site', created: 'Créée le',
    },
  },
  en: {
    back: 'Back to strategies',
    title: 'Marketing strategy',
    subtitle: 'AI-generated ideal customer profile, acquisition plan and prospecting kit',
    notFound: 'Strategy not found.',
    notFoundDesc: 'It may have been deleted.',
    del: 'Delete strategy',
    confirmDel: 'Permanently delete the strategy for "{name}"?\n\nWarning: all data linked to this client will also be deleted:\n• ideal customer profile (ICP)\n• SMM analysis: TAM, SAM, SOM and buyer personas\n• technology scan\n• advanced strategy versions\n\nThis cannot be undone.',
    copyAll: 'Copy as text',
    copied: 'Copied',
    copy: 'Copy',
    download: 'Markdown',
    nav: { action: 'Take action', positioning: 'Positioning', icp: 'Target', needs: 'Needs & problems', channels: 'Channels & tactics', timeline: 'Timeline' },
    target: 'Target contact',
    primaryChannel: 'Top channel',
    tacticsCount: 'Tactics',
    sources: 'Sources',
    confidence: { high: 'Reliable data', medium: 'Partial data', low: 'Limited data' } as Record<string, string>,
    kit: 'Prospecting kit',
    kitDesc: 'Ready for a first cold call or cold email.',
    firstContact: 'First person to contact',
    call: 'Call script — value proposition',
    callHint: '≈ 20-30 seconds spoken',
    email: 'Icebreaker email',
    subject: 'Subject',
    estimate: 'estimate',
    positioning: 'Positioning & offer',
    usps: 'Unique advantages',
    offers: 'Identified offers',
    proof: 'Available proof points',
    overview: 'Business',
    offer: 'What the business offers',
    how: 'How it works',
    capabilities: 'Key capabilities',
    benefits: 'Customer benefits',
    differentiation: 'Why us over a competitor',
    icp: 'Ideal customer profile',
    demographics: 'Firmographics / demographics',
    psychographics: 'Buying behaviour',
    pains: 'Pain points',
    goals: 'Goals',
    needs: 'Needs fulfilled',
    problems: 'Problems solved',
    fulfil: 'Our answer',
    context: 'Context',
    basedOn: 'Based on',
    channels: 'Acquisition channels',
    primary: 'Primary',
    secondary: 'Secondary',
    tactics: 'Lead generation tactics',
    timeline: 'Rollout timeline',
    kpis: 'Key performance indicators',
    next: 'Next steps',
    nextDesc: 'Turn this strategy into pipeline.',
    nextLeads: 'Find ICP leads',
    nextLeadsDesc: 'Customer profiles and prospect search',
    nextContent: 'Create content',
    nextContentDesc: 'LinkedIn posts aligned with the target',
    nextSmm: 'Social media strategy',
    nextSmmDesc: 'TAM/SAM/SOM and editorial plan',
    nextAdv: 'Advanced strategy',
    nextAdvDesc: 'Diagnosis, campaigns, budget, 90-day roadmap',
    estimatesWarn: '{n} item(s) flagged "estimate": working assumptions to validate before presenting them as facts.',
    md: {
      title: 'Marketing strategy', website: 'Website', created: 'Created',
    },
  },
};

function itemText(item: string | { tactic?: string; metric?: string; anchor?: string }): string {
  return typeof item === 'string' ? item : (item.tactic ?? item.metric ?? '');
}
function isKitEstimate(anchor?: string): boolean {
  return anchor?.trim().toLowerCase() === 'estimate';
}
function isEstimate(item: string | { anchor?: string }): boolean {
  return typeof item !== 'string' && item.anchor?.trim().toLowerCase() === 'estimate';
}
const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : []);

/** "Platform (precise use + segment)" → { name, detail } for compact rendering. */
function splitChannel(ch: string): { name: string; detail: string } {
  const m = ch.match(/^([^()]+?)\s*\((.+)\)\s*$/);
  return m ? { name: m[1].trim(), detail: m[2].trim() } : { name: ch, detail: '' };
}

/** Splits "Q1 2027 (Months 1-3): ... Q2 2027 ..." into phases. Falls back to one block. */
function splitTimeline(text: string): { label: string; body: string }[] {
  const parts = text.split(/(?=\b(?:Q|T)[1-4]\s+\d{4}\b)/).map(s => s.trim()).filter(Boolean);
  if (parts.length < 2) return [{ label: '', body: text }];
  return parts.map(p => {
    const m = p.match(/^((?:Q|T)[1-4]\s+\d{4}(?:\s*\([^)]*\))?)\s*[:\-–—]?\s*(.*)$/s);
    return m ? { label: m[1], body: m[2].replace(/[.\s]+$/, '') + '.' } : { label: '', body: p };
  });
}

function Estimate({ label }: { label: string }) {
  return <span className="ml-2 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full align-middle whitespace-nowrap">{label}</span>;
}

function SectionTitle({ icon: Icon, tone, children }: { icon: typeof Target; tone: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${tone}`}><Icon size={19} /></div>
      <h2 className="text-xl sm:text-2xl font-bold text-gray-900">{children}</h2>
    </div>
  );
}

export function SavedStrategyPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { t, lang } = useLanguage();
  const l = L[lang === 'en' ? 'en' : 'fr'];
  const locale = lang === 'en' ? 'en-GB' : 'fr-FR';
  const [row, setRow] = useState<SavedStrategyRow | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const copyToClipboard = (field: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    });
  };

  useEffect(() => {
    if (!id) return;
    supabase
      .from('marketing_strategies')
      .select('*')
      .eq('id', id)
      .maybeSingle()
      .then(({ data, error: err }) => {
        if (err || !data) setNotFound(true);
        else setRow(data as SavedStrategyRow);
        setIsLoading(false);
      });
  }, [id]);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric' });

  const handleDelete = async () => {
    if (!row) return;
    if (!confirm(l.confirmDel.replace('{name}', row.business_name))) return;
    await supabase.from('marketing_strategies').delete().eq('id', row.id);
    navigate('/dashboard/strategies');
  };

  const markdown = useMemo(() => {
    if (!row) return '';
    const s = row.strategy_data;
    const lines: string[] = [`# ${l.md.title} — ${row.business_name}`, ''];
    if (row.website) lines.push(`- **${l.md.website} :** ${row.website}`);
    lines.push(`- **${l.md.created} :** ${formatDate(row.created_at)}`, '');

    if (s.prospectingKit) {
      const kit = s.prospectingKit;
      lines.push(`## ${l.kit}`);
      lines.push(`### ${l.firstContact}`, kit.prospectJobTitle, '', kit.prospectJobTitleRationale, '');
      lines.push(`### ${l.call}`, kit.callValueProposition + (isKitEstimate(kit.callValuePropositionAnchor) ? ` _(${l.estimate})_` : ''), '');
      lines.push(`### ${l.email}`, `**${l.subject} :** ${kit.emailIcebreakerSubject}`, '', kit.emailIcebreakerOpening + (isKitEstimate(kit.emailIcebreakerAnchor) ? ` _(${l.estimate})_` : ''), '');
    }
    if (hasLeadGenPlaybook(s.leadGenPlaybook)) lines.push(...leadGenPlaybookToMarkdown(s.leadGenPlaybook, lang === 'en' ? 'en' : 'fr'));

    if (s.siteAnalysis?.positioning) lines.push(`## ${l.positioning}`, s.siteAnalysis.positioning, '');
    if (arr(s.siteAnalysis?.usps).length) lines.push(`### ${l.usps}`, ...arr(s.siteAnalysis?.usps).map(x => `- ${x}`), '');
    if (arr(s.siteAnalysis?.proofPoints).length) lines.push(`### ${l.proof}`, ...arr(s.siteAnalysis?.proofPoints).map(x => `- ${x}`), '');

    const desc = s.icp?.description;
    if (desc) {
      if (desc.overview) lines.push(`### ${l.overview}`, desc.overview, '');
      if (desc.offer) lines.push(`### ${l.offer}`, desc.offer, '');
      if (desc.howItWorks) lines.push(`### ${l.how}`, desc.howItWorks, '');
      if (arr(desc.capabilities).length) lines.push(`### ${l.capabilities}`, ...arr(desc.capabilities).map(c => `- ${c}`), '');
      if (arr(desc.benefits).length) lines.push(`### ${l.benefits}`, ...arr(desc.benefits).map(c => `- ${c}`), '');
      if (arr(desc.differentiation).length) lines.push(`### ${l.differentiation}`, ...arr(desc.differentiation).map(c => `- ${c}`), '');
    }

    lines.push(`## ${l.icp}`, `### ${l.demographics}`, s.icp?.demographics ?? '—', '', `### ${l.psychographics}`, s.icp?.psychographics ?? '—', '');
    if (arr(s.icp?.painPoints).length) lines.push(`### ${l.pains}`, ...arr(s.icp.painPoints).map(p => `- ${p}`), '');
    if (arr(s.icp?.goals).length) lines.push(`### ${l.goals}`, ...arr(s.icp.goals).map(p => `- ${p}`), '');

    if (s.icp?.needs?.length) {
      lines.push(`## ${l.needs}`);
      s.icp.needs.forEach((n, i) => lines.push(`${i + 1}. **${n.title}** — ${n.fulfillment}`));
      lines.push('');
    }
    if (s.icp?.problems?.length) {
      lines.push(`## ${l.problems}`);
      s.icp.problems.forEach((p, i) => lines.push(`${i + 1}. **${p.title}** — ${p.context}`));
      lines.push('');
    }

    lines.push(`## ${l.channels}`, `### ${l.primary}`, ...arr(s.channels?.primary).map(c => `- ${c}`), '', `### ${l.secondary}`, ...arr(s.channels?.secondary).map(c => `- ${c}`), '');
    if (s.tactics?.length) {
      lines.push(`## ${l.tactics}`);
      s.tactics.forEach((tac, i) => lines.push(`${i + 1}. ${itemText(tac)}${isEstimate(tac) ? ` _(${l.estimate})_` : ''}`));
      lines.push('');
    }
    if (!s.prospectingKit && s.kpis?.length) {
      lines.push(`## ${l.kpis}`, ...s.kpis.map(k => `- ${itemText(k)}${isEstimate(k) ? ` _(${l.estimate})_` : ''}`), '');
    }
    if (s.timeline) lines.push(`## ${l.timeline}`, s.timeline, '');
    return lines.join('\n');
    // formatDate depends only on locale
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row, l, lang]);

  const downloadMarkdown = () => {
    if (!row) return;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${row.business_name.replace(/\s+/g, '_')}_Marketing_Strategy.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[500px]">
        <div className="w-10 h-10 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (notFound || !row) {
    return (
      <div className="p-8">
        <button onClick={() => navigate('/dashboard/strategies')} className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors font-medium mb-8">
          <ArrowLeft size={20} /> {l.back}
        </button>
        <div className="flex flex-col items-center justify-center py-32 text-center">
          <p className="text-2xl font-bold text-gray-800 mb-2">{l.notFound}</p>
          <p className="text-gray-400">{l.notFoundDesc}</p>
        </div>
      </div>
    );
  }

  const s = row.strategy_data;
  const kit = s.prospectingKit;
  const playbook = hasLeadGenPlaybook(s.leadGenPlaybook) ? s.leadGenPlaybook : null;
  const primary = arr(s.channels?.primary);
  const secondary = arr(s.channels?.secondary);
  const timeline = s.timeline ? splitTimeline(s.timeline) : [];
  const estimatesCount = s._meta?.estimatedClaims?.length ?? 0;
  const confidence = s._meta?.siteDataConfidence;
  const hasPositioning = !!(s.siteAnalysis?.positioning || s.icp?.description);

  const navLinks = [
    { id: 'action', label: l.nav.action, show: !!kit || !!playbook },
    { id: 'positioning', label: l.nav.positioning, show: hasPositioning },
    { id: 'icp', label: l.nav.icp, show: !!s.icp },
    { id: 'needs', label: l.nav.needs, show: !!(s.icp?.needs?.length || s.icp?.problems?.length) },
    { id: 'channels', label: l.nav.channels, show: primary.length > 0 || (s.tactics?.length ?? 0) > 0 },
    { id: 'timeline', label: l.nav.timeline, show: timeline.length > 0 },
  ].filter(n => n.show);

  const nextSteps = [
    { icon: Search, title: l.nextLeads, desc: l.nextLeadsDesc, to: '/dashboard/icp' },
    { icon: PenLine, title: l.nextContent, desc: l.nextContentDesc, to: '/dashboard/content' },
    { icon: Megaphone, title: l.nextSmm, desc: l.nextSmmDesc, to: '/dashboard/smm' },
    { icon: Sparkles, title: l.nextAdv, desc: l.nextAdvDesc, to: `/dashboard/strategies/${row.id}/advanced` },
  ];

  return (
    <div className="p-4 sm:p-8 max-w-screen-xl mx-auto">
      {/* Back + actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button onClick={() => navigate('/dashboard/strategies')} className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors font-medium text-sm">
          <ArrowLeft size={18} /> {l.back}
        </button>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => navigate(`/dashboard/strategies/${id}/advanced`)} className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors">
            {t('adv.open')} <ArrowRight size={16} />
          </button>
          <button onClick={() => copyToClipboard('all', markdown)} className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-xl transition-colors">
            {copiedField === 'all' ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
            <span className="hidden sm:inline">{copiedField === 'all' ? l.copied : l.copyAll}</span>
          </button>
          <button onClick={downloadMarkdown} className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium rounded-xl transition-colors">
            <Download size={16} /> <span className="hidden sm:inline">{l.download}</span>
          </button>
          <button onClick={handleDelete} className="p-2.5 bg-white border border-gray-200 hover:bg-red-50 rounded-xl transition-colors" title={l.del} aria-label={l.del}>
            <Trash2 size={17} className="text-red-500" />
          </button>
        </div>
      </div>

      {/* Header */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 mb-4">
        <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider mb-1">{l.title}</p>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{row.business_name}</h1>
        <p className="text-gray-500 mt-1 text-sm">{l.subtitle}</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3 text-sm text-gray-500">
          {row.website && <span className="flex items-center gap-1"><Globe size={14} /> {row.website}</span>}
          <span className="flex items-center gap-1"><Calendar size={14} /> {formatDate(row.created_at)}</span>
          {confidence && (
            <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${confidence === 'high' ? 'bg-green-50 text-green-700' : confidence === 'medium' ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
              <ShieldCheck size={13} /> {l.confidence[confidence] ?? confidence}
              {s._meta?.dataSourcesUsed?.length ? ` · ${l.sources}: ${s._meta.dataSourcesUsed.join(', ')}` : ''}
            </span>
          )}
        </div>

        {/* Quick stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6">
          <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-100">
            <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">{l.target}</p>
            <p className="text-base font-bold text-gray-900 mt-1 truncate">{kit?.prospectJobTitle || '—'}</p>
          </div>
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{l.primaryChannel}</p>
            <p className="text-base font-bold text-gray-900 mt-1 truncate">{primary[0] ? splitChannel(primary[0]).name : '—'}</p>
          </div>
          <div className="p-4 rounded-xl bg-gray-50 border border-gray-200">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{l.tacticsCount}</p>
            <p className="text-base font-bold text-gray-900 mt-1">{s.tactics?.length ?? 0}</p>
          </div>
        </div>
      </div>

      {/* Sticky section nav */}
      {navLinks.length > 1 && (
        <nav className="sticky top-14 md:top-0 z-20 -mx-4 sm:mx-0 mb-6 px-4 sm:px-0 py-2 bg-gray-50/90 backdrop-blur">
          <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {navLinks.map(n => (
              <a key={n.id} href={`#${n.id}`} onClick={e => { e.preventDefault(); document.getElementById(n.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}
                className="px-3.5 py-1.5 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-full hover:border-blue-300 hover:text-blue-700 whitespace-nowrap transition-colors">
                {n.label}
              </a>
            ))}
          </div>
        </nav>
      )}

      {estimatesCount > 0 && (
        <div className="flex items-start gap-2 mb-6 p-3.5 bg-amber-50 border border-amber-100 rounded-xl text-sm text-amber-900">
          <AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />
          <span>{l.estimatesWarn.replace('{n}', String(estimatesCount))}</span>
        </div>
      )}

      <div className="space-y-6">
        {/* ── 1. Take action ── */}
        {(kit || playbook) && (
          <div id="action" className="space-y-6 scroll-mt-24">
            {kit && (
              <section className="bg-white rounded-2xl border-2 border-blue-100 p-6 sm:p-8">
                <SectionTitle icon={Phone} tone="bg-blue-100 text-blue-700">{l.kit}</SectionTitle>
                <p className="text-sm text-gray-500 -mt-3 mb-6">{l.kitDesc}</p>
                <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-5">
                  <div className="p-5 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{l.firstContact}</p>
                    <p className="text-xl font-bold text-gray-900">{kit.prospectJobTitle}</p>
                    <p className="text-sm text-gray-600 mt-2 leading-relaxed">{kit.prospectJobTitleRationale}</p>
                  </div>
                  <div className="space-y-4">
                    <div className="p-5 bg-blue-50/60 rounded-xl border border-blue-100">
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide flex items-center gap-1.5"><Phone size={13} /> {l.call} <span className="normal-case font-normal text-blue-500">· {l.callHint}</span></p>
                        <button onClick={() => copyToClipboard('call', kit.callValueProposition)} className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 flex-shrink-0">
                          {copiedField === 'call' ? <Check size={13} /> : <Copy size={13} />} {copiedField === 'call' ? l.copied : l.copy}
                        </button>
                      </div>
                      <p className="text-gray-800 leading-relaxed">« {kit.callValueProposition} »{isKitEstimate(kit.callValuePropositionAnchor) && <Estimate label={l.estimate} />}</p>
                    </div>
                    <div className="p-5 bg-green-50/50 rounded-xl border border-green-100">
                      <div className="flex items-center justify-between mb-2 gap-2">
                        <p className="text-xs font-semibold text-green-700 uppercase tracking-wide flex items-center gap-1.5"><Mail size={13} /> {l.email}</p>
                        <button onClick={() => copyToClipboard('email', `${kit.emailIcebreakerSubject}\n\n${kit.emailIcebreakerOpening}`)} className="flex items-center gap-1 text-xs font-medium text-green-700 hover:text-green-900 flex-shrink-0">
                          {copiedField === 'email' ? <Check size={13} /> : <Copy size={13} />} {copiedField === 'email' ? l.copied : l.copy}
                        </button>
                      </div>
                      <p className="text-sm font-semibold text-gray-900 mb-1">{l.subject} : {kit.emailIcebreakerSubject}</p>
                      <p className="text-gray-800 leading-relaxed">{kit.emailIcebreakerOpening}{isKitEstimate(kit.emailIcebreakerAnchor) && <Estimate label={l.estimate} />}</p>
                    </div>
                  </div>
                </div>
              </section>
            )}
            {playbook && <LeadGenPlaybookSection playbook={playbook} lang={lang === 'en' ? 'en' : 'fr'} />}
          </div>
        )}

        {/* ── 2. Positioning ── */}
        {hasPositioning && (
          <section id="positioning" className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 scroll-mt-24">
            <SectionTitle icon={Compass} tone="bg-indigo-100 text-indigo-700">{l.positioning}</SectionTitle>
            {s.siteAnalysis?.positioning && (
              <blockquote className="text-base sm:text-lg text-gray-900 font-medium leading-relaxed border-l-4 border-indigo-500 pl-4 mb-6">{s.siteAnalysis.positioning}</blockquote>
            )}
            {(arr(s.siteAnalysis?.offers).length > 0 || arr(s.siteAnalysis?.proofPoints).length > 0) && (
              <div className="grid md:grid-cols-2 gap-5 mb-6">
                {arr(s.siteAnalysis?.offers).length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{l.offers}</h3>
                    <div className="flex flex-wrap gap-1.5">{arr(s.siteAnalysis?.offers).map((o, i) => <span key={i} className="px-2.5 py-1 text-sm bg-indigo-50 text-indigo-800 rounded-lg">{o}</span>)}</div>
                  </div>
                )}
                {arr(s.siteAnalysis?.proofPoints).length > 0 && (
                  <div>
                    <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{l.proof}</h3>
                    <ul className="space-y-1">{arr(s.siteAnalysis?.proofPoints).map((p, i) => <li key={i} className="flex gap-2 text-sm text-gray-700"><Check size={15} className="text-green-600 mt-0.5 flex-shrink-0" />{p}</li>)}</ul>
                  </div>
                )}
              </div>
            )}
            {s.icp?.description && (
              <>
                <div className="grid md:grid-cols-3 gap-5 mb-6">
                  {[[l.overview, s.icp.description.overview], [l.offer, s.icp.description.offer], [l.how, s.icp.description.howItWorks]].filter(([, v]) => v).map(([k, v], i) => (
                    <div key={i}>
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{k}</h3>
                      <p className="text-sm text-gray-700 leading-relaxed">{v}</p>
                    </div>
                  ))}
                </div>
                <div className="grid md:grid-cols-3 gap-4">
                  {([
                    [l.capabilities, arr(s.icp.description.capabilities), 'text-blue-500', '•'],
                    [l.benefits, arr(s.icp.description.benefits), 'text-green-600', '+'],
                    [l.differentiation, arr(s.icp.description.differentiation).length ? arr(s.icp.description.differentiation) : arr(s.siteAnalysis?.usps), 'text-indigo-500', '★'],
                  ] as [string, string[], string, string][]).filter(([, items]) => items.length > 0).map(([title, items, color, sym]) => (
                    <div key={title} className="p-4 rounded-xl bg-gray-50">
                      <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">{title}</h3>
                      <ul className="space-y-2">
                        {items.map((item, i) => (
                          <li key={i} className="flex gap-2 text-sm text-gray-700"><span className={`${color} font-bold flex-shrink-0`}>{sym}</span>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* ── 3. ICP ── */}
        {s.icp && (
          <section id="icp" className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 scroll-mt-24">
            <SectionTitle icon={Users} tone="bg-sky-100 text-sky-700">{l.icp}</SectionTitle>
            <div className="grid md:grid-cols-2 gap-6 mb-6">
              <div>
                <h3 className="font-semibold text-gray-900 mb-1.5">{l.demographics}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{s.icp.demographics || '—'}</p>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-1.5">{l.psychographics}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{s.icp.psychographics || '—'}</p>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-4">
              {arr(s.icp.painPoints).length > 0 && (
                <div className="p-4 rounded-xl bg-red-50/50 border border-red-100">
                  <h3 className="font-semibold text-gray-900 mb-2.5">{l.pains}</h3>
                  <ul className="space-y-2">{arr(s.icp.painPoints).map((p, i) => <li key={i} className="flex gap-2.5 text-sm text-gray-700"><span className="text-red-500 font-bold">–</span>{p}</li>)}</ul>
                </div>
              )}
              {arr(s.icp.goals).length > 0 && (
                <div className="p-4 rounded-xl bg-green-50/50 border border-green-100">
                  <h3 className="font-semibold text-gray-900 mb-2.5">{l.goals}</h3>
                  <ul className="space-y-2">{arr(s.icp.goals).map((g, i) => <li key={i} className="flex gap-2.5 text-sm text-gray-700"><span className="text-green-600 font-bold">+</span>{g}</li>)}</ul>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ── 4. Needs & problems ── */}
        {(s.icp?.needs?.length > 0 || s.icp?.problems?.length > 0) && (
          <section id="needs" className="grid lg:grid-cols-2 gap-6 scroll-mt-24">
            {([
              [l.needs, s.icp.needs ?? [], 'green', l.fulfil, (n: IcpNeed | IcpProblem) => (n as IcpNeed).fulfillment],
              [l.problems, s.icp.problems ?? [], 'orange', l.context, (n: IcpNeed | IcpProblem) => (n as IcpProblem).context],
            ] as [string, (IcpNeed | IcpProblem)[], 'green' | 'orange', string, (n: IcpNeed | IcpProblem) => string][]).filter(([, items]) => items.length > 0).map(([title, items, tone, prefix, body]) => (
              <div key={title} className="bg-white rounded-2xl border border-gray-200 p-6">
                <h2 className="text-lg font-bold text-gray-900 mb-4">{title}</h2>
                <div className="space-y-3">
                  {items.map((it, idx) => (
                    <div key={idx} className={`p-4 rounded-xl border ${tone === 'green' ? 'bg-green-50/50 border-green-100' : 'bg-orange-50/50 border-orange-100'}`}>
                      <div className="flex items-start gap-3">
                        <span className={`w-6 h-6 rounded-full text-white text-xs font-bold flex items-center justify-center flex-shrink-0 ${tone === 'green' ? 'bg-green-500' : 'bg-orange-500'}`}>{idx + 1}</span>
                        <div className="min-w-0">
                          <h3 className="font-semibold text-gray-900 text-sm">{it.title}</h3>
                          <p className="text-sm text-gray-600 leading-relaxed mt-1"><span className="font-medium text-gray-700">{prefix} : </span>{body(it)}</p>
                          {it.anchor && <p className="text-xs text-gray-400 mt-1.5">{l.basedOn} : {it.anchor}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </section>
        )}

        {/* ── 5. Channels & tactics ── */}
        {(primary.length > 0 || (s.tactics?.length ?? 0) > 0) && (
          <section id="channels" className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 scroll-mt-24">
            <SectionTitle icon={Megaphone} tone="bg-blue-100 text-blue-700">{l.channels}</SectionTitle>
            <div className="grid md:grid-cols-2 gap-5 mb-8">
              {([[l.primary, primary, true], [l.secondary, secondary, false]] as [string, string[], boolean][]).filter(([, c]) => c.length > 0).map(([title, chans, isPrimary]) => (
                <div key={title}>
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">{title}</h3>
                  <ul className="space-y-2">
                    {chans.map((ch, i) => {
                      const { name, detail } = splitChannel(ch);
                      return (
                        <li key={i} className={`p-3 rounded-xl border ${isPrimary ? 'bg-blue-50/60 border-blue-100' : 'bg-gray-50 border-gray-200'}`}>
                          <p className={`text-sm font-semibold ${isPrimary ? 'text-blue-800' : 'text-gray-800'}`}>{name}</p>
                          {detail && <p className="text-xs text-gray-600 mt-0.5 leading-relaxed">{detail}</p>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>

            {s.tactics?.length > 0 && (
              <>
                <h3 className="text-lg font-bold text-gray-900 mb-4">{l.tactics}</h3>
                <ol className="grid md:grid-cols-2 gap-3">
                  {s.tactics.map((tactic, idx) => (
                    <li key={idx} className="group relative p-4 rounded-xl border border-gray-200 hover:border-blue-200 hover:bg-blue-50/30 transition-colors">
                      <div className="flex gap-3">
                        <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-sm font-bold flex items-center justify-center flex-shrink-0">{idx + 1}</span>
                        <p className="text-sm text-gray-700 leading-relaxed pr-6">
                          {itemText(tactic)}
                          {isEstimate(tactic) && <Estimate label={l.estimate} />}
                        </p>
                      </div>
                      <button onClick={() => copyToClipboard(`t${idx}`, itemText(tactic))} className="absolute top-3 right-3 p-1 rounded-md text-gray-300 hover:text-blue-600 hover:bg-white opacity-100 sm:opacity-0 group-hover:opacity-100 transition" aria-label={l.copy}>
                        {copiedField === `t${idx}` ? <Check size={14} className="text-green-600" /> : <Copy size={14} />}
                      </button>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        )}

        {/* Legacy KPI fallback (strategies saved before v2.4) */}
        {!kit && s.kpis && s.kpis.length > 0 && (
          <section className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-gray-900 mb-4">{l.kpis}</h2>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {s.kpis.map((kpi, idx) => (
                <div key={idx} className="p-4 bg-green-50/50 rounded-xl border border-green-100 text-sm text-gray-700">
                  {itemText(kpi)}{isEstimate(kpi) && <Estimate label={l.estimate} />}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── 6. Timeline ── */}
        {timeline.length > 0 && (
          <section id="timeline" className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 scroll-mt-24">
            <SectionTitle icon={CalendarRange} tone="bg-violet-100 text-violet-700">{l.timeline}</SectionTitle>
            {timeline.length === 1 ? (
              <p className="text-gray-700 leading-relaxed bg-violet-50/60 p-4 rounded-xl border-l-4 border-violet-500">{timeline[0].body}</p>
            ) : (
              <ol className="relative grid md:grid-cols-2 xl:grid-cols-4 gap-4">
                {timeline.map((ph, i) => (
                  <li key={i} className="p-4 rounded-xl bg-violet-50/50 border border-violet-100">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-6 h-6 rounded-full bg-violet-600 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                      <span className="text-sm font-bold text-violet-900">{ph.label}</span>
                    </div>
                    <p className="text-sm text-gray-700 leading-relaxed">{ph.body}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        )}

        {/* ── Next steps ── */}
        <section className="rounded-2xl bg-gradient-to-br from-gray-900 to-blue-900 p-6 sm:p-8 text-white">
          <h2 className="text-xl font-bold">{l.next}</h2>
          <p className="text-sm text-blue-100 mt-1 mb-5">{l.nextDesc}</p>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {nextSteps.map(({ icon: Icon, title, desc, to }) => (
              <button key={to} onClick={() => navigate(to)} className="text-left p-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/10 transition-colors">
                <Icon size={18} className="text-blue-200 mb-2" />
                <p className="font-semibold text-sm flex items-center gap-1">{title} <ArrowRight size={14} /></p>
                <p className="text-xs text-blue-100/80 mt-0.5">{desc}</p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
