import React, { useEffect, useRef, useState } from 'react';
import { Check, Loader2, RotateCcw, Send, Sparkles, X } from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { AiChatMessage, Recipe } from '../types';
import { applyAiChangesToRecipe, askAiAboutRecipe } from '../utils/aiEngine';
import { uid } from '../utils/measurements';

interface AskAiDrawerProps {
  recipe: Recipe;
  store: AppStore;
  onClose: () => void;
}

const QUICK_PROMPTS = [
  { label: 'Rendilo vegetariano', value: 'Rendilo vegetariano' },
  { label: 'Senza latticini', value: 'Senza latticini' },
  { label: 'Mi manca un ingrediente', value: 'Non ho ' },
  { label: 'Posso congelarlo?', value: 'Posso congelarlo?' },
];

export const AskAiDrawer: React.FC<AskAiDrawerProps> = ({ recipe, store, onClose }) => {
  const [messages, setMessages] = useState<AiChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const sendPrompt = async (text: string) => {
    const clean = text.trim();
    if (!clean || loading) return;

    const userMsg: AiChatMessage = { id: uid('msg'), role: 'user', text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await askAiAboutRecipe(recipe, clean, store.state.settings.aiConfig);
      const aiMsg: AiChatMessage = {
        id: uid('msg'),
        role: 'assistant',
        text: res.text,
        changes: res.changes,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: uid('msg'),
          role: 'assistant',
          text: 'Non è stato possibile ottenere una risposta. Riprova.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = (msgId: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target?.changes || target.applied) return;

    const snapshot: Recipe = JSON.parse(JSON.stringify(recipe));
    const updated = applyAiChangesToRecipe(recipe, target.changes);
    store.updateRecipe(updated);
    store.showToast('Applicato alla tua ricetta');

    setMessages((prev) =>
      prev.map((m) =>
        m.id === msgId ? { ...m, applied: true, undone: false, recipeSnapshotBefore: snapshot } : m
      )
    );
  };

  const handleUndo = (msgId: string) => {
    const target = messages.find((m) => m.id === msgId);
    if (!target?.recipeSnapshotBefore) return;
    store.updateRecipe(target.recipeSnapshotBefore);
    store.showToast('Modifiche annullate');
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, applied: false, undone: true } : m))
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4">
      <div className="w-full sm:max-w-lg h-[82vh] sm:h-[640px] bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-semibold text-base text-[var(--ink)]">Chiedi all&apos;IA</h2>
              <p className="text-xs text-[var(--ink-muted)] truncate max-w-[230px]">
                {recipe.title} ·{' '}
                {store.state.settings.aiConfig.provider === 'local'
                  ? 'Motore locale'
                  : store.state.settings.aiConfig.provider.toUpperCase()}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4 py-4">
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                Chiedi una modifica o fai una domanda su questa ricetta. Nulla cambia finché non
                tocchi <strong>Applica</strong>.
              </p>
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                  Scegline uno
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_PROMPTS.map((qp) => (
                    <button
                      key={qp.label}
                      type="button"
                      onClick={() => {
                        if (qp.value.endsWith(' ')) {
                          setInput(qp.value);
                          inputRef.current?.focus();
                        } else {
                          sendPrompt(qp.value);
                        }
                      }}
                      className="px-3.5 py-2 rounded-2xl bg-[var(--surface-alt)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)] text-xs font-medium text-[var(--ink)] transition-colors cursor-pointer"
                    >
                      {qp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-[var(--cta-bg)] text-[var(--cta-ink)] rounded-br-sm'
                      : 'bg-[var(--surface-alt)] text-[var(--ink)] rounded-bl-sm'
                  }`}
                >
                  <p className="whitespace-pre-line">{msg.text}</p>

                  {msg.changes && msg.changes.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[var(--border)] space-y-2">
                      <ul className="space-y-1.5">
                        {msg.changes.map((c, idx) => (
                          <li
                            key={idx}
                            className="text-xs px-2.5 py-1.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] font-medium"
                          >
                            {c.summary}
                          </li>
                        ))}
                      </ul>
                      <div className="flex items-center gap-2 pt-1">
                        {!msg.applied ? (
                          <button
                            type="button"
                            onClick={() => handleApply(msg.id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" /> Applica
                          </button>
                        ) : (
                          <>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                              <Check className="w-3.5 h-3.5" /> Applicato alla tua ricetta
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUndo(msg.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-medium hover:bg-[var(--surface-alt)] cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> Annulla
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
              <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
              Sto pensando…
            </div>
          )}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendPrompt(input);
          }}
          className="p-3.5 border-t border-[var(--border)] flex items-center gap-2 bg-[var(--surface)]"
        >
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Chiedi informazioni su questa ricetta"
            className="flex-1 px-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            aria-label="Invia"
            className="w-10 h-10 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
