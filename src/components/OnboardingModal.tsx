import React, { useState } from 'react';
import { ArrowRight, Check, Sparkles, X } from 'lucide-react';
import { AppStore } from '../store/useAppStore';
import { OnboardingProfile } from '../types';

interface OnboardingModalProps {
  store: AppStore;
  onClose: () => void;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({ store, onClose }) => {
  const [step, setStep] = useState(0);
  const [name, setName] = useState(store.state.onboarding.name || '');
  const [experience, setExperience] = useState<OnboardingProfile['experience']>(
    store.state.onboarding.experience || 'home_enthusiast'
  );
  const [timesPerWeek, setTimesPerWeek] = useState<OnboardingProfile['timesPerWeek']>(
    store.state.onboarding.timesPerWeek || 'three_four'
  );
  const [goal, setGoal] = useState<OnboardingProfile['goal']>(
    store.state.onboarding.goal || 'import_organize'
  );

  const finish = () => {
    store.updateOnboarding({
      completed: true,
      name: name.trim() || 'Chef',
      experience,
      timesPerWeek,
      goal,
    });
    store.showToast(`Benvenuta in Le ricette di Barbara, ${name.trim() || 'Barbara'}!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[var(--surface)] border border-[var(--border)] rounded-3xl overflow-hidden shadow-2xl animate-fade-in">
        {/* Progress bar */}
        <div className="px-5 pt-4 flex items-center justify-between gap-3">
          <div className="flex-1 h-1.5 rounded-full bg-[var(--surface-alt)] overflow-hidden">
            <div
              style={{ width: `${((step + 1) / 5) * 100}%` }}
              className="h-full bg-[var(--accent)] transition-all duration-300"
            />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] flex items-center gap-1 cursor-pointer"
          >
            Salta <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {step === 0 && (
            <div className="space-y-4">
              <img
                src="./assets/images/recipe_fallback_dark.webp"
                alt="Benvenuto"
                className="w-full h-40 object-cover rounded-2xl"
              />
              <h2 className="font-display text-3xl">Come ti chiami?</h2>
              <p className="text-sm text-[var(--ink-muted)]">
                Quando condividi ricette con amici o familiari, possono vedere il tuo nome.
              </p>
              <input
                type="text"
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Il tuo nome"
                className="w-full px-4 py-3 rounded-2xl bg-[var(--surface-alt)] border border-[var(--border)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <h2 className="font-display text-3xl">Quanta esperienza hai in cucina?</h2>
              {(
                [
                  ['beginner', 'Principiante assoluto', 'Alle prime armi in cucina'],
                  ['casual', 'Cuoco amatoriale', 'Sa seguire le ricette, ma sta ancora imparando le basi.'],
                  ['home_enthusiast', 'Appassionato di cucina', 'A proprio agio con la maggior parte delle tecniche e delle ricette'],
                  ['professional', 'Chef professionista', 'Formazione ed esperienza culinarie approfondite'],
                ] as const
              ).map(([val, title, sub]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setExperience(val)}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between cursor-pointer ${
                    experience === val
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                  }`}
                >
                  <div>
                    <p className="font-semibold text-sm">{title}</p>
                    <p className="text-xs text-[var(--ink-muted)]">{sub}</p>
                  </div>
                  {experience === val && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
                </button>
              ))}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <h2 className="font-display text-3xl">Quanti giorni alla settimana cucini?</h2>
              {(
                [
                  ['one_two', '1-2 volte'],
                  ['three_four', '3-4 volte'],
                  ['five_six', '5-6 volte'],
                  ['everyday', 'Ogni giorno'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTimesPerWeek(val)}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-center justify-between cursor-pointer ${
                    timesPerWeek === val
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                  }`}
                >
                  <span className="font-semibold text-sm">{label}</span>
                  {timesPerWeek === val && <Check className="w-4 h-4 text-[var(--accent)]" />}
                </button>
              ))}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <h2 className="font-display text-3xl">
                Qual è il tuo obiettivo principale con la nostra app di ricette?
              </h2>
              {(
                [
                  ['import_organize', 'Importa e organizza ricette'],
                  ['plan_meals', 'Pianificare i pasti'],
                  ['eat_healthier', 'Mangiare più sano'],
                  ['discover_new', 'Scoprire nuove ricette'],
                  ['save_money', 'Risparmiare sulla spesa'],
                  ['not_sure', 'Non so'],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setGoal(val)}
                  className={`w-full p-3 rounded-2xl border text-left flex items-center justify-between cursor-pointer ${
                    goal === val
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] hover:bg-[var(--surface-alt)]'
                  }`}
                >
                  <span className="font-semibold text-sm">{label}</span>
                  {goal === val && <Check className="w-4 h-4 text-[var(--accent)]" />}
                </button>
              ))}
            </div>
          )}

          {step === 4 && (
            <div className="text-center space-y-4 py-4">
              <div className="w-16 h-16 mx-auto rounded-3xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                <Sparkles className="w-8 h-8" />
              </div>
              <h2 className="font-display text-3xl">
                Siamo felici di averti con noi, {name.trim() || 'Chef'}!
              </h2>
              <p className="text-sm text-[var(--ink-muted)] max-w-sm mx-auto">
                La tua cucina digitale è pronta: importa ricette da qualsiasi fonte, pianifica la
                settimana e genera automaticamente la lista della spesa.
              </p>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-4 py-2.5 rounded-full text-sm font-medium hover:bg-[var(--surface-alt)] cursor-pointer"
              >
                Indietro
              </button>
            ) : (
              <div />
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[var(--cta-bg)] text-[var(--cta-ink)] text-sm font-semibold cursor-pointer"
              >
                Continua <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={finish}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-full bg-[var(--accent)] text-white text-sm font-semibold cursor-pointer"
              >
                Fine <Check className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
