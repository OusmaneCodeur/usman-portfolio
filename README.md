# Portfolio USMAN – Digital Geek

    npm i
    npm start

## À remplacer
- Logo : `public/images/logo-light.svg` / `logo-dark.svg` (fonds clair / sombre) – ou changez les chemins dans `src/data/profile.js`
- Photo : `public/images/profile-placeholder.svg` → chemin `photo` dans `src/data/profile.js`
- CV : déposez `public/cv-ousmane.pdf`
- Visuels projets : champ `image` dans `src/data/projects.js` (ex. `process.env.PUBLIC_URL + "/images/oneplace.png"`)
- Liens de projets : ajoutez uniquement les URL disponibles dans `links` (`demo`, `figma`, `github`) dans `src/data/projects.js`
- Liens GitHub / LinkedIn : `src/data/profile.js`
- Configuration locale : copiez `.env.example` en `.env`, renseignez les variables `REACT_APP_*`, puis relancez `npm start`
- Supabase : utilisez uniquement la clé publishable côté navigateur ; ne placez jamais une clé `service_role` dans le frontend
- Admin : l'accès exige un compte Supabase Auth avec le rôle `admin` dans `app_metadata`. Les données nécessiteront aussi des politiques RLS adaptées

## Synchronisation Supabase

Le code public et l'Admin partagent les tables `portfolio_profile`, `portfolio_projects`, `portfolio_skills`, `portfolio_journey`, `portfolio_certifications`, `portfolio_resources`, `portfolio_settings`, `portfolio_messages`, `portfolio_message_replies` et `portfolio_analytics_events`.

Le schéma distant n'a pas été inspecté depuis ce dépôt. Avant d'exécuter un script, compare-le aux tables et politiques déjà présentes dans le bon projet Supabase. Aucun SQL n'est exécuté par l'application ou par ces scripts.

Ordre des scripts, après vérification manuelle du schéma :

1. `supabase_portfolio.sql` : création initiale uniquement si les noms de tables et fonctions sont libres.
2. `supabase_portfolio_sync_migration.sql` : champs de profil supplémentaires, archivage, agrégats protégés et activation Realtime lorsque la publication `supabase_realtime` existe.
3. `supabase_portfolio_seed.sql` : profil et contenu statique existant. Il ne crée ni messages, ni certifications, ni ressources, ni statistiques fictives.

Le seed est idempotent pour les clés stables. Il met à jour les lignes portant les mêmes clés (profil `id=1`, projets `slug`, identifiants stables pour compétences et parcours).

La migration ajoute `portfolio_settings.content_sources`. Le seed marque les sections transférées comme pilotées par Supabase ; avant cela, les tableaux encore vides conservent le contenu local du portfolio. Les créations et suppressions depuis l'Admin activent aussi la source Supabase de la section concernée, afin qu'une liste volontairement vide reste vide côté public.

Le formulaire public conserve Formspree et enregistre aussi les messages dans Supabase. Si l'un des deux enregistrements échoue, l'interface indique explicitement quel canal a fonctionné.

### Réponses aux messages par e-mail

L'Admin envoie les réponses via l'Edge Function `send-portfolio-reply`, qui vérifie le rôle `admin` dans `app_metadata` avant d'utiliser Resend. Pour l'activer :

1. Déploie `supabase/functions/send-portfolio-reply/index.ts` avec la Supabase CLI après avoir lié le projet approprié.
2. Dans les secrets des Edge Functions Supabase, configure `RESEND_API_KEY` et `PORTFOLIO_REPLY_FROM` avec une adresse d'expédition vérifiée par Resend. Configure aussi `PORTFOLIO_ALLOWED_ORIGIN` avec l'origine du site.
3. Ne place aucune de ces valeurs, ni la clé `service_role`, dans `.env` ou dans le frontend.

Realtime est utilisé par le site et l'Admin si les tables sont publiées et le service disponible. Sinon, les modifications restent enregistrées et sont visibles après rechargement.
