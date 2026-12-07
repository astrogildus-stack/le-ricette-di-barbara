import React, { useRef, useState } from 'react';
import {
  Bell,
  Bot,
  Check,
  ChevronRight,
  Copy,
  Download,
  KeyRound,
  Languages,
  Lightbulb,
  Moon,
  Plus,
  RotateCcw,
  Ruler,
  Sparkles,
  ThumbsUp,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { AVAILABLE_LANGUAGES } from '../utils/constants';

interface SettingsViewProps {
  store: AppStore;
  onOpenHousehold: () => void;
  onOpenOnboarding: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  store,
  onOpenHousehold,
  onOpenOnboarding,
}) => {
  const { state } = store;
  const { settings } = state;

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [sugTab, setSugTab] = useState<'top' | 'latest' | 'completed'>('top');
  const [showNewSug, setShowNewSug] = useState(false);
  const [sugTitle, setSugTitle] = useState('');
  const [sugBody, setSugBody] = useState('');
  const [sugType, setSugType] = useState<'feature' | 'bug'>('feature');

  const [showLangPicker, setShowLangPicker] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userId = 'lrb_web_it_2611103';

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        store.importBackupJson(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Suggestions sub-screen
  if (showSuggestions) {
    const list = [...state.suggestions]
      .filter((s) => (sugTab === 'completed' ? s.status === 'completed' : s.status !== 'completed'))
      .sort((a, b) =>
        sugTab === 'latest' ? b.createdAt.localeCompare(a.createdAt) : b.votes - a.votes
      );

    return (
      <div className="animate-fade-in space-y-6 pb-8 max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowSuggestions(false)}
              className="px-3.5 py-2 rounded-full card-surface text-xs font-semibold cursor-pointer"
            >
              ← Indietro
            </button>
            <div>
              <h1 className="font-display text-3xl">Suggerimenti</h1>
              <p className="text-xs text-[var(--ink-muted)]">
                Vota la prossima funzionalità da sviluppare.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowNewSug(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Suggerisci
          </button>
        </div>

        <div className="flex p-1 rounded-2xl card-surface text-xs font-semibold">
          {(
            [
              ['top', 'Migliori'],
              ['latest', 'Più recenti'],
              ['completed', 'Completati'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSugTab(key)}
              className={`flex-1 py-2 rounded-xl cursor-pointer ${
                sugTab === key
                  ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)]'
                  : 'text-[var(--ink-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {list.map((sug) => (
            <div key={sug.id} className="card-surface rounded-2xl p-4 flex items-start gap-4">
              <button
                type="button"
                onClick={() => store.toggleVoteSuggestion(sug.id)}
                className={`px-3 py-2 rounded-xl border flex flex-col items-center gap-0.5 shrink-0 cursor-pointer transition-colors ${
                  sug.votedByMe
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                    : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                }`}
              >
                <ThumbsUp className="w-4 h-4" />
                <span className="text-xs font-bold">{sug.votes}</span>
              </button>
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      sug.type === 'bug'
                        ? 'bg-rose-500/15 text-rose-600'
                        : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                    }`}
                  >
                    {sug.type === 'bug' ? 'Bug' : 'Funzionalità'}
                  </span>
                  {sug.status === 'completed' && (
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 text-[10px] font-bold">
                      Completato
                    </span>
                  )}
                  {sug.status === 'under_review' && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 text-[10px] font-bold">
                      In revisione
                    </span>
                  )}
                </div>
                <h3 className="font-semibold text-sm">{sug.title}</h3>
                {sug.body && <p className="text-xs text-[var(--ink-muted)]">{sug.body}</p>}
              </div>
            </div>
          ))}
        </div>

        {showNewSug && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!sugTitle.trim()) return;
                store.addSuggestion(sugTitle, sugBody, sugType);
                setSugTitle('');
                setSugBody('');
                setShowNewSug(false);
              }}
              className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in"
            >
              <div>
                <h3 className="font-display text-2xl">Cosa hai in mente?</h3>
                <p className="text-xs text-[var(--ink-muted)]">
                  Suggerisci le funzionalità che vorresti o segnala i bug riscontrati.
                </p>
              </div>
              <div className="flex gap-2 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setSugType('feature')}
                  className={`flex-1 py-2 rounded-xl border cursor-pointer ${
                    sugType === 'feature'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)]'
                  }`}
                >
                  Funzionalità
                </button>
                <button
                  type="button"
                  onClick={() => setSugType('bug')}
                  className={`flex-1 py-2 rounded-xl border cursor-pointer ${
                    sugType === 'bug'
                      ? 'border-rose-500 bg-rose-500/10 text-rose-600'
                      : 'border-[var(--border)]'
                  }`}
                >
                  Bug
                </button>
              </div>
              <input
                type="text"
                required
                value={sugTitle}
                onChange={(e) => setSugTitle(e.target.value)}
                placeholder="Inserisci un titolo breve"
                className="w-full px-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
              />
              <textarea
                rows={3}
                value={sugBody}
                onChange={(e) => setSugBody(e.target.value)}
                placeholder="Descrivilo brevemente (opzionale)"
                className="w-full px-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewSug(false)}
                  className="px-4 py-2 rounded-full text-sm hover:bg-[var(--surface-alt)] cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-sm font-semibold cursor-pointer"
                >
                  Invia ✨
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="animate-fade-in space-y-6 pb-10 max-w-2xl mx-auto">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl text-[var(--ink)]">Impostazioni</h1>
        <p className="text-sm text-[var(--ink-muted)]">
          Personalizza Le ricette di Barbara, misure, motore IA e backup dei dati
        </p>
      </div>

      {/* Misure & Tema Scuro */}
      <section className="card-surface rounded-3xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Moon className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <p className="text-sm font-semibold">Tema scuro attivo</p>
              <p className="text-xs text-[var(--ink-muted)]">
                Interfaccia progettata esclusivamente con sfondo scuro ad alto contrasto
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold shrink-0">
            Scuro
          </span>
        </div>

        {/* Measurement system (metric-only) */}
        <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Ruler className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <p className="text-sm font-semibold">Misure metriche automatiche</p>
              <p className="text-xs text-[var(--ink-muted)]">
                Tutte le ricette usano solo g, kg, ml, l, °C e cm (conversione automatica da cups/oz/°F)
              </p>
            </div>
          </div>
          <span className="px-3 py-1 rounded-full bg-[var(--sage-soft)] text-[var(--sage)] text-xs font-semibold shrink-0">
            Metriche
          </span>
        </div>
      </section>

      {/* AI Configuration (Local + Optional Gemini/OpenAI Key) */}
      <section className="card-surface rounded-3xl p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <Bot className="w-5 h-5 text-[var(--accent)]" />
          <div>
            <h2 className="font-semibold text-base">Motore IA (Chiedi all&apos;IA, Foto &amp; Traduzione)</h2>
            <p className="text-xs text-[var(--ink-muted)]">
              Il motore locale è sempre gratuito e attivo. Facoltativamente puoi collegare Gemini o
              OpenAI.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-xs font-semibold">
          {(
            [
              ['local', 'Locale (Gratis)'],
              ['gemini', 'Google Gemini'],
              ['openai', 'OpenAI'],
            ] as const
          ).map(([prov, label]) => (
            <button
              key={prov}
              type="button"
              onClick={() =>
                store.updateSettings({
                  aiConfig: {
                    ...settings.aiConfig,
                    provider: prov,
                    model: prov === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash',
                  },
                })
              }
              className={`py-2.5 px-2 rounded-xl border text-center cursor-pointer ${
                settings.aiConfig.provider === prov
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                  : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {settings.aiConfig.provider !== 'local' && (
          <div className="space-y-3 pt-1">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] mb-1">
                <KeyRound className="w-3.5 h-3.5" /> Chiave API (salvata solo nel tuo browser)
              </label>
              <input
                type="password"
                value={settings.aiConfig.apiKey}
                onChange={(e) =>
                  store.updateSettings({
                    aiConfig: { ...settings.aiConfig, apiKey: e.target.value.trim() },
                  })
                }
                placeholder={
                  settings.aiConfig.provider === 'gemini' ? 'AIza...' : 'sk-...'
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                Modello
              </label>
              <input
                type="text"
                value={settings.aiConfig.model}
                onChange={(e) =>
                  store.updateSettings({
                    aiConfig: { ...settings.aiConfig, model: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-xs font-mono"
              />
            </div>
          </div>
        )}
      </section>

      {/* Household, Translation & Notifications */}
      <section className="card-surface rounded-3xl divide-y divide-[var(--border)] overflow-hidden">
        <button
          type="button"
          onClick={onOpenHousehold}
          className="w-full p-4 sm:px-5 flex items-center justify-between hover:bg-[var(--surface-alt)]/60 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <p className="text-sm font-semibold">Nucleo familiare</p>
              <p className="text-xs text-[var(--ink-muted)]">
                {state.household
                  ? `${state.household.name} · ${state.household.members.length} membri`
                  : 'Condividi ricettari, piano pasti e lista della spesa'}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
        </button>

        <div className="p-4 sm:px-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Languages className="w-5 h-5 text-[var(--accent)]" />
              <div>
                <p className="text-sm font-semibold">Traduzione delle ricette</p>
                <p className="text-xs text-[var(--ink-muted)]">
                  Le ricette straniere sono tradotte in Italiano
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowLangPicker(true)}
              className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Aggiungi lingua
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pl-8">
            {settings.knownLanguages.map((code) => {
              const lang = AVAILABLE_LANGUAGES.find((l) => l.code === code);
              return (
                <span
                  key={code}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface-alt)] text-xs font-medium"
                >
                  {lang?.name || code}
                  {code !== 'it' && (
                    <button
                      type="button"
                      onClick={() =>
                        store.updateSettings({
                          knownLanguages: settings.knownLanguages.filter((l) => l !== code),
                        })
                      }
                      className="hover:text-rose-500 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Bell className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <p className="text-sm font-semibold">Notifiche e suggerimenti</p>
              <p className="text-xs text-[var(--ink-muted)]">
                Suggerimenti, aggiornamenti sulle funzionalità e avvisi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => store.updateSettings({ marketingEmails: !settings.marketingEmails })}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center cursor-pointer shrink-0 ${
              settings.marketingEmails
                ? 'bg-[var(--sage)] justify-end'
                : 'bg-[var(--border)] justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowSuggestions(true)}
          className="w-full p-4 sm:px-5 flex items-center justify-between hover:bg-[var(--surface-alt)]/60 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            <div>
              <p className="text-sm font-semibold">Suggerisci una funzionalità</p>
              <p className="text-xs text-[var(--ink-muted)]">
                Vota la prossima funzionalità da sviluppare
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
        </button>

        <button
          type="button"
          onClick={onOpenOnboarding}
          className="w-full p-4 sm:px-5 flex items-center justify-between hover:bg-[var(--surface-alt)]/60 text-left cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-5 h-5 text-[var(--accent)]" />
            <div>
              <p className="text-sm font-semibold">Mostra le schermate di onboarding</p>
              <p className="text-xs text-[var(--ink-muted)]">
                Aggiorna il tuo profilo culinario ({state.onboarding.name})
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--ink-muted)]" />
        </button>
      </section>

      {/* Backup & Local Storage */}
      <section className="card-surface rounded-3xl p-5 space-y-3.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
          Backup e dati locali
        </h2>
        <p className="text-xs text-[var(--ink-muted)]">
          Tutti i tuoi dati sono salvati in locale nel browser. Puoi esportare un file JSON di
          backup o ripristinarlo in qualsiasi momento.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={store.exportBackupJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4" /> Esporta backup JSON
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-[var(--surface-alt)] text-xs font-semibold hover:text-[var(--accent)] cursor-pointer"
          >
            <Upload className="w-4 h-4" /> Importa backup JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportBackup}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border border-rose-500/30 text-rose-600 text-xs font-semibold hover:bg-rose-500/10 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Ripristina dati iniziali
          </button>
        </div>
      </section>

      {/* Footer info */}
      <div className="text-center space-y-1.5 pt-2 text-xs text-[var(--ink-muted)]">
        <p>Versione dell&apos;app: 26.11.103 · Le ricette di Barbara (Italiano)</p>
        <button
          type="button"
          onClick={() => {
            navigator.clipboard?.writeText(userId);
            store.showToast('ID utente copiato negli appunti');
          }}
          className="inline-flex items-center gap-1 hover:text-[var(--ink)] cursor-pointer"
        >
          ID utente: <span className="font-mono">{userId}</span> <Copy className="w-3 h-3" />
        </button>
      </div>

      {/* Add Known Language Modal */}
      {showLangPicker && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-5 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl">Lingue che leggi</h3>
              <button
                type="button"
                onClick={() => setShowLangPicker(false)}
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Non proporremo di tradurre le ricette in queste lingue.
            </p>
            <div className="space-y-1.5">
              {AVAILABLE_LANGUAGES.map((lang) => {
                const known = settings.knownLanguages.includes(lang.code);
                return (
                  <button
                    key={lang.code}
                    type="button"
                    disabled={lang.code === 'it'}
                    onClick={() =>
                      store.updateSettings({
                        knownLanguages: known
                          ? settings.knownLanguages.filter((l) => l !== lang.code)
                          : [...settings.knownLanguages, lang.code],
                      })
                    }
                    className={`w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-sm cursor-pointer disabled:opacity-60 ${
                      known ? 'bg-[var(--accent-soft)] text-[var(--accent)] font-semibold' : 'hover:bg-[var(--surface-alt)]'
                    }`}
                  >
                    <span>{lang.name}</span>
                    {known && <Check className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Reset Confirm */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[var(--surface)] border border-[var(--border)] rounded-3xl p-6 space-y-4 shadow-2xl animate-fade-in">
            <h3 className="font-display text-2xl">Ripristinare i dati iniziali?</h3>
            <p className="text-sm text-[var(--ink-muted)]">
              Tutte le modifiche locali saranno sostituite con le ricette e il piano pasti iniziali.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-4 py-2 rounded-full text-sm hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={() => {
                  store.resetToSeedData();
                  setShowResetConfirm(false);
                }}
                className="px-5 py-2 rounded-full bg-rose-600 text-white text-sm font-semibold cursor-pointer"
              >
                Ripristina
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
