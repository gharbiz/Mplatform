import { useState } from 'react';
import { Check, Copy, Filter, Gift, Linkedin, Mail, MessageSquareQuote, HelpCircle, Target } from 'lucide-react';

// v2.6 — optional "leadGenPlaybook" block returned by generate-strategy.
// Every field is optional: strategies generated before v2.6 simply don't render this block.
export interface LeadGenPlaybook {
  targetAccounts?: {
    industries?: string[];
    companySize?: string;
    geography?: string;
    jobTitles?: string[];
    buyingSignals?: string[];
    searchKeywords?: string[];
  };
  leadMagnet?: { title?: string; format?: string; promise?: string; anchor?: string };
  linkedinSequence?: { connectionNote?: string; followUpMessage?: string };
  emailFollowUps?: { dayOffset?: number; subject?: string; body?: string; anchor?: string }[];
  objectionHandling?: { objection?: string; response?: string }[];
  discoveryQuestions?: string[];
}

type Lang = 'fr' | 'en';

const L = {
  fr: {
    title: 'Playbook de génération de leads',
    subtitle: 'Tout ce qu\'il faut pour construire la liste de comptes et lancer la séquence dès aujourd\'hui.',
    targeting: 'Ciblage des comptes',
    targetingHint: 'À reporter dans Sales Navigator, Apollo, Lemlist ou l\'outil de recherche de leads.',
    industries: 'Secteurs',
    size: 'Taille d\'entreprise',
    geo: 'Zone',
    titles: 'Intitulés de poste',
    signals: 'Signaux d\'achat à surveiller',
    keywords: 'Mots-clés de recherche',
    copyFilters: 'Copier les filtres',
    magnet: 'Lead magnet',
    linkedin: 'Séquence LinkedIn',
    connection: 'Note de connexion',
    followUp: 'Message de relance (après acceptation)',
    emails: 'Relances e-mail',
    day: 'J+{n}',
    subject: 'Objet',
    objections: 'Traitement des objections',
    discovery: 'Questions de découverte (qualification)',
    copy: 'Copier',
    copied: 'Copié',
    estimate: 'estimation',
    chars: '{n} car.',
  },
  en: {
    title: 'Lead generation playbook',
    subtitle: 'Everything you need to build the account list and launch the sequence today.',
    targeting: 'Account targeting',
    targetingHint: 'Paste into Sales Navigator, Apollo, Lemlist or your lead search tool.',
    industries: 'Industries',
    size: 'Company size',
    geo: 'Geography',
    titles: 'Job titles',
    signals: 'Buying signals to watch',
    keywords: 'Search keywords',
    copyFilters: 'Copy filters',
    magnet: 'Lead magnet',
    linkedin: 'LinkedIn sequence',
    connection: 'Connection note',
    followUp: 'Follow-up message (after acceptance)',
    emails: 'Email follow-ups',
    day: 'Day +{n}',
    subject: 'Subject',
    objections: 'Objection handling',
    discovery: 'Discovery questions (qualification)',
    copy: 'Copy',
    copied: 'Copied',
    estimate: 'estimate',
    chars: '{n} chars',
  },
} as const;

const fill = (s: string, n: number | string) => s.replace('{n}', String(n));
const isEstimate = (a?: string) => a?.trim().toLowerCase() === 'estimate';
const list = (v?: string[]) => (Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()) : []);

export function hasLeadGenPlaybook(p: unknown): p is LeadGenPlaybook {
  return !!p && typeof p === 'object' && Object.keys(p as object).length > 0;
}

export function leadGenPlaybookToMarkdown(p: LeadGenPlaybook, lang: Lang): string[] {
  const l = L[lang];
  const out: string[] = [`## ${l.title}`, ''];
  const ta = p.targetAccounts;
  if (ta) {
    out.push(`### ${l.targeting}`);
    if (list(ta.industries).length) out.push(`- **${l.industries} :** ${list(ta.industries).join(', ')}`);
    if (ta.companySize) out.push(`- **${l.size} :** ${ta.companySize}`);
    if (ta.geography) out.push(`- **${l.geo} :** ${ta.geography}`);
    if (list(ta.jobTitles).length) out.push(`- **${l.titles} :** ${list(ta.jobTitles).join(', ')}`);
    if (list(ta.buyingSignals).length) out.push(`- **${l.signals} :** ${list(ta.buyingSignals).join(' ; ')}`);
    if (list(ta.searchKeywords).length) out.push(`- **${l.keywords} :** ${list(ta.searchKeywords).join(', ')}`);
    out.push('');
  }
  if (p.leadMagnet?.title) {
    out.push(`### ${l.magnet}`, `**${p.leadMagnet.title}**${p.leadMagnet.format ? ` (${p.leadMagnet.format})` : ''}`, p.leadMagnet.promise ?? '', '');
  }
  if (p.linkedinSequence) {
    out.push(`### ${l.linkedin}`);
    if (p.linkedinSequence.connectionNote) out.push(`**${l.connection} :** ${p.linkedinSequence.connectionNote}`, '');
    if (p.linkedinSequence.followUpMessage) out.push(`**${l.followUp} :** ${p.linkedinSequence.followUpMessage}`, '');
  }
  if (p.emailFollowUps?.length) {
    out.push(`### ${l.emails}`);
    p.emailFollowUps.forEach(e => {
      out.push(`**${fill(l.day, e.dayOffset ?? '?')} — ${l.subject} : ${e.subject ?? ''}**`, e.body ?? '', '');
    });
  }
  if (p.objectionHandling?.length) {
    out.push(`### ${l.objections}`);
    p.objectionHandling.forEach(o => out.push(`- **« ${o.objection ?? ''} »** → ${o.response ?? ''}`));
    out.push('');
  }
  if (list(p.discoveryQuestions).length) {
    out.push(`### ${l.discovery}`, ...list(p.discoveryQuestions).map((q, i) => `${i + 1}. ${q}`), '');
  }
  return out;
}

function CopyButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); })}
      className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 px-2 py-1 rounded-md hover:bg-blue-50 transition-colors"
    >
      {copied ? <Check size={13} /> : <Copy size={13} />}
      {copied ? copiedLabel : label}
    </button>
  );
}

function Chips({ items, tone = 'gray' }: { items: string[]; tone?: 'gray' | 'blue' | 'amber' }) {
  const cls = tone === 'blue' ? 'bg-blue-50 text-blue-700 border-blue-100' : tone === 'amber' ? 'bg-amber-50 text-amber-800 border-amber-100' : 'bg-gray-50 text-gray-700 border-gray-200';
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((it, i) => <span key={i} className={`px-2.5 py-1 text-xs rounded-lg border ${cls}`}>{it}</span>)}
    </div>
  );
}

export function LeadGenPlaybookSection({ playbook, lang, id }: { playbook: LeadGenPlaybook; lang: Lang; id?: string }) {
  const l = L[lang];
  const ta = playbook.targetAccounts;
  const filtersText = ta ? [
    list(ta.industries).length ? `${l.industries}: ${list(ta.industries).join(', ')}` : '',
    ta.companySize ? `${l.size}: ${ta.companySize}` : '',
    ta.geography ? `${l.geo}: ${ta.geography}` : '',
    list(ta.jobTitles).length ? `${l.titles}: ${list(ta.jobTitles).join(', ')}` : '',
    list(ta.searchKeywords).length ? `${l.keywords}: ${list(ta.searchKeywords).join(', ')}` : '',
  ].filter(Boolean).join('\n') : '';

  const emails = (playbook.emailFollowUps ?? []).filter(e => e && (e.subject || e.body));
  const objections = (playbook.objectionHandling ?? []).filter(o => o && o.objection);
  const questions = list(playbook.discoveryQuestions);

  return (
    <section id={id} className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-8 scroll-mt-24">
      <div className="flex items-start gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center flex-shrink-0">
          <Target size={20} className="text-emerald-700" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">{l.title}</h2>
          <p className="text-sm text-gray-500 mt-0.5">{l.subtitle}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {ta && (
          <div className="p-5 rounded-xl border border-gray-200 bg-gray-50/60 lg:col-span-2">
            <div className="flex items-center justify-between gap-3 mb-1">
              <h3 className="flex items-center gap-2 font-semibold text-gray-900"><Filter size={16} className="text-gray-500" /> {l.targeting}</h3>
              {filtersText && <CopyButton text={filtersText} label={l.copyFilters} copiedLabel={l.copied} />}
            </div>
            <p className="text-xs text-gray-500 mb-4">{l.targetingHint}</p>
            <div className="grid sm:grid-cols-2 gap-4">
              {list(ta.industries).length > 0 && <div><p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{l.industries}</p><Chips items={list(ta.industries)} tone="blue" /></div>}
              {list(ta.jobTitles).length > 0 && <div><p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{l.titles}</p><Chips items={list(ta.jobTitles)} tone="blue" /></div>}
              {ta.companySize && <div><p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{l.size}</p><p className="text-sm text-gray-800">{ta.companySize}</p></div>}
              {ta.geography && <div><p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{l.geo}</p><p className="text-sm text-gray-800">{ta.geography}</p></div>}
              {list(ta.searchKeywords).length > 0 && <div><p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{l.keywords}</p><Chips items={list(ta.searchKeywords)} /></div>}
              {list(ta.buyingSignals).length > 0 && <div><p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{l.signals}</p><Chips items={list(ta.buyingSignals)} tone="amber" /></div>}
            </div>
          </div>
        )}

        {playbook.leadMagnet?.title && (
          <div className="p-5 rounded-xl border border-violet-100 bg-violet-50/50">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900 mb-2"><Gift size={16} className="text-violet-600" /> {l.magnet}</h3>
            <p className="font-semibold text-gray-900">{playbook.leadMagnet.title}
              {playbook.leadMagnet.format && <span className="ml-2 text-xs font-medium text-violet-700 bg-violet-100 px-2 py-0.5 rounded-full align-middle">{playbook.leadMagnet.format}</span>}
              {isEstimate(playbook.leadMagnet.anchor) && <span className="ml-2 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full align-middle">{l.estimate}</span>}
            </p>
            {playbook.leadMagnet.promise && <p className="text-sm text-gray-700 mt-1.5 leading-relaxed">{playbook.leadMagnet.promise}</p>}
          </div>
        )}

        {playbook.linkedinSequence && (playbook.linkedinSequence.connectionNote || playbook.linkedinSequence.followUpMessage) && (
          <div className="p-5 rounded-xl border border-sky-100 bg-sky-50/50">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900 mb-3"><Linkedin size={16} className="text-sky-700" /> {l.linkedin}</h3>
            {playbook.linkedinSequence.connectionNote && (
              <div className="mb-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{l.connection} <span className="normal-case font-normal text-gray-400">· {fill(l.chars, playbook.linkedinSequence.connectionNote.length)}</span></p>
                  <CopyButton text={playbook.linkedinSequence.connectionNote} label={l.copy} copiedLabel={l.copied} />
                </div>
                <p className="text-sm text-gray-800 leading-relaxed">{playbook.linkedinSequence.connectionNote}</p>
              </div>
            )}
            {playbook.linkedinSequence.followUpMessage && (
              <div>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{l.followUp}</p>
                  <CopyButton text={playbook.linkedinSequence.followUpMessage} label={l.copy} copiedLabel={l.copied} />
                </div>
                <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-line">{playbook.linkedinSequence.followUpMessage}</p>
              </div>
            )}
          </div>
        )}

        {emails.length > 0 && (
          <div className="p-5 rounded-xl border border-green-100 bg-green-50/40 lg:col-span-2">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900 mb-3"><Mail size={16} className="text-green-700" /> {l.emails}</h3>
            <div className="grid md:grid-cols-2 gap-3">
              {emails.map((e, i) => (
                <div key={i} className="p-4 bg-white rounded-lg border border-green-100">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full">{fill(l.day, e.dayOffset ?? i + 3)}</span>
                    <CopyButton text={`${e.subject ?? ''}\n\n${e.body ?? ''}`} label={l.copy} copiedLabel={l.copied} />
                  </div>
                  <p className="text-sm font-semibold text-gray-900">{l.subject} : {e.subject}</p>
                  <p className="text-sm text-gray-700 mt-1 leading-relaxed whitespace-pre-line">{e.body}
                    {isEstimate(e.anchor) && <span className="ml-2 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full align-middle">{l.estimate}</span>}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {objections.length > 0 && (
          <div className="p-5 rounded-xl border border-gray-200">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900 mb-3"><MessageSquareQuote size={16} className="text-gray-500" /> {l.objections}</h3>
            <div className="space-y-3">
              {objections.map((o, i) => (
                <div key={i}>
                  <p className="text-sm font-semibold text-gray-900">« {o.objection} »</p>
                  <p className="text-sm text-gray-700 mt-0.5 leading-relaxed">→ {o.response}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {questions.length > 0 && (
          <div className="p-5 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="flex items-center gap-2 font-semibold text-gray-900"><HelpCircle size={16} className="text-gray-500" /> {l.discovery}</h3>
              <CopyButton text={questions.map((q, i) => `${i + 1}. ${q}`).join('\n')} label={l.copy} copiedLabel={l.copied} />
            </div>
            <ol className="space-y-2">
              {questions.map((q, i) => (
                <li key={i} className="flex gap-2.5 text-sm text-gray-700">
                  <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-600 text-xs font-bold flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                  <span className="leading-relaxed">{q}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}
