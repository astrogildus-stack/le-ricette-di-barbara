import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  FileText,
  Image as ImageIcon,
  Link2,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { Recipe } from '../types';
import {
  importRecipeFromImages,
  importRecipeFromUrl,
  parseRecipeFromText,
  UrlImportResult,
} from '../utils/aiEngine';

interface ImportRecipeModalProps {
  store: AppStore;
  initialMode?: 'choose' | 'url' | 'image' | 'text';
  onClose: () => void;
  onRecipeCreated: (recipe: Recipe) => void;
  onOpenExisting: (recipeId: string) => void;
}

type ImportMode = 'choose' | 'url' | 'image' | 'text';

const LOADING_STEPS = [
  'Preparazione in corso',
  'Lettura del link e dei metadati',
  'Analizzando la ricetta',
  'Organizzazione degli ingredienti',
  'Verifica dei passaggi',
  'Ci siamo quasi',
];

export const ImportRecipeModal: React.FC<ImportRecipeModalProps> = ({
  store,
  initialMode = 'url',
  onClose,
  onRecipeCreated,
  onOpenExisting,
}) => {
  const [mode, setMode] = useState<ImportMode>(initialMode);
  const [url, setUrl] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingStepIdx, setLoadingStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [duplicateRecipe, setDuplicateRecipe] = useState<Recipe | null>(null);
  const [manualCaptionMeta, setManualCaptionMeta] = useState<
    UrlImportResult['partialMeta'] | null
  >(null);
  const [manualCaptionText, setManualCaptionText] = useState('');

  useEffect(() => {
    if (!loading) return;
    setLoadingStepIdx(0);
    const id = setInterval(() => {
      setLoadingStepIdx((i) => Math.min(LOADING_STEPS.length - 1, i + 1));
    }, 700);
    return () => clearInterval(id);
  }, [loading]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (images.length + files.length > 5) {
      setError('Sono consentite al massimo 5 immagini');
      return;
    }
    setError(null);
    files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImages((prev) => (prev.length < 5 ? [...prev, reader.result as string] : prev));
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const runUrlImport = async (force = false) => {
    const clean = url.trim();
    if (!clean || !/^https?:\/\/.+\..+/i.test(clean)) {
      setError('Inserisci un URL valido (es. https://...)');
      return;
    }
    if (!force) {
      const existing = store.state.recipes.find(
        (r) => r.sourceUrl && r.sourceUrl.toLowerCase() === clean.toLowerCase()
      );
      if (existing) {
        setDuplicateRecipe(existing);
        return;
      }
    }
    setDuplicateRecipe(null);
    setManualCaptionMeta(null);
    setError(null);
    setLoading(true);
    try {
      const result = await importRecipeFromUrl(clean, store.state.settings.aiConfig);
      if (result.recipe) {
        const created = store.addRecipe(result.recipe);
        store.showToast('Ricetta importata con successo!');
        onRecipeCreated(created);
      } else if (result.needsManualCaption && result.partialMeta) {
        setManualCaptionMeta(result.partialMeta);
      } else {
        setError("Impossibile importare, per favore ricontrolla l'URL della ricetta");
      }
    } catch {
      setError("Impossibile importare, per favore ricontrolla l'URL della ricetta");
    } finally {
      setLoading(false);
    }
  };

  const runManualCaptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCaptionText.trim() || !manualCaptionMeta) return;
    setLoading(true);
    setError(null);
    try {
      const parsed = await parseRecipeFromText(
        '',
        manualCaptionText,
        store.state.settings.aiConfig
      );
      const created = store.addRecipe({
        ...parsed,
        image: manualCaptionMeta.image || parsed.image,
        sourceUrl: manualCaptionMeta.url,
        sourceName: manualCaptionMeta.hostname,
      });
      store.showToast('Ricetta organizzata e salvata!');
      onRecipeCreated(created);
    } catch {
      setError('Impossibile analizzare la didascalia');
    } finally {
      setLoading(false);
    }
  };

  const runTextImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) {
      setError('Inserisci i dettagli della ricetta');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const draft = await parseRecipeFromText(titleInput, textInput, store.state.settings.aiConfig);
      const created = store.addRecipe(draft);
      store.showToast('Ricetta salvata!');
      onRecipeCreated(created);
    } catch {
      setError('Impossibile importare la ricetta');
    } finally {
      setLoading(false);
    }
  };

  const runImageImport = async () => {
    if (images.length === 0) {
      setError("Seleziona almeno un'immagine");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const draft = await importRecipeFromImages(images, store.state.settings.aiConfig);
      const created = store.addRecipe(draft);
      store.showToast('Immagine caricata con successo!');
      onRecipeCreated(created);
    } catch {
      setError('Impossibile caricare le immagini');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg max-h-[90vh] bg-[var(--surface)] border border-[var(--border)] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl animate-fade-in">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {mode !== 'choose' && !loading && (
              <button
                type="button"
                onClick={() => {
                  setMode('choose');
                  setError(null);
                  setDuplicateRecipe(null);
                  setManualCaptionMeta(null);
                }}
                aria-label="Indietro"
                className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <h2 className="font-display text-2xl text-[var(--ink)]">
              {mode === 'choose'
                ? 'Aggiungi una ricetta'
                : mode === 'url'
                ? 'Importa ricetta da URL'
                : mode === 'image'
                ? 'Importa da immagine'
                : 'Scrivi la tua ricetta'}
            </h2>
          </div>
          {!loading && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Chiudi"
              className="w-8 h-8 rounded-full hover:bg-[var(--surface-alt)] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="py-12 text-center space-y-5">
              <div className="w-16 h-16 mx-auto rounded-3xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-2xl">
                  {mode === 'text'
                    ? 'Organizzazione della tua ricetta'
                    : 'Importazione della tua ricetta in corso'}
                </h3>
                <p className="text-sm font-medium text-[var(--accent)]">
                  {LOADING_STEPS[loadingStepIdx]}…
                </p>
                <p className="text-xs text-[var(--ink-muted)] pt-2">
                  Un attimo di pazienza! Stiamo estraendo ingredienti e passaggi.
                </p>
              </div>
            </div>
          ) : mode === 'choose' ? (
            <div className="space-y-3">
              <p className="text-sm text-[var(--ink-muted)] mb-4">
                Incolla un link, scatta una foto o scrivi la tua ricetta
              </p>

              <button
                type="button"
                onClick={() => setMode('url')}
                className="w-full p-4 rounded-2xl border border-[var(--border)] hover:border-[var(--accent)] bg-[var(--surface-alt)]/40 flex items-center gap-4 text-left transition-all cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                  <Link2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-[15px] group-hover:text-[var(--accent)] transition-colors">
                    Da un link
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    Instagram, TikTok, YouTube o qualsiasi sito web di ricette
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('image')}
                className="w-full p-4 rounded-2xl border border-[var(--border)] hover:border-[var(--accent)] bg-[var(--surface-alt)]/40 flex items-center gap-4 text-left transition-all cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--sage-soft)] text-[var(--sage)] flex items-center justify-center shrink-0">
                  <Camera className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-[15px] group-hover:text-[var(--accent)] transition-colors">
                    Da una foto
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    Scatta una pagina di un libro di cucina o una scheda scritta a mano
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setMode('text')}
                className="w-full p-4 rounded-2xl border border-[var(--border)] hover:border-[var(--accent)] bg-[var(--surface-alt)]/40 flex items-center gap-4 text-left transition-all cursor-pointer group"
              >
                <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <FileText className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-semibold text-[15px] group-hover:text-[var(--accent)] transition-colors">
                    Scrivi la tua
                  </h3>
                  <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                    Scrivi una ricetta di famiglia o incolla una che hai già
                  </p>
                </div>
              </button>
            </div>
          ) : mode === 'url' ? (
            <div className="space-y-4">
              <p className="text-sm text-[var(--ink-muted)]">
                Supportiamo Instagram, TikTok, YouTube e quasi tutti i siti di ricette (es.
                GialloZafferano, Fatto in Casa da Benedetta).
              </p>
              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1.5">
                  URL della ricetta
                </label>
                <div className="relative">
                  <input
                    type="url"
                    autoFocus
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      setError(null);
                      setDuplicateRecipe(null);
                      setManualCaptionMeta(null);
                    }}
                    placeholder="https://www.instagram.com/reel/... oppure https://www.tiktok.com/..."
                    className="w-full pl-4 pr-10 py-3 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  />
                  {url && (
                    <button
                      type="button"
                      onClick={() => {
                        setUrl('');
                        setManualCaptionMeta(null);
                      }}
                      aria-label="Cancella URL"
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full hover:bg-[var(--surface)] cursor-pointer"
                    >
                      <X className="w-4 h-4 text-[var(--ink-muted)]" />
                    </button>
                  )}
                </div>
              </div>

              {duplicateRecipe && (
                <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 space-y-2.5">
                  <p className="text-sm font-semibold">Hai già salvato questo</p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    &ldquo;{duplicateRecipe.title}&rdquo; — Salvata il{' '}
                    {new Date(duplicateRecipe.createdAt).toLocaleDateString('it-IT')}
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenExisting(duplicateRecipe.id)}
                      className="px-4 py-1.5 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-xs font-semibold cursor-pointer"
                    >
                      Apri ricetta
                    </button>
                    <button
                      type="button"
                      onClick={() => runUrlImport(true)}
                      className="px-4 py-1.5 rounded-full bg-[var(--surface)] border border-[var(--border)] text-xs font-semibold cursor-pointer"
                    >
                      Importa di nuovo
                    </button>
                  </div>
                </div>
              )}

              {/* Assisted Caption Fallback when IG/TikTok hides caption behind login */}
              {manualCaptionMeta && (
                <form
                  onSubmit={runManualCaptionSubmit}
                  className="p-4 rounded-2xl bg-[var(--surface-alt)] border border-[var(--accent)]/40 space-y-3"
                >
                  <div className="flex items-start gap-3">
                    {manualCaptionMeta.image ? (
                      <img
                        src={manualCaptionMeta.image}
                        alt="Anteprima"
                        className="w-14 h-14 rounded-xl object-cover shrink-0"
                      />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-[var(--accent)] shrink-0 mt-0.5" />
                    )}
                    <div className="text-xs space-y-1">
                      <p className="font-semibold text-[var(--ink)]">
                        Didascalia non accessibile automaticamente ({manualCaptionMeta.hostname})
                      </p>
                      <p className="text-[var(--ink-muted)] leading-relaxed">
                        {manualCaptionMeta.warning}
                      </p>
                    </div>
                  </div>
                  <textarea
                    rows={5}
                    value={manualCaptionText}
                    onChange={(e) => setManualCaptionText(e.target.value)}
                    placeholder="Copia e incolla qui la didascalia del Reel / TikTok (con ingredienti e procedimento)..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                  />
                  <button
                    type="submit"
                    disabled={!manualCaptionText.trim()}
                    className="w-full py-2.5 rounded-xl bg-[var(--accent)] text-white text-xs font-semibold disabled:opacity-40 cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4" /> Estrai ricetta dalla didascalia
                  </button>
                </form>
              )}

              {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

              {!manualCaptionMeta && (
                <button
                  type="button"
                  onClick={() => runUrlImport(false)}
                  disabled={!url.trim()}
                  className="w-full py-3 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold text-sm disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" /> Importa ricetta
                </button>
              )}
            </div>
          ) : mode === 'image' ? (
            <div className="space-y-4">
              <p className="text-sm text-[var(--ink-muted)]">
                Seleziona fino a 5 immagini dalla tua galleria o acquisisci una foto con la
                fotocamera.
              </p>

              <label className="block p-6 rounded-2xl border-2 border-dashed border-[var(--border)] hover:border-[var(--accent)] text-center cursor-pointer transition-colors">
                <ImageIcon className="w-8 h-8 mx-auto text-[var(--accent)] mb-2" />
                <p className="text-sm font-semibold">Scegli dalla galleria o scatta foto</p>
                <p className="text-xs text-[var(--ink-muted)] mt-0.5">
                  Immagini selezionate: {images.length} / 5
                </p>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleImageSelect}
                  className="hidden"
                />
              </label>

              {images.length > 0 && (
                <div className="grid grid-cols-3 gap-2.5">
                  {images.map((img, idx) => (
                    <div
                      key={idx}
                      className="relative aspect-square rounded-2xl overflow-hidden border border-[var(--border)]"
                    >
                      <img src={img} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {store.state.settings.aiConfig.provider === 'local' && (
                <p className="text-[11px] text-[var(--ink-muted)] bg-[var(--surface-alt)] px-3.5 py-2.5 rounded-xl">
                  Suggerimento: puoi aggiungere una chiave API Gemini o OpenAI nelle Impostazioni per
                  estrarre automaticamente tutto il testo dalle foto con l&apos;IA. Senza chiave API
                  verrà comunque creata una ricetta con la tua foto pronta da modificare.
                </p>
              )}

              {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

              <button
                type="button"
                onClick={runImageImport}
                disabled={images.length === 0}
                className="w-full py-3 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold text-sm disabled:opacity-40 cursor-pointer"
              >
                Carica e importa
              </button>
            </div>
          ) : (
            <form onSubmit={runTextImport} className="space-y-4">
              <p className="text-xs text-[var(--ink-muted)]">
                Lo suddivideremo in ingredienti, quantità e passaggi. Potrai modificare tutto in
                seguito.
              </p>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Titolo (facoltativo)
                </label>
                <input
                  type="text"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                  placeholder="Gnocchi di prugne della nonna"
                  className="w-full px-4 py-2.5 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--ink-muted)] mb-1">
                  Ricetta
                </label>
                <textarea
                  rows={8}
                  autoFocus
                  value={textInput}
                  onChange={(e) => {
                    setTextInput(e.target.value);
                    setError(null);
                  }}
                  placeholder={
                    'Ingredienti e passaggi, con parole tue. Le quantità aiutano ma non sono obbligatorie.\n\nEsempio:\nIngredienti:\n320 g spaghetti\n150 g guanciale\n4 tuorli\n80 g pecorino romano\n\nPreparazione:\n1. Fai rosolare il guanciale per 6 minuti.\n2. Cuoci la pasta al dente e manteca fuori dal fuoco con la crema di tuorli e pecorino.'
                  }
                  className="w-full px-4 py-3 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
                />
              </div>

              {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

              <button
                type="submit"
                disabled={!textInput.trim()}
                className="w-full py-3 rounded-2xl bg-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold text-sm disabled:opacity-40 cursor-pointer flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" /> Salva ricetta
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
