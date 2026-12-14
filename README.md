# InvestInfo

Application gratuite d'aide à l'investissement locatif en France :

1. **Puis-je investir maintenant ?** Capacité d'emprunt (règle HCSF : 35 % d'endettement max, reste à vivre).
2. **Ce bien est-il rentable ?** Rendements, cash-flow mensuel après impôts, comparaison des 4 régimes
   fiscaux (micro-foncier, réel foncier, micro-BIC, LMNP réel), le plus favorable mis en avant.

Tous les calculs se font sur l'appareil. Les données restent en local (export/import JSON).
Un compte **facultatif** (Supabase) permet de synchroniser plusieurs appareils.

## Plateformes

| Cible | Comment |
| --- | --- |
| Web / iPhone | PWA hébergée sur GitHub Pages. Sur iPhone : Safari › Partager › « Sur l'écran d'accueil ». |
| Desktop (Chrome/Edge) | Même PWA, bouton « Installer » dans la barre d'adresse. |
| Desktop (Windows, macOS, Linux) | Installeurs dans les [Releases](https://github.com/thibaud-iotia/InvestInfo/releases/latest). En local : `npm run electron` (lancer) ou `npm run electron:dist` (installeur dans `release/`). |

## Développement

```bash
npm install
npm run dev            # http://localhost:5173
npm test               # tests unitaires (moteur de calcul, synchro)
npx playwright install chromium
npm run test:e2e       # tests e2e : mobile 390 px, desktop 1280 px, Electron
npm run electron:dev   # Electron branché sur le serveur de dev
```

## Compte et synchronisation (Supabase, facultatif)

Sans configuration, l'app fonctionne entièrement sans compte : l'entrée « Créer un compte » reste visible,
mais le formulaire est désactivé et l'indique.

1. Créer un projet gratuit sur [supabase.com](https://supabase.com).
2. SQL Editor › coller et exécuter [`supabase/schema.sql`](supabase/schema.sql) (tables + règles RLS).
3. Copier `.env.example` en `.env.local` et renseigner l'URL et la clé `anon` (Project Settings › API).
4. Authentication › URL Configuration : mettre l'URL du site GitHub Pages dans « Site URL » (les liens « mot de passe
   oublié » demandés depuis Electron y renvoient), et ajouter l'URL du site GitHub Pages (et `http://localhost:5173`)
   dans « Redirect URLs ».
5. Authentication › Sign In / Providers › Email : activer l'exigence du mot de passe actuel lors d'un changement
   (« Require current password… ») et fixer la longueur minimale à 8. L'app vérifie déjà l'ancien mot de passe,
   mais seul ce réglage empêche de contourner la vérification en appelant l'API directement.
6. Authentication › SMTP : configurer un [SMTP](https://supabase.com/docs/guides/auth/auth-smtp). L'envoi fourni par
   défaut est réservé aux essais (quelques e-mails par heure, seulement vers les membres du projet). Il sert à la
   confirmation de compte et au mot de passe oublié.
7. Google (optionnel) : Authentication › Providers › Google, avec un client OAuth Google Cloud.
   La connexion Google n'est pas proposée dans l'app Electron (e-mail + mot de passe uniquement).

Pour le déploiement, mettre les deux mêmes valeurs dans GitHub › Settings › Secrets and variables ›
Actions : `VITE_SUPABASE_URL` dans **Variables**, `VITE_SUPABASE_ANON_KEY` dans **Secrets** (au niveau du dépôt).

## Déploiement GitHub Pages

Le workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) lance les tests puis publie
`dist/` à chaque push sur `main`. Activer Pages : Settings › Pages › Source : **GitHub Actions**.
Le `base: './'` de Vite et le routage par `#` fonctionnent quel que soit le nom du dépôt.

## Publier les installeurs

```bash
npm version patch        # ou minor / major : met à jour package.json, crée le commit et le tag vX.Y.Z
git push --follow-tags
```

Le workflow [`.github/workflows/release.yml`](.github/workflows/release.yml) lance les tests, construit les
installeurs Windows (`.exe`), macOS Apple Silicon (`.dmg`) et Linux (`.AppImage`), vérifie que l'app Windows
démarre, puis publie la release. Elle reste en brouillon tant qu'un installeur manque : relancer les jobs en échec suffit.

Les fichiers vont directement dans la release, sans artifact Actions : ils ne consomment pas le quota de stockage.

Les installeurs ne sont pas signés, le premier lancement demande donc une confirmation :
Windows › « Informations complémentaires » › « Exécuter quand même » ; macOS › Réglages Système ›
Confidentialité et sécurité › « Ouvrir quand même ».

## Structure

```
src/lib/        moteur de calcul pur (finance, capacité, fiscalité, formats) + tests
src/store/      état local (localStorage), compte Supabase, fusion de synchro
src/components/ composants du design system (champ numérique, jauge, pastilles…)
src/screens/    écrans : Accueil, Profil, Biens, Simulateur, Résultats, Réglages, Compte
src/styles/     tokens du design (clair + sombre) et styles
electron/       processus principal Electron
e2e/            tests Playwright + données de démo
supabase/       schéma SQL
```

## Hypothèses de calcul (règles 2026)

- Mensualité : prêt amortissable, assurance sur capital initial. Coût de revient = prix + notaire
  (8 % ancien, 2,5 % neuf) + travaux + meubles (meublé) + agence.
- Endettement : charges de crédit ÷ revenus pondérés (CDD/intérim et indépendant < 3 ans à 50 %),
  loyers retenus à 70 %. Le loyer de la résidence principale entre dans le reste à vivre, pas dans le taux.
- Micro-foncier : abattement 30 %, plafond 15 000 €. Réel foncier : charges + intérêts déductibles,
  déficit imputable sur le revenu global jusqu'à 10 700 €. Prélèvements sociaux 17,2 %.
- Micro-BIC : abattement 50 %, plafond 77 700 €. LMNP réel : amortissement du bâti (85 % sur 30 ans),
  meubles (7 ans), travaux (15 ans), sans créer de déficit. Prélèvements sociaux 18,6 % (LFSS 2026).
- Année type (année 1, hors déduction ponctuelle des travaux). Outil indicatif, ne remplace pas un conseil.
