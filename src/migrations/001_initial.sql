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
-- DROITS DE LECTURE DATA API
-- =========================================================

-- Les écritures passent par Sequelize côté serveur après vérification Auth.

-- Les projets Supabase existants peuvent accorder automatiquement les droits
-- d'écriture aux rôles Data API lors de la création des tables.
revoke all on public.zones, public.fij, public.media_assets,
  public.gallery_items, public.events, public.event_images
  from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

grant select on public.zones to anon, authenticated;
grant select on public.fij to anon, authenticated;
grant select on public.media_assets to anon, authenticated;
grant select on public.gallery_items to anon, authenticated;
grant select on public.events to anon, authenticated;
grant select on public.event_images to anon, authenticated;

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
