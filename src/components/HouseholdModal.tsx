import React, { useState } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  Copy,
  Lock,
  LogOut,
  ShoppingBasket,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';

interface HouseholdModalProps {
  store: AppStore;
  onClose: () => void;
}

export const HouseholdModal: React.FC<HouseholdModalProps> = ({ store, onClose }) => {
  const { state } = store;
  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [name, setName] = useState('La nostra famiglia');
  const [joinCode, setJoinCode] = useState('');
  const [newMemberName, setNewMemberName] = useState('');
  const [copied, setCopied] = useState(false);

  const hh = state.household;

  const copyCode = async () => {
    if (!hh) return;
    try {
      await navigator.clipboard.writeText(hh.inviteCode);
      setCopied(true);
      store.showToast('Codice copiato');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      store.showToast('Impossibile copiare', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[90vh] bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-fade-in">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[var(--accent)]" />
            <h2 className="font-display text-2xl">
              {hh ? hh.name : 'Nucleo familiare'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {!hh ? (
            <>
              <div className="rounded-2xl overflow-hidden h-36 relative">
                <img
                  src="./assets/images/recipe_fallback_dark.webp"
                  alt="Cucina"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent flex items-end p-4 text-white">
                  <div>
                    <h3 className="font-display text-2xl">Cucinate insieme</h3>
                    <p className="text-xs text-white/85">
                      Per le persone con cui condividi la cucina.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex p-1 rounded-2xl bg-[var(--surface-alt)] text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setTab('create')}
                  className={`flex-1 py-2 rounded-xl cursor-pointer ${
                    tab === 'create'
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  Crea la tua famiglia
                </button>
                <button
                  type="button"
                  onClick={() => setTab('join')}
                  className={`flex-1 py-2 rounded-xl cursor-pointer ${
                    tab === 'join'
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  Unisciti a una famiglia
                </button>
              </div>

              {tab === 'create' ? (
                <div className="space-y-4">
                  <div className="space-y-2.5 text-sm">
                    <div className="flex items-start gap-3">
                      <BookOpen className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold">Ricettari che scegli</p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Tutti i membri della famiglia li vedono, sempre aggiornati
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Calendar className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold">Un piano pasti unico</p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Tutti i membri della famiglia possono aggiungere pasti ad esso
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <ShoppingBasket className="w-4 h-4 text-[var(--accent)] mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold">Un&apos;unica lista della spesa</p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Tutti i membri della famiglia possono aggiungere articoli e spuntarli
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Lock className="w-4 h-4 text-[var(--sage)] mt-0.5 shrink-0" />
                      <div>
                        <p className="font-semibold">Tutto il resto rimane privato</p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          Le ricette e i libri di cucina che non hai condiviso sono solo tuoi
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                      Nome del nucleo familiare
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => store.createHousehold(name)}
                    className="w-full py-3 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold text-sm cursor-pointer"
                  >
                    Crea una famiglia
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <p className="text-sm text-[var(--ink-muted)]">
                    Inserisci il codice del tuo invito oppure incolla il link.
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                      Codice di invito
                    </label>
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value)}
                      placeholder="es. RB-CASA-402"
                      className="w-full px-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm uppercase tracking-wider font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => store.joinHouseholdByCode(joinCode)}
                    className="w-full py-3 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold text-sm cursor-pointer"
                  >
                    Unisciti alla famiglia
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Invite Card */}
              <div className="p-4 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)]/25 space-y-2.5">
                <p className="text-xs font-semibold text-[var(--accent)]">
                  Invita qualcuno a {hh.name}
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  Invia il link oppure leggi loro il codice. Valido fino al {hh.inviteExpiresAt}.
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--surface)] border border-[var(--border)] font-mono text-sm font-bold tracking-widest text-center">
                    {hh.inviteCode}
                  </code>
                  <button
                    type="button"
                    onClick={copyCode}
                    className="px-4 py-2 rounded-xl bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    Copia codice
                  </button>
                </div>
              </div>

              {/* Members */}
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Membri ({hh.members.length})
                </h3>
                <div className="space-y-2">
                  {hh.members.map((m) => (
                    <div
                      key={m.id}
                      className="p-3 rounded-2xl bg-[var(--surface-alt)] flex items-center justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold">
                          {m.name}{' '}
                          {m.isYou && (
                            <span className="text-xs font-normal text-[var(--ink-muted)]">(Tu)</span>
                          )}
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {m.role === 'owner' ? 'Proprietario' : 'Membro'}
                        </p>
                      </div>
                      {!m.isYou && (
                        <button
                          type="button"
                          onClick={() => store.removeHouseholdMember(m.id)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          title="Rimuovi"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Add local family member */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newMemberName.trim()) return;
                    store.addSimulatedHouseholdMember(newMemberName);
                    setNewMemberName('');
                  }}
                  className="flex gap-2 pt-1"
                >
                  <input
                    type="text"
                    value={newMemberName}
                    onChange={(e) => setNewMemberName(e.target.value)}
                    placeholder="Aggiungi membro (es. Marco)..."
                    className="flex-1 px-3.5 py-2 rounded-xl bg-[var(--surface-alt)] border border-[var(--border)] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!newMemberName.trim()}
                    className="px-3.5 py-2 rounded-xl bg-[var(--surface-alt)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" /> Aggiungi
                  </button>
                </form>
              </div>

              {/* Shared Cookbooks */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Quali libri di cucina vuoi condividere?
                    </h3>
                    <p className="text-[11px] text-[var(--ink-muted)]">
                      Tutti i membri della famiglia li vedranno. Puoi modificarli in seguito.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={store.toggleShareAllCookbooks}
                  className="w-full p-3 rounded-2xl border border-[var(--border)] flex items-center justify-between text-sm font-semibold cursor-pointer"
                >
                  <span>Tutti i libri di cucina</span>
                  <span
                    className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                      hh.shareAllCookbooks ? 'bg-[var(--sage)] justify-end' : 'bg-[var(--border)] justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
                {store.state.cookbooks.map((cb) => (
                  <button
                    key={cb.id}
                    type="button"
                    onClick={() => store.toggleCookbookShared(cb.id)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface-alt)]/60 flex items-center justify-between text-xs font-medium cursor-pointer"
                  >
                    <span>{cb.title}</span>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center ${
                        cb.sharedWithHousehold
                          ? 'bg-[var(--sage)] text-white'
                          : 'border border-[var(--border)]'
                      }`}
                    >
                      {cb.sharedWithHousehold && <Check className="w-3.5 h-3.5" />}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={store.leaveHousehold}
                className="w-full py-2.5 rounded-2xl border border-rose-500/30 text-rose-600 text-xs font-semibold hover:bg-rose-500/10 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Lascia la famiglia
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
