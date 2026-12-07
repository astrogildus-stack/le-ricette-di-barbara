# Le ricette di Barbara

Webapp completamente in italiano, con interfaccia a tema scuro e foto gastronomiche realistiche, pensata per **riassumere ricette da link social** (**Instagram Reels**, **TikTok**, **YouTube** e siti di ricette) in schede pulite, in **misure metriche** (`g`, `kg`, `ml`, `l`, `°C`, `cm`) e scaricabili in **PDF**.

## Funzionalità principali
- **Riassunto istantaneo da link social**: incolla un link da Instagram, TikTok, YouTube o un sito di ricette direttamente nella Home per estrarre titolo, foto, ingredienti e tutti i passaggi.
- **Traduzione neurale automatica in italiano**: le ricette straniere vengono tradotte automaticamente in italiano culinario naturale e convertite in misure metriche.
- **Elenco ingredienti con caselle flag**: ridimensionamento dinamico delle porzioni (`-` / `+`), spunta ingredienti con contatore e invio rapido alla lista della spesa.
- **Esportazione PDF reale**: genera e scarica file `.pdf` formattati di singole ricette, interi ricettari o della lista della spesa.
- **Ricettari, Piano dei pasti e Lista della spesa**: raccolte personalizzate, pianificazione settimanale/giornaliera con riempimento automatico, esportazione intelligente nella spesa divisa in 17 corsie e archiviazione automatica.
- **Chiedi all'IA**: assistente integrato sulla ricetta per varianti (vegetariano, senza latticini, sostituzioni ingredienti) con chiave API Gemini o OpenAI opzionale nelle Impostazioni.
- **Salvataggio locale e Backup JSON**: tutti i dati restano salvati nel browser con esportazione e importazione JSON.

---

## Avvio in locale
```bash
npm install
npm run dev
```
Apri `http://localhost:5173` nel browser.

---

## Come caricare su GitHub e pubblicare online gratis

### 1. Carica il progetto su GitHub
Crea un nuovo repository vuoto su [github.com/new](https://github.com/new) (es. `le-ricette-di-barbara`), poi scegli uno di questi metodi:

- **Con Git (da terminale, dentro la cartella `le-ricette-di-barbara`)**:
  ```bash
  git init -b main
  git add .
  git commit -m "Prima versione Le ricette di Barbara"
  git remote add origin https://github.com/TUO_UTENTE/le-ricette-di-barbara.git
  git push -u origin main
  ```
- **Con GitHub Desktop**: fai *File → Add local repository*, seleziona la cartella `le-ricette-di-barbara` e clicca *Publish repository*.
- **Da browser (Upload files)**: carica tutti i file e le cartelle di `le-ricette-di-barbara` **escludendo** le cartelle `node_modules` e `dist`.

---

### 2A. Pubblicazione automatica su GitHub Pages (gratis, 100% statico)
Il workflow `.github/workflows/deploy.yml` è già configurato:
1. Nel tuo repository su GitHub apri **Settings → Pages**.
2. Alla voce **Build and deployment → Source** seleziona **GitHub Actions**.
3. Al primo push su `main` (o cliccando *Actions → Pubblica su GitHub Pages → Run workflow*) GitHub compilerà e pubblicherà automaticamente la webapp su:
   `https://TUO_UTENTE.github.io/le-ricette-di-barbara/`

> Su GitHub Pages funzionano direttamente dal browser: traduzione neurale in italiano, importazione link TikTok, siti web, esportazione PDF, ricettari, piano pasti, lista della spesa e backup JSON.

### 2B. Pubblicazione su Vercel (gratis, consigliato per massima compatibilità Instagram)
Il progetto include già le funzioni serverless `api/extract-url.ts` e `api/translate.ts` + `vercel.json`:
1. Vai su [vercel.com](https://vercel.com), accedi con GitHub e clicca **Add New → Project**.
2. Seleziona il repository `le-ricette-di-barbara` e premi **Deploy**.
3. Otterrai un link pubblico HTTPS con l'estrattore server-side attivo per **Instagram Reels, TikTok, YouTube e qualsiasi sito web**.
