# Carte des FIJ

Application Next.js 14 (App Router, TypeScript) pour consulter et administrer les Familles d'Impact Jeune. Les cartes, la recherche et l'import Excel restent disponibles en mode simulé.

## Démarrer sans base

```bash
npm install
npm run dev
```

Laissez `DATABASE_URL` vide : les lectures utilisent `src/data/mockFij.ts` (25 FIJ fictives), sans connexion PostgreSQL. Les écritures restent indisponibles dans ce mode. Les tests, le lint, le contrôle TypeScript et le build neutralisent `DATABASE_URL` dans leur processus, même si elle est définie dans l'environnement. `npm run dev:demo` ouvre aussi un aperçu simulé sur `http://127.0.0.1:3100`.

## Connexion Supabase

Copiez `.env.example` vers `.env.local`. Dans **Supabase Dashboard → projet → Connect**, copiez la chaîne de connexion **PostgreSQL** complète, avec l'hôte, le port et l'utilisateur affichés, puis renseignez le mot de passe PostgreSQL (encodez les caractères réservés dans l'URL). Utilisez le mode adapté à votre réseau, par exemple **Session pooler** si la connexion directe IPv6 n'est pas accessible en IPv4. Placez cette chaîne dans la seule variable qui choisit la source de données : `DATABASE_URL`. Redémarrez ensuite `npm run dev`. Une URL absente ou vide choisit le mode simulé. En développement local, si PostgreSQL refuse la connexion (y compris une erreur de certificat TLS), les lectures FIJ utilisent les données simulées jusqu'au prochain redémarrage et les écritures restent indisponibles. Les erreurs de requête autres que la connexion ne sont pas masquées. Sur Vercel ou en production, une URL renseignée qui ne fonctionne pas produit une erreur serveur. La bascule ne lance aucune migration ni insertion.

Supabase Auth et Storage conservent leurs variables `NEXT_PUBLIC_SUPABASE_URL` (Project URL **HTTPS** depuis Connect) et `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (clé publique depuis API Keys). Elles servent au SDK Supabase, pas à Sequelize. `NEXT_PUBLIC_SITE_URL` sert aux courriels de récupération. Voir les guides [connexions PostgreSQL](https://supabase.com/docs/guides/database/connecting-to-postgres) et [clés API](https://supabase.com/docs/guides/getting-started/api-keys).

## Architecture

- `src/lib/db/connection.ts` configure Sequelize pour PostgreSQL avec TLS vérifié ; `src/lib/db/models/` contient un modèle par table et les associations. La connexion est différée jusqu'à la première requête en mode PostgreSQL.
- `src/app/api/fij/` contient les routes HTTP et les requêtes partagées avec les pages et actions serveur. Les routes gardent les formats FIJ existants. Les formulaires et les entrées concernées utilisent Zod 4.
- `src/lib/supabase/` conserve les clients Auth et Storage. Les écritures FIJ passent par les actions ou routes serveur après vérification de la session Auth.
- `src/migrations/001_initial.sql` reprend l'annexe SQL : 5 zones, 8 FIJ réelles, 8 médias et 8 entrées de galerie ; `events` et `event_images` commencent vides.

La migration retire explicitement les droits d'écriture Data API de `anon` et `authenticated`, y compris ceux que les privilèges par défaut d'un projet Supabase existant pourraient accorder. Elle n'ajoute pas les politiques `FOR ALL` de l'annexe, qui permettaient de modifier toutes les lignes et de voir les contenus non publiés. La lecture publique est conservée selon les politiques de publication. Les écritures passent par le serveur, qui vérifie Supabase Auth. Le rôle PostgreSQL utilisé par `DATABASE_URL` doit disposer des droits nécessaires ; protégez cette chaîne côté serveur.

## Migration manuelle

La migration recrée **uniquement** `public.zones`, `public.fij`, `public.media_assets`, `public.gallery_items`, `public.events` et `public.event_images`. Elle ne supprime aucun objet avec `CASCADE` et ne touche ni `auth`, ni `storage`, ni les buckets ou fichiers. Si d'autres objets dépendent de ces six tables, PostgreSQL arrête la transaction.

1. Sauvegardez la base et vérifiez la cible indiquée par votre `DATABASE_URL` dans `.env.local`, notamment le projet, l'hôte et le nom de base. Vérifiez aussi les permissions du rôle PostgreSQL.
2. Si les six tables sont absentes, lancez `npm run db:migrate`. Si elles existent et que vous acceptez explicitement de **perdre leurs lignes actuelles après sauvegarde**, lancez `npm run db:migrate -- --allow-recreate`.
3. L'exécuteur utilise un verrou, une transaction et `public.fij_schema_migrations`. Une seconde exécution sur la même cible ignore la version déjà appliquée. Sans `DATABASE_URL`, il refuse de démarrer. Il n'y a pas de `down` automatique : après une recréation, les anciennes lignes se récupèrent depuis la sauvegarde.
4. Vérifiez ensuite les six tables, les comptes de lignes (5/8/8/8/0/0), les contraintes et les politiques, puis les lectures publiques et l'administration avec une session réelle. La création réelle d'une FIJ reste à diagnostiquer séparément : seule la conversion de son appel en Sequelize est préparée.

Les huit JPEG de la galerie doivent déjà être présents dans le bucket `media` sous `galerie/test/`. La migration crée seulement les références SQL ; vérifiez les objets Storage et ajoutez les fichiers manuellement si nécessaire. Les tailles et dimensions restent `NULL`. Aucun script `gallery:clear` n'existe dans ce dépôt ; la migration ne vide pas Storage.

## Vérifications locales

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Ces commandes n'exécutent pas la migration et n'ouvrent pas de connexion PostgreSQL. Les tests de l'import Excel utilisent des données et un géocodeur simulés. L'intégration PostgreSQL et Storage devra être contrôlée manuellement après avoir renseigné les variables.
