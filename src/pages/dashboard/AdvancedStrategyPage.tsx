import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Brain, Network, Search, ShieldCheck, Sparkles, Workflow, Database,
  FileText, Megaphone, Magnet, MessagesSquare, LineChart, Stethoscope, CalendarRange, Wallet, Target, Clock, Check,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';

// SCN Pipeline — page de présentation de l'offre (remplace l'ancien moteur "Stratégie avancée"
// qui appelait generate-content en mode marketing_strategy). Aucun appel IA, aucun débit de crédits.

const CALENDLY_URL = 'https://calendly.com/gharbisedky/inception-call';

interface StrategyRow {
  id: string;
  business_name: string;
  website: string;
  strategy_data: Record<string, unknown>;
}

type Pos = { x: number; y: number };
interface GraphGroup { key: string; kind: string; relation: string; items: string[]; pos: Pos }

const W = 1000;
const H = 640;
const CENTER: Pos = { x: 500, y: 320 };

const arr = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim().length > 0) : []);
const short = (s: string, n = 38) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const channelName = (c: string) => c.replace(/\s*\(.*\)\s*$/, '').trim();
const uniq = (xs: string[]) => [...new Set(xs.map(x => x.trim()).filter(Boolean))];
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

function buildGraph(name: string, s: Record<string, unknown>): GraphGroup[] {
  const site = obj(s.siteAnalysis);
  const icp = obj(s.icp);
  const kit = obj(s.prospectingKit);
  const pb = obj(s.leadGenPlaybook);
  const ta = obj(pb.targetAccounts);
  const channels = obj(s.channels);
  const desc = obj(icp.description);
  const titles = (v: unknown) => (Array.isArray(v) ? v.map(x => obj(x).title).filter((t): t is string => typeof t === 'string') : []);

  const users = uniq([typeof kit.prospectJobTitle === 'string' ? kit.prospectJobTitle : '', ...arr(ta.jobTitles)]).slice(0, 3);
  const offers = (arr(site.offers).length ? arr(site.offers) : arr(desc.capabilities)).slice(0, 3);
  const demo = typeof icp.demographics === 'string' ? icp.demographics.split(/[,;.:(]/)[0] : '';
  const targets = (arr(ta.industries).length ? arr(ta.industries) : [demo]).filter(Boolean).slice(0, 3);
  const solves = titles(icp.problems).slice(0, 3);
  const mentions = uniq(['Site web', 'LinkedIn', ...arr(channels.primary).map(channelName)]).slice(0, 4);
  const associated = (arr(ta.searchKeywords).length ? arr(ta.searchKeywords) : titles(icp.needs)).slice(0, 3);

  return [
    { key: 'users', kind: 'Décideurs', relation: 'utilise', items: users.length ? users : ['Décideurs cibles'], pos: { x: 500, y: 62 } },
    { key: 'offers', kind: 'Offres', relation: 'fournit', items: offers.length ? offers : ['Offre principale'], pos: { x: 150, y: 185 } },
    { key: 'targets', kind: 'Marchés', relation: 'cible', items: targets.length ? targets : ['Marché cible'], pos: { x: 850, y: 185 } },
    { key: 'solves', kind: 'Problèmes', relation: 'résout', items: solves.length ? solves : ['Problème client'], pos: { x: 850, y: 470 } },
    { key: 'associated', kind: 'Concepts', relation: 'associé à', items: associated.length ? associated : [name], pos: { x: 150, y: 470 } },
    { key: 'mentions', kind: 'Sources', relation: 'mentionné sur', items: mentions, pos: { x: 500, y: 585 } },
  ];
}

function KnowledgeGraph({ name, groups }: { name: string; groups: GraphGroup[] }) {
  return (
    <>
      {/* Desktop: graphe */}
      <div className="hidden md:block relative w-full" style={{ aspectRatio: `${W} / ${H}` }}>
        <style>{'@keyframes scnDash{to{stroke-dashoffset:-24}}'}</style>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 w-full h-full" aria-hidden="true">
          {groups.map(g => {
            const toCenter = g.key === 'users';
            const from = toCenter ? g.pos : CENTER;
            const to = toCenter ? CENTER : g.pos;
            const mx = (g.pos.x + CENTER.x) / 2;
            const my = (g.pos.y + CENTER.y) / 2;
            return (
              <g key={g.key}>
                <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#93c5fd" strokeWidth="2" strokeDasharray="6 6"
                  style={{ animation: 'scnDash 1.6s linear infinite' }} />
                <text x={mx} y={my} textAnchor="middle" dominantBaseline="middle" fontSize="15" fontWeight="600" fill="#1d4ed8"
                  stroke="#f8fafc" strokeWidth="6" paintOrder="stroke">{g.relation}</text>
              </g>
            );
          })}
        </svg>

        {groups.map(g => (
          <div key={g.key} className="absolute -translate-x-1/2 -translate-y-1/2 w-[21%] bg-white border border-gray-200 rounded-xl shadow-sm px-3 py-2.5"
            style={{ left: `${(g.pos.x / W) * 100}%`, top: `${(g.pos.y / H) * 100}%` }}>
            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1">{g.kind}</p>
            <ul className="space-y-0.5">
              {g.items.map((it, i) => <li key={i} className="text-xs text-gray-800 leading-snug" title={it}>{short(it)}</li>)}
            </ul>
          </div>
        ))}

        <div className="absolute -translate-x-1/2 -translate-y-1/2 text-center" style={{ left: '50%', top: '50%' }}>
          <div className="relative">
            <span className="absolute inset-0 rounded-2xl bg-blue-500/30 animate-ping" />
            <div className="relative px-6 py-4 rounded-2xl bg-blue-600 text-white shadow-lg">
              <p className="text-lg font-bold">{name}</p>
              <p className="text-[11px] text-blue-100 mt-0.5">dirigée par CEO {name}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile: liste de relations */}
      <div className="md:hidden space-y-2">
        <div className="px-4 py-3 rounded-xl bg-blue-600 text-white font-bold text-center">{name}</div>
        {groups.map(g => (
          <div key={g.key} className="p-3 rounded-xl bg-white border border-gray-200">
            <p className="text-xs text-blue-700 font-semibold">{g.key === 'users' ? `${g.kind} → ${g.relation} → ${name}` : `${name} → ${g.relation} →`}</p>
            <p className="text-sm text-gray-800 mt-1">{g.items.join(' · ')}</p>
          </div>
        ))}
      </div>
    </>
  );
}

function CalendlyInline({ company }: { company: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const params = new URLSearchParams({
      hide_gdpr_banner: '1',
      utm_source: 'mplateforme',
      utm_medium: 'app',
      utm_campaign: 'scn-pipeline',
      utm_content: company.slice(0, 80),
    });
    const url = `${CALENDLY_URL}?${params.toString()}`;
    type CalendlyWindow = Window & { Calendly?: { initInlineWidget: (o: { url: string; parentElement: HTMLElement }) => void } };
    const w = window as CalendlyWindow;
    const init = () => {
      if (!ref.current || !w.Calendly) return;
      ref.current.innerHTML = '';
      w.Calendly.initInlineWidget({ url, parentElement: ref.current });
    };
    if (w.Calendly) { init(); return; }
    let script = document.querySelector<HTMLScriptElement>('script[data-calendly-widget]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://assets.calendly.com/assets/external/widget.js';
      script.async = true;
      script.dataset.calendlyWidget = '1';
      document.body.appendChild(script);
    }
    script.addEventListener('load', init);
    return () => script?.removeEventListener('load', init);
  }, [company]);
  return <div ref={ref} style={{ minWidth: 320, height: 700 }} className="w-full" />;
}

export function AdvancedStrategyPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [row, setRow] = useState<StrategyRow | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    supabase
      .from('marketing_strategies')
      .select('id, business_name, website, strategy_data')
      .eq('id', id)
      .maybeSingle()
      .then(({ data }) => {
        setRow((data as StrategyRow | null) ?? null);
        setIsLoading(false);
      });
  }, [id]);

  if (isLoading) {
    return <div className="flex justify-center py-32"><div className="w-8 h-8 border-2 border-blue-200 border-t-blue-600 rounded-full animate-spin" /></div>;
  }
  if (!row) {
    return (
      <div className="p-8">
        <button onClick={() => navigate('/dashboard/strategies')} className="flex items-center gap-2 text-gray-600 hover:text-blue-600 font-medium">
          <ArrowLeft size={18} /> Retour aux stratégies
        </button>
        <p className="mt-10 text-gray-500">Impossible de charger cette stratégie.</p>
      </div>
    );
  }

  const name = row.business_name || 'votre entreprise';
  const s = row.strategy_data ?? {};
  const groups = buildGraph(name, s);
  const kit = obj(s.prospectingKit);
  const pb = obj(s.leadGenPlaybook);
  const jobTitle = typeof kit.prospectJobTitle === 'string' ? kit.prospectJobTitle : 'décideurs cibles';
  const magnet = typeof obj(pb.leadMagnet).title === 'string' ? (obj(pb.leadMagnet).title as string) : '';
  const scrollToCall = () => document.getElementById('scn-call')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const aiSteps = [
    { icon: Search, t: 'Identifie l\'intention', d: 'Ce que l\'acheteur cherche vraiment.' },
    { icon: Network, t: 'Consulte son graphe', d: 'Les entités et relations qu\'il connaît.' },
    { icon: Target, t: 'Sélectionne les entités', d: 'Les plus pertinentes pour l\'intention.' },
    { icon: ShieldCheck, t: 'Vérifie la crédibilité', d: 'Sources, cohérence, preuves.' },
    { icon: Sparkles, t: 'Recommande 2 ou 3 acteurs', d: 'Les autres n\'existent pas dans la réponse.' },
  ];

  const modules = [
    { icon: Brain, t: 'Cartographie des intentions', d: `Pipeline sémantique (JSON) qui mappe les intentions et micro-intentions du marché de ${name}, regroupées en hubs prioritaires à forte intention d'achat.` },
    { icon: Database, t: 'Entité & données structurées', d: `Schema markup, fiches et profils cohérents : site, LinkedIn de l'entreprise et des fondateurs, annuaires. ${name} devient une entité clairement identifiable, pas une simple URL.` },
    { icon: FileText, t: 'Hubs de contenu', d: 'Pages piliers et clusters « savoir » (informationnel) et « faire » (transactionnel), formatés pour être repris par Google et les assistants IA : FAQ, comparatifs, définitions.' },
    { icon: Megaphone, t: 'Autorité éditoriale', d: 'Partenariats éditoriaux, PR sectorielle, tribunes et thought leadership des fondateurs : des sources tierces réelles qui confirment chaque relation du graphe.' },
    { icon: Magnet, t: 'Capture & nurturing', d: 'Lead magnets, landing pages, scoring et workflows CRM : chaque visite à forte intention devient un contact suivi, jour et nuit.' },
    { icon: MessagesSquare, t: 'Support → RAG → FAQ', d: 'Les questions réelles de vos clients alimentent une base RAG qui enrichit automatiquement la FAQ publique : le contenu suit la demande du marché.' },
    { icon: LineChart, t: 'Mesure en continu', d: 'GA4, tracking UTM et tableau de bord live : MQL → SQL → rendez-vous, temps passé sur les hubs, conversion des landing pages.' },
  ];

  const roadmap = [
    { when: 'J0 – J7', t: 'Diagnostic & feuille de route', items: ['Kick-off 90 min avec le CEO', 'Audit métriques et Narrative Equity', '3 à 5 KPIs de traction prioritaires', 'Roadmap 30/60/90 signée'] },
    { when: 'J8 – J30', t: 'Fondations sémantiques', items: ['3 hubs sémantiques prioritaires', 'Architecture silo piliers + clusters', '1 lead magnet en ligne', 'Tracking GA4 / GTM / CRM'] },
    { when: 'J31 – J60', t: 'Déploiement & capture', items: ['3 pages piliers + 6 articles + 3 pages transactionnelles', 'Campagne Search / LinkedIn de validation', 'Workflows CRM : capture → scoring → nurturing', 'Premier pipeline de MQL'] },
    { when: 'J61 – J90', t: 'Amplification & preuves', items: ['PR, syndication et cas client publié', 'A/B tests landing pages et formulaires', 'Campagnes géociblées et partenariats régionaux', 'Rapport de traction + 3 assets prêts pour la data room'] },
  ];

  return (
    <div className="max-w-screen-xl mx-auto p-4 sm:p-8">
      <button onClick={() => navigate(`/dashboard/strategies/${row.id}`)} className="flex items-center gap-2 text-gray-600 hover:text-blue-600 transition-colors font-medium text-sm mb-6">
        <ArrowLeft size={18} /> Retour à la stratégie
      </button>

      {/* Hero */}
      <section className="rounded-3xl bg-gradient-to-br from-gray-950 via-slate-900 to-blue-950 text-white p-6 sm:p-12 mb-8 overflow-hidden relative">
        <div className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-blue-600/20 blur-3xl" />
        <p className="relative inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold tracking-wider uppercase">
          <Workflow size={14} /> SCN Pipeline · {name}
        </p>
        <h1 className="relative text-3xl sm:text-5xl font-bold leading-tight mt-5 max-w-4xl">
          Demain, la question ne sera plus « Comment être premier sur Google ? »
        </h1>
        <p className="relative text-xl sm:text-2xl text-blue-200 font-semibold mt-4 max-w-4xl">
          Mais : « {name} est-elle un nœud important du knowledge graph utilisé par les IA ? »
        </p>
        <p className="relative text-blue-100/80 mt-5 max-w-2xl leading-relaxed">
          Quand vos prospects et vos investisseurs interrogent ChatGPT, Perplexity ou Gemini, ces assistants ne listent plus des pages : ils recommandent quelques acteurs. Le SCN Pipeline construit, prouve et entretient la place de {name} dans ce graphe, et transforme cette visibilité en rendez-vous mesurables.
        </p>
        <div className="relative flex flex-wrap gap-3 mt-8">
          <button onClick={scrollToCall} className="inline-flex items-center gap-2 px-6 py-3.5 bg-white text-gray-900 font-semibold rounded-xl hover:bg-blue-50 transition-colors">
            Réserver l'appel stratégique (30 min) <ArrowRight size={18} />
          </button>
          <span className="inline-flex items-center gap-2 text-sm text-blue-100/80"><Clock size={15} /> Zoom · 30 minutes · votre graphe analysé en direct</span>
        </div>
      </section>

      {/* Comment une IA choisit */}
      <section className="mb-10">
        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-1">Comment un assistant IA choisit qui recommander</h2>
        <p className="text-sm text-gray-500 mb-5">Dans un monde dominé par les assistants IA, le classement ressemble de plus en plus à ceci :</p>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {aiSteps.map(({ icon: Icon, t, d }, i) => (
            <li key={t} className="relative p-4 rounded-2xl bg-white border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-7 h-7 rounded-lg bg-blue-600 text-white text-sm font-bold flex items-center justify-center">{i + 1}</span>
                <Icon size={18} className="text-blue-600" />
              </div>
              <p className="font-semibold text-gray-900 text-sm">{t}</p>
              <p className="text-xs text-gray-500 mt-1">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Knowledge graph */}
      <section className="mb-10 rounded-3xl bg-slate-50 border border-gray-200 p-5 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 mb-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Ce qu'une IA devrait voir de {name}</h2>
            <p className="text-sm text-gray-500 mt-1 max-w-2xl">Un moteur de recherche classique voit des pages. Un knowledge graph voit des entités et des relations. Chaque élément devient un nœud, chaque lien une relation, construits ici à partir de votre stratégie marketing.</p>
          </div>
        </div>
        <KnowledgeGraph name={name} groups={groups} />
        <div className="mt-6 p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-200">
          <p className="text-sm text-amber-900 leading-relaxed">
            <strong>Une relation n'existe pour une IA que si des sources crédibles la confirment.</strong> Chaque relation de ce graphe que rien ne prouve en ligne est une place libre : si {name} ne l'occupe pas, l'assistant recommandera un concurrent qui l'a documentée. Les premières entités bien établies sur un sujet sont aussi les plus difficiles à déloger.
          </p>
        </div>
      </section>

      {/* 24/7 */}
      <section className="mb-10">
        <div className="grid lg:grid-cols-2 gap-4 mb-6">
          <div className="p-6 rounded-2xl border border-gray-200 bg-white">
            <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Avant</p>
            <h3 className="text-lg font-bold text-gray-900 mt-1">De l'optimisation louée au mois</h3>
            <ul className="mt-3 space-y-2 text-sm text-gray-600">
              <li>– La publicité est une location : vous arrêtez de payer, vous disparaissez.</li>
              <li>– Des actions ponctuelles, un rapport mensuel, et peu d'actifs qui restent.</li>
              <li>– Du trafic, mais rarement une ligne de revenus que le board peut lire.</li>
            </ul>
          </div>
          <div className="p-6 rounded-2xl border-2 border-blue-200 bg-blue-50/60">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-600">SCN Pipeline</p>
            <h3 className="text-lg font-bold text-gray-900 mt-1">Une structure qui tourne 24 h/24, 7 j/7 pour {name}</h3>
            <ul className="mt-3 space-y-2 text-sm text-gray-700">
              <li className="flex gap-2"><Check size={16} className="text-blue-600 mt-0.5 flex-shrink-0" /> Un actif qui s'accumule : chaque contenu, chaque source, chaque relation reste et travaille.</li>
              <li className="flex gap-2"><Check size={16} className="text-blue-600 mt-0.5 flex-shrink-0" /> Capture, scoring et nurturing automatisés : aucune intention d'achat perdue la nuit ou le week-end.</li>
              <li className="flex gap-2"><Check size={16} className="text-blue-600 mt-0.5 flex-shrink-0" /> Un canal d'acquisition à coût marginal décroissant : CAC moyen en baisse, runway allongé.</li>
            </ul>
          </div>
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 mb-4">Ce qui tourne en continu pour créer de la traction mesurable</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {modules.map(({ icon: Icon, t, d }) => (
            <div key={t} className="p-5 rounded-2xl bg-white border border-gray-200 hover:border-blue-200 transition-colors">
              <Icon size={20} className="text-blue-600 mb-3" />
              <p className="font-semibold text-gray-900 text-sm">{t}</p>
              <p className="text-xs text-gray-600 mt-1.5 leading-relaxed">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Diagnostic / Campagnes / Budget */}
      <section className="mb-10 grid lg:grid-cols-3 gap-4">
        <div className="p-6 rounded-2xl bg-white border border-gray-200">
          <div className="flex items-center gap-2 mb-3"><Stethoscope size={20} className="text-blue-600" /><h3 className="font-bold text-gray-900 text-lg">Diagnostic</h3></div>
          <ul className="space-y-2 text-sm text-gray-700">
            <li>• Audit des métriques : MRR, CAC, LTV, churn, funnel.</li>
            <li>• Audit « Deck vs Google vs IA » : ce que Google et les assistants disent aujourd'hui de {name}, comparé à votre pitch.</li>
            <li>• Cartographie du graphe : relations prouvées, relations manquantes, concurrents qui occupent vos nœuds.</li>
            <li>• Founder–market fit : la place des fondateurs dans le récit.</li>
          </ul>
        </div>
        <div className="p-6 rounded-2xl bg-white border border-gray-200">
          <div className="flex items-center gap-2 mb-3"><Megaphone size={20} className="text-blue-600" /><h3 className="font-bold text-gray-900 text-lg">Campagnes</h3></div>
          <ul className="space-y-2 text-sm text-gray-700">
            <li>• Lead magnet + landing page SEO{magnet ? <> (piste pour {name} : <em>{magnet}</em>)</> : null}.</li>
            <li>• Campagne Search / LinkedIn de validation d'intention.</li>
            <li>• Séquence hybride vers les {jobTitle} : e-mail + LinkedIn (J1–3), étude de cas (J4–5), appel ciblé (J6–7), relance (J8+).</li>
            <li>• Partenariats éditoriaux, PR sectorielle et cas client publié.</li>
          </ul>
        </div>
        <div className="p-6 rounded-2xl bg-white border border-gray-200">
          <div className="flex items-center gap-2 mb-3"><Wallet size={20} className="text-blue-600" /><h3 className="font-bold text-gray-900 text-lg">Budget</h3></div>
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-100">
              <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide">Phase 1 · Déblocage · 3 mois</p>
              <p className="text-2xl font-bold text-gray-900">3 000 €</p>
              <p className="text-xs text-gray-600">Preuves rapides, pipeline initial. 50 % à la signature, 50 % à J30.</p>
            </div>
            <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Phase 2 · Industrialisation · 6 mois</p>
              <p className="text-2xl font-bold text-gray-900">7 000 €</p>
              <p className="text-xs text-gray-600">Automatisation, production premium, investor hub, transfert.</p>
            </div>
            <p className="text-xs text-gray-500">Budget média (Search, LinkedIn) à la charge du client, défini au diagnostic. Options sur devis.</p>
          </div>
        </div>
      </section>

      {/* Roadmap 90 j */}
      <section className="mb-10">
        <div className="flex items-center gap-2 mb-4"><CalendarRange size={22} className="text-blue-600" /><h2 className="text-xl sm:text-2xl font-bold text-gray-900">Roadmap 90 jours</h2></div>
        <ol className="grid md:grid-cols-2 xl:grid-cols-4 gap-3">
          {roadmap.map((step, i) => (
            <li key={step.when} className="p-5 rounded-2xl bg-white border border-gray-200">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center">{i + 1}</span>
                <span className="text-sm font-bold text-blue-700">{step.when}</span>
              </div>
              <p className="font-semibold text-gray-900 mb-2">{step.t}</p>
              <ul className="space-y-1.5">
                {step.items.map(it => <li key={it} className="flex gap-2 text-sm text-gray-600"><Check size={15} className="text-green-600 mt-0.5 flex-shrink-0" />{it}</li>)}
              </ul>
            </li>
          ))}
        </ol>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
          {[['MQL / mois', 'objectif fixé à J7'], ['8–12 %', 'conversion landing → MQL'], ['> 2 min 30', 'temps passé sur les hubs'], ['3 assets', 'prêts pour la data room à J90']].map(([k, v]) => (
            <div key={k} className="p-4 rounded-xl bg-slate-50 border border-gray-200">
              <p className="text-lg font-bold text-gray-900">{k}</p>
              <p className="text-xs text-gray-500">{v}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400 mt-2">Objectifs indicatifs, ajustés au diagnostic. Aucune performance n'est garantie.</p>
      </section>

      {/* CTA + Calendly */}
      <section id="scn-call" className="rounded-3xl bg-gradient-to-br from-blue-700 to-indigo-800 text-white p-5 sm:p-10 scroll-mt-6">
        <div className="max-w-3xl">
          <h2 className="text-2xl sm:text-3xl font-bold">Le knowledge graph de votre marché se construit maintenant, avec ou sans {name}.</h2>
          <p className="text-blue-100 mt-3 leading-relaxed">
            En 30 minutes sur Zoom, on regarde ensemble ce que les assistants IA associent aujourd'hui à {name}, les relations qui manquent et les 3 premières actions pour transformer cette place en rendez-vous commerciaux.
          </p>
        </div>
        <div className="mt-6 rounded-2xl bg-white overflow-hidden">
          <CalendlyInline company={name} />
        </div>
        <p className="mt-3 text-sm text-blue-100">
          Le calendrier ne s'affiche pas ?{' '}
          <a href={`${CALENDLY_URL}?utm_source=mplateforme&utm_campaign=scn-pipeline`} target="_blank" rel="noopener noreferrer" className="font-semibold text-white underline">Ouvrir la prise de rendez-vous dans un nouvel onglet</a>
        </p>
      </section>
    </div>
  );
}
