# Refonte PostgreSQL avec Sequelize et Zod 4

## Mission

Dans le dépôt où je te donne ce prompt, refonds les accès aux tables de FIJ-GO, une application Next.js App Router en TypeScript. Utilise **Sequelize** comme ORM et **Zod 4** pour les formulaires. Prépare la configuration qui permettra à Sequelize d’accéder à la base PostgreSQL hébergée par **mon projet Supabase**, dès que j’aurai mis son URL dans mon environnement.

Pendant le travail et les tests, utilise **des données simulées**. L’application doit pouvoir démarrer et afficher ces données sans URL de base. Je renseignerai moi-même l’URL et lancerai moi-même la migration. N’ouvre aucune connexion vers Supabase ou une autre base PostgreSQL pendant cette mission. Aucun provisionnement de base, écriture distante, commit, push ou déploiement sans instruction de ma part.

L’annexe SQL fait partie du prompt. Elle contient le schéma et toutes les données réelles de départ, y compris les médias et leurs entrées de galerie, à intégrer à une migration initiale versionnée. Les données simulées servent uniquement au mode sans URL et aux tests.

## 1. Inventorier les paquets et utiliser npm

- Lis `AGENTS.md` et les guides pertinents dans `node_modules/next/dist/docs/`. Vérifie la version de Next.js, les Route Handlers, le runtime utilisé et la configuration de Cache Components avant d’écrire le code.
- Consulte `package.json`, `package-lock.json` et les paquets effectivement disponibles. Relève les versions de Sequelize, du pilote PostgreSQL nécessaire à la future connexion Supabase, de Zod et de l’éventuel outil de migration ou de test. Réutilise les scripts et outils déjà présents.
- **Utilise npm, déjà installé. N’installe ni pnpm, ni Yarn, ni un nouveau gestionnaire de paquets.** N’ajoute aucune dépendance pour les migrations ou les tests si les paquets existants suffisent. Évite toute commande `npx` qui pourrait télécharger un paquet.
- Si une dépendance indispensable demandée par ce prompt manque, indique précisément le paquet, la version nécessaire et pourquoi l’existant ne suffit pas, puis demande mon accord avant de l’ajouter. Poursuis les parties indépendantes entre-temps.

## 2. Séparer les modèles et ranger les requêtes dans l’API

- Place la connexion Sequelize et les modèles dans les dossiers serveur existants ou, à défaut, dans `src/lib/db/`. Rends l’initialisation compatible avec la version installée de Sequelize et le runtime Node. La lecture du projet et le build doivent pouvoir fonctionner sans se connecter à la base réelle.
- **Un modèle par fichier.** Prévois par exemple `zone.model.ts`, `fij.model.ts`, `media-asset.model.ts`, `gallery-item.model.ts`, `event.model.ts` et `event-image.model.ts` dans `models/`. Si un `index.ts` est utile, limite-le aux exports. Centralise au besoin l’enregistrement des modèles et les associations dans un fichier dédié. Ne mets pas les six définitions dans `index.ts`.
- Définis explicitement les noms physiques des tables et des colonnes, les alias de jointure et les types. Respecte notamment les UUID, le BIGINT et la colonne d’identité de `gallery_items`, la clé composée d’`event_images`, les heures sans fuseau, les timestamps, les valeurs nulles, les defaults et les associations indiquées dans l’annexe.
- Déplace les requêtes de `fij.service.ts` dans les fichiers `route.ts` correspondants, sous `src/app/api/`. Si plusieurs routes partagent une portion de logique, mets cette portion dans un fichier clairement nommé au sein du dossier API concerné. Supprime l’ancien service après avoir transféré ses responsabilités et vérifié ses imports. Applique la même logique aux autres fichiers concernés.
- Remplace les accès applicatifs aux tables via la Data API par des appels Sequelize. Préserve les routes, leurs réponses JSON, statuts HTTP, filtres, tris, règles de publication et protections existantes. Sélectionne les champs utiles et traite les valeurs PostgreSQL dans le format attendu par les clients. Conserve Supabase Auth et Storage là où ils sont déjà utilisés.

### Création d’une FIJ

**La création d’une FIJ échoue déjà. Convertis uniquement sa requête en appel Sequelize.** Conserve le payload, le parcours et le contrat de la route. Je corrigerai moi-même la cause de l’échec. Vérifie par un test avec modèle simulé que la route transmet les champs attendus à Sequelize. Ne présente pas ce test comme une création de FIJ validée de bout en bout.

## 3. Livrer une vraie migration versionnée

- Adapte l’annexe en **une migration initiale versionnée** dans un dossier `migrations/` cohérent avec le dépôt. Elle doit être enregistrée et appliquée par un exécuteur de migrations, via une commande npm telle que `npm run db:migrate`. Un fichier SQL à coller dans le tableau de bord ne constitue pas le livrable demandé.
- Réutilise le migrateur du dépôt s’il existe déjà, par exemple `sequelize-cli` ou Umzug. Sinon, utilise un petit exécuteur Node avec Sequelize et le pilote PostgreSQL déjà déclarés. Enregistre les versions appliquées dans une table de suivi. Une seconde exécution sur la même cible doit ignorer la version déjà appliquée.
- Écris la migration avec une étape `up` et une transaction PostgreSQL pour le schéma et le peuplement. Enregistre le succès uniquement après application complète. Si tu écris l’exécuteur, effectue le suivi et la migration dans la même transaction et préviens les exécutions concurrentes. L’annexe peut servir de contenu SQL chargé par la migration. Si le code ouvre la transaction, retire le `BEGIN` et le `COMMIT` de l’annexe lors de l’intégration. Ne découpe pas le SQL à chaque point-virgule, car il contient une fonction PL/pgSQL.
- La recréation prévue cible seulement les six tables de l’annexe, dans l’ordre des dépendances. Ne supprime pas en cascade des objets externes. Préserve les autres tables, `auth`, `storage`, les buckets et les fichiers. Conserve les types, clés, contraintes, index, triggers et données fournis. Documente toute adaptation justifiée des droits d’accès.
- Le code doit exiger une cible de migration explicite. Si la base contient déjà des tables à recréer, rends l’accord sur la recréation explicite avant tout `DROP` et documente la sauvegarde préalable. Si le mécanisme prévoit un `down`, indique clairement que les anciennes lignes se récupèrent depuis la sauvegarde après une recréation réussie.
- **N’utilise jamais `sequelize.sync()`**, même avec `force` ou `alter`. Aucun lancement automatique de la migration au démarrage, au build, en CI ou au déploiement.

### Données de départ à respecter

La migration doit insérer **5 zones, 8 FIJ, 8 médias et 8 entrées de galerie**. Les deux tables d’événements sont créées vides. L’annexe contient les vraies valeurs à reprendre, dont les UUID, adresses, coordonnées, horaires et liens entre lignes.

Les huit JPEG sont référencés dans le bucket `media`, sous `galerie/test/`. Le SQL crée les lignes et leurs liens avec `gallery_items`. Vérifie la présence des fichiers si un accès en lecture à Storage est disponible. Les tailles et dimensions absentes restent `NULL`. Les opérations sur les fichiers Storage restent manuelles. Explique le périmètre de l’ancien `gallery:clear` si ce script existe.

## 4. Sélectionner automatiquement la source de données

Utilise **une seule variable `DATABASE_URL`** pour la configuration Sequelize côté serveur. La présence de cette variable détermine la source utilisée par les routes.

| État de `DATABASE_URL` | Comportement |
|---|---|
| Absente, vide ou composée d’espaces | Les routes utilisent les données simulées locales. Elles n’ouvrent aucune connexion réseau à une base. |
| Renseignée avec la chaîne PostgreSQL de mon projet Supabase | Après redémarrage, les routes utilisent Sequelize avec cette chaîne. La connexion s’établit au moment où une route en a besoin. |
| Renseignée mais invalide, ou connexion refusée | Retourne une erreur de configuration ou de connexion claire côté serveur. Évite de masquer une mauvaise configuration en affichant des données simulées. |

- Écris un seul point de configuration qui choisit le mode avant d’initialiser les modèles ou d’ouvrir une connexion. La bascule se fait en ajoutant `DATABASE_URL` et en redémarrant le serveur. Elle ne doit déclencher ni migration, ni insertion, ni transfert des données simulées.
- Réutilise les mêmes routes, les mêmes validations et les mêmes formats de réponse dans les deux modes. Conserve les données simulées dans un module local clairement nommé. Vérifie les tris, filtres et jointures qui déterminent les résultats attendus. Réserve les appels réels aux modèles Sequelize au mode configuré. Dans les tests, simule les méthodes Sequelize pertinentes avec des résultats contrôlés pour exercer le parcours ORM sans connexion.
- Configure d’avance le dialecte PostgreSQL et les options nécessaires pour Supabase avec la version de Sequelize déjà présente. N’invente pas de serveur, d’hôte de dépannage, de base locale ou d’autre URL PostgreSQL de test. Si le pilote indispensable manque, applique la règle d’accord sur les dépendances de la section 1.
- Conserve la vérification TLS et le contrôle des droits côté serveur. Vérifie les politiques de l’annexe et les usages existants de la Data API avant tout changement de droits SQL, notamment les écritures larges accordées à `authenticated`. Évite d’exposer dans les réponses ou les journaux les informations de connexion, les noms internes et les requêtes.
- La commande manuelle de migration utilise cette même variable pour identifier la cible, avec les permissions nécessaires au moment où **je** la lance. Sans `DATABASE_URL`, elle doit s’arrêter avec une indication claire. Elle n’utilise pas la source simulée comme cible.

### Valeurs à documenter dans .env.example

Crée un `.env.example` commenté, sans secrets ni URL fictive susceptible d’être utilisée à l’exécution. La valeur vide ci-dessous est le réglage attendu pour commencer avec les données simulées.

```dotenv
# Vide : utiliser les données simulées locales.
# Réel : Supabase Dashboard → sélectionner le projet → bouton Connect.
# Copier la chaîne PostgreSQL complète et renseigner le mot de passe de la base.
DATABASE_URL=
```

Dans les commentaires, précise **Supabase Dashboard → projet → Connect**. Indique le mode de connexion adapté à l’environnement, par exemple **Session pooler** si une connexion directe n’est pas accessible sur un réseau IPv4. Demande de copier l’hôte, le port et le nom d’utilisateur affichés dans Supabase. Utilise le mot de passe PostgreSQL dans la chaîne et encode les caractères réservés si nécessaire. Aucune seconde URL PostgreSQL ne doit être obligatoire. [Connexions PostgreSQL Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)

Si le projet a déjà des variables pour **Supabase Auth ou Storage**, conserve leurs noms et leurs usages. Documente la **Project URL HTTPS** et la **clé publique** dans Connect ou API Keys selon le champ concerné. L’URL HTTPS du SDK et la chaîne `DATABASE_URL` ont chacune leur rôle. [Clés API Supabase](https://supabase.com/docs/guides/getting-started/api-keys)

## 5. Valider les formulaires avec Zod 4

Utilise Zod 4 pour les formulaires existants et les entrées des routes concernées. Valide côté serveur avant les requêtes et les envois de courriel. Réutilise les schémas côté client lorsque cela convient. Préserve les messages FR/EN, les champs facultatifs, les contrôles anti-abus et le format d’erreur attendu par l’interface.

## 6. Tester et terminer avec des données simulées

1. Exécute le lint, le contrôle TypeScript et le build avec les scripts npm disponibles. Configure les tests et le build de façon à ne jamais se connecter à une base réelle, même si une URL est déjà définie dans l’environnement.
2. Teste les principales routes avec `DATABASE_URL` absente. Vérifie qu’elles chargent les données simulées et renvoient les réponses, tris et filtres attendus.
3. Vérifie que le choix de la source bascule vers Sequelize lorsqu’une chaîne PostgreSQL est fournie. Utilise un modèle ou une connexion simulée pour ce test, sans ouvrir de socket. Teste les arguments et les résultats des opérations Sequelize par des simulations. Pour la création d’une FIJ, contrôle uniquement la conversion de la requête existante.
4. Vérifie statiquement la migration, son enregistrement par l’exécuteur, les dépendances et les nombres de lignes attendus. Exécute uniquement les tests du mécanisme qui ne se connectent à aucune base. La migration et la validation de la connexion réelle seront faites par moi quand je renseignerai l’URL. N’annonce pas que Supabase a été testé si les résultats viennent de simulations.
5. Mets à jour **uniquement le README.md principal**. Explique l’emplacement des modèles et routes, le mode simulé, la bascule par `.env`, l’origine des valeurs dans Supabase, le redémarrage à faire après avoir renseigné l’URL, les commandes npm de test et la commande manuelle de migration. Explique la sauvegarde, le contrôle de la cible et les vérifications à faire ensuite. Ne crée pas de README par fichier ni par dossier.
6. Dans ton bilan, liste les fichiers modifiés, les tests exécutés et leurs résultats. Rappelle la seule variable à renseigner pour la bascule, l’endroit où la trouver et la commande manuelle. Sépare les vérifications simulées de celles qui restent à faire sur ma base, dont la création réelle d’une FIJ.

## Annexe — schéma et données à intégrer dans la migration versionnée

Cette annexe est la référence complète du schéma et des données. Intègre-la dans la migration exécutable décrite plus haut.

```sql
begin;

-- =========================================================
-- EXTENSION
-- =========================================================

create extension if not exists pgcrypto;


-- =========================================================
-- SUPPRESSION DES TABLES EXISTANTES
-- =========================================================

drop table if exists public.event_images;
drop table if exists public.events;
drop table if exists public.gallery_items;
drop table if exists public.media_assets;
drop table if exists public.fij;
drop table if exists public.zones;

drop function if exists public.set_fij_updated_at();
drop function if exists public.set_updated_at();


-- =========================================================
-- FONCTION POUR updated_at
-- =========================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- =========================================================
-- TABLE DES ZONES
-- =========================================================

create table public.zones (
  id uuid primary key default gen_random_uuid(),

  name text not null unique,
  slug text not null unique,
  description text,

  position integer not null default 0,
  is_active boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint zones_name_not_empty
    check (length(trim(name)) > 0),

  constraint zones_slug_not_empty
    check (length(trim(slug)) > 0)
);

create index zones_position_idx
  on public.zones (position);

create index zones_active_idx
  on public.zones (is_active);

create trigger zones_set_updated_at
  before update on public.zones
  for each row
  execute function public.set_updated_at();


-- =========================================================
-- TABLE DES FIJ
-- =========================================================

create table public.fij (
  id uuid primary key default gen_random_uuid(),

  zone_id uuid not null,

  name text not null,

  category text not null
    check (category in ('Jeunes', 'Jeunes Ados')),

  address text not null,

  -- Information complémentaire pour aider à trouver l’adresse.
  -- Exemple futur : près de l’entrée arrière, appartement 2, etc.
  address_reference text,

  city text not null,
  province text not null,
  country text not null default 'Canada',
  postal_code text not null,

  day_of_meeting text not null default 'Mardi',

  time_of_meeting time without time zone
    not null default time '19:30',

  phone text,
  unit_number text,

  status text not null default 'open'
    check (status in ('open', 'closed')),

  status_note text,

  -- Image propre à une FIJ, facultative pour le moment.
  src text,

  latitude double precision not null,
  longitude double precision not null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint fij_zone_id_fkey
    foreign key (zone_id)
    references public.zones(id)
    on update cascade
    on delete restrict,

  constraint fij_name_not_empty
    check (length(trim(name)) > 0),

  constraint fij_day_of_meeting_valid
    check (
      day_of_meeting in (
        'Lundi',
        'Mardi',
        'Mercredi',
        'Jeudi',
        'Vendredi',
        'Samedi',
        'Dimanche'
      )
    ),

  constraint fij_latitude_valid
    check (latitude between -90 and 90),

  constraint fij_longitude_valid
    check (longitude between -180 and 180)
);

create index fij_zone_id_idx
  on public.fij (zone_id);

create index fij_category_idx
  on public.fij (category);

create index fij_city_idx
  on public.fij (city);

create index fij_province_idx
  on public.fij (province);

create index fij_country_idx
  on public.fij (country);

create index fij_status_idx
  on public.fij (status);

create index fij_meeting_day_idx
  on public.fij (day_of_meeting);

create trigger fij_set_updated_at
  before update on public.fij
  for each row
  execute function public.set_updated_at();


-- =========================================================
-- TABLE CENTRALE DES MÉDIAS
-- =========================================================

create table public.media_assets (
  id uuid primary key default gen_random_uuid(),

  bucket_name text not null default 'media',
  storage_path text not null unique,

  original_name text,
  mime_type text,
  size_bytes bigint,
  width integer,
  height integer,

  alt text not null default '',
  category text not null default 'other',

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint media_assets_storage_path_not_empty
    check (length(trim(storage_path)) > 0),

  constraint media_assets_size_bytes_valid
    check (size_bytes is null or size_bytes >= 0),

  constraint media_assets_width_valid
    check (width is null or width > 0),

  constraint media_assets_height_valid
    check (height is null or height > 0)
);

create index media_assets_category_idx
  on public.media_assets (category);

create index media_assets_bucket_name_idx
  on public.media_assets (bucket_name);

create trigger media_assets_set_updated_at
  before update on public.media_assets
  for each row
  execute function public.set_updated_at();


-- =========================================================
-- TABLE DES ÉLÉMENTS DE LA GALERIE
-- =========================================================

create table public.gallery_items (
  id bigint generated always as identity primary key,

  media_id uuid not null,

  titre text not null,
  description text,

  position integer not null default 0,
  is_published boolean not null default true,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint gallery_items_media_id_fkey
    foreign key (media_id)
    references public.media_assets(id)
    on update cascade
    on delete restrict,

  constraint gallery_items_media_id_unique
    unique (media_id),

  constraint gallery_items_titre_not_empty
    check (length(trim(titre)) > 0)
);

create index gallery_items_position_idx
  on public.gallery_items (position);

create index gallery_items_published_idx
  on public.gallery_items (is_published);

create trigger gallery_items_set_updated_at
  before update on public.gallery_items
  for each row
  execute function public.set_updated_at();


-- =========================================================
-- TABLE DES ÉVÉNEMENTS
-- =========================================================

create table public.events (
  id uuid primary key default gen_random_uuid(),

  titre text not null,
  slug text not null unique,
  description text,

  starts_at timestamptz,
  ends_at timestamptz,
  location text,

  cover_media_id uuid,

  is_published boolean not null default false,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint events_cover_media_id_fkey
    foreign key (cover_media_id)
    references public.media_assets(id)
    on update cascade
    on delete set null,

  constraint events_titre_not_empty
    check (length(trim(titre)) > 0),

  constraint events_slug_not_empty
    check (length(trim(slug)) > 0),

  constraint events_dates_valid
    check (
      ends_at is null
      or starts_at is null
      or ends_at >= starts_at
    )
);

create index events_starts_at_idx
  on public.events (starts_at);

create index events_published_idx
  on public.events (is_published);

create index events_cover_media_id_idx
  on public.events (cover_media_id);

create trigger events_set_updated_at
  before update on public.events
  for each row
  execute function public.set_updated_at();


-- =========================================================
-- TABLE DE LIAISON ÉVÉNEMENTS / MÉDIAS
-- =========================================================

create table public.event_images (
  event_id uuid not null,
  media_id uuid not null,

  position integer not null default 0,

  primary key (event_id, media_id),

  constraint event_images_event_id_fkey
    foreign key (event_id)
    references public.events(id)
    on update cascade
    on delete cascade,

  constraint event_images_media_id_fkey
    foreign key (media_id)
    references public.media_assets(id)
    on update cascade
    on delete restrict
);

create index event_images_media_id_idx
  on public.event_images (media_id);

create index event_images_position_idx
  on public.event_images (event_id, position);


-- =========================================================
-- INSERTION DES ZONES
-- =========================================================

insert into public.zones (
  id,
  name,
  slug,
  description,
  position,
  is_active
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    'Gatineau',
    'gatineau',
    'FIJ situées dans le secteur de Gatineau.',
    1,
    true
  ),
  (
    '10000000-0000-4000-8000-000000000002',
    'Hull',
    'hull',
    'FIJ situées dans le secteur de Hull.',
    2,
    true
  ),
  (
    '10000000-0000-4000-8000-000000000003',
    'Aylmer',
    'aylmer',
    'FIJ situées dans le secteur d’Aylmer.',
    3,
    true
  ),
  (
    '10000000-0000-4000-8000-000000000004',
    'Ottawa',
    'ottawa',
    'FIJ situées dans la région d’Ottawa.',
    4,
    true
  ),
  (
    '10000000-0000-4000-8000-000000000005',
    'Plateau',
    'plateau',
    'FIJ situées dans le secteur du Plateau.',
    5,
    true
  );


-- =========================================================
-- INSERTION DES FIJ
-- Toutes les rencontres sont le mardi à 19 h 30.
-- address_reference et src restent NULL.
-- =========================================================

insert into public.fij (
  id,
  zone_id,
  name,
  category,
  address,
  address_reference,
  city,
  province,
  country,
  postal_code,
  day_of_meeting,
  time_of_meeting,
  phone,
  unit_number,
  status,
  status_note,
  src,
  latitude,
  longitude
)
values
  (
    '20000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    'FIJ Maloney E',
    'Jeunes',
    '164 Boulevard Maloney E',
    null,
    'Gatineau',
    'QC',
    'Canada',
    'J8P 1C1',
    'Mardi',
    time '19:30',
    null,
    null,
    'open',
    null,
    null,
    45.483782,
    -75.650233
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    '10000000-0000-4000-8000-000000000002',
    'FIJ Montclair',
    'Jeunes',
    '17 Bd Montclair',
    null,
    'Gatineau',
    'QC',
    'Canada',
    'J8Y 0B7',
    'Mardi',
    time '19:30',
    null,
    null,
    'open',
    null,
    null,
    45.4401612,
    -75.7321774
  ),
  (
    '20000000-0000-4000-8000-000000000003',
    '10000000-0000-4000-8000-000000000003',
    'FIJ Britannia',
    'Jeunes',
    '90 Rue du Britannia',
    null,
    'Gatineau',
    'QC',
    'Canada',
    'J9J 3M3',
    'Mardi',
    time '19:30',
    null,
    null,
    'open',
    null,
    null,
    45.4123766,
    -75.8271335
  ),
  (
    '20000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000004',
    'FIJ McArthur',
    'Jeunes',
    '26 Av. McArthur, Vanier',
    null,
    'Ottawa',
    'ON',
    'Canada',
    'K1L 6R2',
    'Mardi',
    time '19:30',
    null,
    null,
    'open',
    null,
    null,
    45.4306405,
    -75.6675149
  ),
  (
    '20000000-0000-4000-8000-000000000005',
    '10000000-0000-4000-8000-000000000001',
    'FIJ Jumonville',
    'Jeunes',
    '9 Rue Jumonville',
    null,
    'Gatineau',
    'QC',
    'Canada',
    'J8Z 1B6',
    'Mardi',
    time '19:30',
    null,
    null,
    'open',
    null,
    null,
    45.4651116,
    -75.748059
  ),
  (
    '20000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000001',
    'FIJ Chouinard',
    'Jeunes',
    '25 Rue Chouinard',
    null,
    'Gatineau',
    'QC',
    'Canada',
    'J8Y 1E8',
    'Mardi',
    time '19:30',
    null,
    null,
    'open',
    null,
    null,
    45.4590682,
    -75.7485249
  ),
  (
    '20000000-0000-4000-8000-000000000007',
    '10000000-0000-4000-8000-000000000005',
    'FIJ Marjorie',
    'Jeunes',
    '43 Rue Marjorie',
    null,
    'Gatineau',
    'QC',
    'Canada',
    'J9J 0G5',
    'Mardi',
    time '19:30',
    null,
    null,
    'open',
    null,
    null,
    45.4282592,
    -75.8027734
  ),
  (
    '20000000-0000-4000-8000-000000000008',
    '10000000-0000-4000-8000-000000000002',
    'FIJ Alexandre-Taché',
    'Jeunes',
    '460 Boul. Alexandre-Taché',
    null,
    'Gatineau',
    'QC',
    'Canada',
    'J9A 1M7',
    'Mardi',
    time '19:30',
    null,
    null,
    'open',
    null,
    null,
    45.4212264,
    -75.7502101
  );


-- =========================================================
-- ROW LEVEL SECURITY
-- =========================================================

alter table public.zones enable row level security;
alter table public.fij enable row level security;
alter table public.media_assets enable row level security;
alter table public.gallery_items enable row level security;
alter table public.events enable row level security;
alter table public.event_images enable row level security;


-- =========================================================
-- POLITIQUES DE LECTURE PUBLIQUE
-- =========================================================

create policy "Lecture publique des zones actives"
  on public.zones
  for select
  to anon, authenticated
  using (is_active = true);

create policy "Lecture publique des FIJ"
  on public.fij
  for select
  to anon, authenticated
  using (true);

create policy "Lecture publique des médias"
  on public.media_assets
  for select
  to anon, authenticated
  using (true);

create policy "Lecture publique de la galerie publiée"
  on public.gallery_items
  for select
  to anon, authenticated
  using (is_published = true);

create policy "Lecture publique des événements publiés"
  on public.events
  for select
  to anon, authenticated
  using (is_published = true);

create policy "Lecture publique des images des événements publiés"
  on public.event_images
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.events
      where events.id = event_images.event_id
        and events.is_published = true
    )
  );


-- =========================================================
-- ÉCRITURE POUR LES UTILISATEURS CONNECTÉS
-- =========================================================

create policy "Écriture des zones pour utilisateurs connectés"
  on public.zones
  for all
  to authenticated
  using (true)
  with check (true);

create policy "Écriture des FIJ pour utilisateurs connectés"
  on public.fij
  for all
  to authenticated
  using (true)
  with check (true);

create policy "Écriture des médias pour utilisateurs connectés"
  on public.media_assets
  for all
  to authenticated
  using (true)
  with check (true);

create policy "Écriture de la galerie pour utilisateurs connectés"
  on public.gallery_items
  for all
  to authenticated
  using (true)
  with check (true);

create policy "Écriture des événements pour utilisateurs connectés"
  on public.events
  for all
  to authenticated
  using (true)
  with check (true);

create policy "Écriture des images d’événement pour utilisateurs connectés"
  on public.event_images
  for all
  to authenticated
  using (true)
  with check (true);


-- =========================================================
-- DROITS D’ACCÈS À L’API SUPABASE
-- =========================================================

grant usage on schema public to anon, authenticated;

grant select on public.zones to anon, authenticated;
grant select on public.fij to anon, authenticated;
grant select on public.media_assets to anon, authenticated;
grant select on public.gallery_items to anon, authenticated;
grant select on public.events to anon, authenticated;
grant select on public.event_images to anon, authenticated;

grant insert, update, delete
  on public.zones,
     public.fij,
     public.media_assets,
     public.gallery_items,
     public.events,
     public.event_images
  to authenticated;

grant usage, select
  on sequence public.gallery_items_id_seq
  to authenticated;


-- =========================================================
-- INSERTION DES MÉDIAS ET DE LEURS ENTRÉES DE GALERIE
-- =========================================================

-- Les fichiers JPEG doivent déjà se trouver dans le bucket media.
-- Leur taille et leurs dimensions restent NULL car elles ne sont pas fournies.
with gallery_seed (position, filename, titre) as (
  values
    (1, 'famille_en_delire1.jpg', 'Famille en délire'),
    (2, 'famille1.jpg', 'Famille 1'),
    (3, 'famille2.jpg', 'Famille 2'),
    (4, 'famille4.jpg', 'Famille 4'),
    (5, 'famille5.jpg', 'Famille 5'),
    (6, 'famille6.jpg', 'Famille 6'),
    (7, 'famille7.jpg', 'Famille 7'),
    (8, 'familles_en_delire2.jpg', 'Familles en délire')
),
inserted_media as (
  insert into public.media_assets (
    bucket_name,
    storage_path,
    original_name,
    mime_type,
    alt,
    category
  )
  select
    'media',
    'galerie/test/' || filename,
    filename,
    'image/jpeg',
    titre,
    'test-gallery'
  from gallery_seed
  returning id, storage_path
)
insert into public.gallery_items (
  media_id,
  titre,
  description,
  position,
  is_published
)
select
  inserted_media.id,
  gallery_seed.titre,
  null,
  gallery_seed.position,
  true
from gallery_seed
join inserted_media
  on inserted_media.storage_path = 'galerie/test/' || gallery_seed.filename
order by gallery_seed.position;

commit;
```
