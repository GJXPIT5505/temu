-- ============================================================================
-- TEMUKUY PHOTOBOOTH — Additive Schema Migration (002)
-- Adds photobooth_rooms, photobooth_participants, photobooth_sessions
-- with strict Row Level Security (RLS) and FK indexes.
-- Does NOT modify or drop any existing TEMU tables.
-- ============================================================================

-- 1. PHOTOBOOTH ROOMS
create table if not exists public.photobooth_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null check (char_length(room_code) between 4 and 12),
  host_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'waiting'
    check (status in ('waiting', 'countdown', 'capturing', 'editing', 'completed', 'closed', 'expired')),
  mode text not null default 'couple'
    check (mode in ('solo', 'couple', 'group')),
  template_id text not null default 'classic',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '45 minutes'),
  check (expires_at > created_at)
);

-- 2. PHOTOBOOTH PARTICIPANTS
create table if not exists public.photobooth_participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.photobooth_rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  camera_status text not null default 'off'
    check (camera_status in ('off', 'requesting', 'ready', 'capturing', 'error')),
  joined_at timestamptz not null default now(),
  unique (room_id, user_id)
);

-- 3. PHOTOBOOTH SESSIONS
create table if not exists public.photobooth_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.photobooth_rooms(id) on delete cascade,
  status text not null default 'active'
    check (status in ('active', 'capturing', 'editing', 'completed', 'cancelled')),
  capture_count integer not null default 4 check (capture_count between 1 and 12),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

-- ============================================================================
-- INDEXES (Foreign Keys & Hot Lookup Paths)
-- ============================================================================
create index if not exists idx_photobooth_rooms_host_id
  on public.photobooth_rooms (host_id);
create index if not exists idx_photobooth_rooms_expires_at
  on public.photobooth_rooms (expires_at)
  where status not in ('closed', 'expired');
create index if not exists idx_photobooth_participants_room_id
  on public.photobooth_participants (room_id);
create index if not exists idx_photobooth_participants_user_id
  on public.photobooth_participants (user_id);
create index if not exists idx_photobooth_sessions_room_id
  on public.photobooth_sessions (room_id);

-- ============================================================================
-- AUTHORIZATION HELPER (avoids recursive RLS self-joins)
-- ============================================================================
create or replace function public.is_photobooth_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.photobooth_rooms r
    where r.id = p_room_id
      and (
        r.host_id = (select auth.uid())
        or exists (
          select 1
          from public.photobooth_participants p
          where p.room_id = r.id
            and p.user_id = (select auth.uid())
        )
      )
  );
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.photobooth_rooms enable row level security;
alter table public.photobooth_participants enable row level security;
alter table public.photobooth_sessions enable row level security;

-- Rooms: only non-expired rooms visible to host/participants (or joinable by exact room_code via RPC/app)
drop policy if exists "photobooth_rooms_select" on public.photobooth_rooms;
create policy "photobooth_rooms_select"
  on public.photobooth_rooms for select
  to authenticated
  using (
    expires_at > now()
    and (
      host_id = (select auth.uid())
      or public.is_photobooth_member(id)
    )
  );

drop policy if exists "photobooth_rooms_insert" on public.photobooth_rooms;
create policy "photobooth_rooms_insert"
  on public.photobooth_rooms for insert
  to authenticated
  with check (host_id = (select auth.uid()));

drop policy if exists "photobooth_rooms_update" on public.photobooth_rooms;
create policy "photobooth_rooms_update"
  on public.photobooth_rooms for update
  to authenticated
  using (host_id = (select auth.uid()))
  with check (host_id = (select auth.uid()));

drop policy if exists "photobooth_rooms_delete" on public.photobooth_rooms;
create policy "photobooth_rooms_delete"
  on public.photobooth_rooms for delete
  to authenticated
  using (host_id = (select auth.uid()));

-- Participants: visible only to fellow room members; users manage their own participant row
drop policy if exists "photobooth_participants_select" on public.photobooth_participants;
create policy "photobooth_participants_select"
  on public.photobooth_participants for select
  to authenticated
  using (public.is_photobooth_member(room_id));

drop policy if exists "photobooth_participants_insert" on public.photobooth_participants;
create policy "photobooth_participants_insert"
  on public.photobooth_participants for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.photobooth_rooms r
      where r.id = room_id
        and r.expires_at > now()
        and r.status not in ('closed', 'expired')
    )
  );

drop policy if exists "photobooth_participants_update" on public.photobooth_participants;
create policy "photobooth_participants_update"
  on public.photobooth_participants for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "photobooth_participants_delete" on public.photobooth_participants;
create policy "photobooth_participants_delete"
  on public.photobooth_participants for delete
  to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1
      from public.photobooth_rooms r
      where r.id = room_id
        and r.host_id = (select auth.uid())
    )
  );

-- Sessions: readable by room members, created/updated by room host
drop policy if exists "photobooth_sessions_select" on public.photobooth_sessions;
create policy "photobooth_sessions_select"
  on public.photobooth_sessions for select
  to authenticated
  using (public.is_photobooth_member(room_id));

drop policy if exists "photobooth_sessions_insert" on public.photobooth_sessions;
create policy "photobooth_sessions_insert"
  on public.photobooth_sessions for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.photobooth_rooms r
      where r.id = room_id
        and r.host_id = (select auth.uid())
    )
  );

drop policy if exists "photobooth_sessions_update" on public.photobooth_sessions;
create policy "photobooth_sessions_update"
  on public.photobooth_sessions for update
  to authenticated
  using (
    exists (
      select 1
      from public.photobooth_rooms r
      where r.id = room_id
        and r.host_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1
      from public.photobooth_rooms r
      where r.id = room_id
        and r.host_id = (select auth.uid())
    )
  );
