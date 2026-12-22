-- ============================================================================
-- TEMU — Social Gaming & Voice Hangout Platform Indonesia
-- Complete PostgreSQL Schema with Row Level Security (RLS)
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 24),
  display_name text not null,
  city text not null default 'Jakarta',
  bio text not null default '',
  avatar_seed text not null default 'nusantara',
  avatar_color text not null default '#C96B45',
  visibility text not null default 'public' check (visibility in ('public', 'friends', 'private')),
  age_verified_13_plus boolean not null default false,
  online boolean not null default false,
  games_played integer not null default 0,
  games_won integer not null default 0,
  rooms_hosted integer not null default 0,
  voice_minutes integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. USER INTERESTS
create table if not exists public.user_interests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  tag text not null check (tag in (
    'Gaming', 'Anime', 'Musik', 'Film', 'Kuliah',
    'Bahasa Jepang', 'Traveling', 'Teknologi', 'Meme', 'Random Talk'
  )),
  unique (user_id, tag)
);

-- 3. FRIENDS
create table if not exists public.friends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  friend_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_id <> friend_id),
  unique (user_id, friend_id)
);

-- 4. FRIEND REQUESTS
create table if not exists public.friend_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  check (sender_id <> receiver_id),
  unique (sender_id, receiver_id)
);

-- 5. BLOCKED USERS
create table if not exists public.blocked_users (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (blocker_id <> blocked_id),
  unique (blocker_id, blocked_id)
);

-- 6. ROOMS
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text unique not null,
  name text not null,
  description text not null default '',
  category text not null check (category in (
    'Angkringan Malam', 'Mabar Santuy', 'Teman Senja', 'Bestie Room',
    'Ngobrol Random', 'Ruang Produktif', 'Anime Corner',
    'Musik & Karaoke', 'Curhat Santai', 'Komunitas Lokal'
  )),
  capacity integer not null default 8 check (capacity in (4, 8, 12, 20)),
  is_private boolean not null default false,
  access_passcode_hash text,
  language text not null default 'Bahasa Indonesia',
  interests text[] not null default '{}',
  host_id uuid not null references public.profiles(id) on delete cascade,
  open_mic boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 7. ROOM PARTICIPANTS
create table if not exists public.room_participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'speaker' check (role in ('host', 'cohost', 'speaker', 'listener')),
  is_muted boolean not null default true,
  hand_raised boolean not null default false,
  listen_only boolean not null default false,
  is_banned boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (room_id, user_id)
);

-- 8. MESSAGES (Room chat & Direct messages)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.rooms(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1000),
  message_type text not null default 'chat' check (message_type in ('chat', 'dm', 'room_invite', 'system')),
  created_at timestamptz not null default now(),
  check ((room_id is not null and recipient_id is null) or (room_id is null and recipient_id is not null))
);

-- 9. GAME SESSIONS
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  room_id uuid references public.rooms(id) on delete set null,
  session_code text unique not null,
  game_id text not null,
  host_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'results')),
  state jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

-- 10. GAME PLAYERS
create table if not exists public.game_players (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_ready boolean not null default false,
  joined_at timestamptz not null default now(),
  unique (session_id, user_id)
);

-- 11. GAME SCORES (authoritative server-validated results)
create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.game_sessions(id) on delete cascade,
  game_id text not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score integer not null default 0 check (score >= 0),
  rank integer check (rank >= 1),
  created_at timestamptz not null default now()
);

-- 12. REPORTS
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reported_user_id uuid not null references public.profiles(id) on delete cascade,
  room_id uuid references public.rooms(id) on delete set null,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'reviewed', 'resolved')),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- SERVER-SIDE PRIVATE ROOM ACCESS VALIDATION FUNCTION
-- ============================================================================
create or replace function public.validate_private_room_access(
  p_room_id uuid,
  p_room_code text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_room record;
  v_banned boolean;
begin
  select * into v_room from public.rooms where id = p_room_id and is_active = true;
  if not found then
    return false;
  end if;

  select exists(
    select 1 from public.room_participants
    where room_id = p_room_id and user_id = auth.uid() and is_banned = true
  ) into v_banned;

  if v_banned then
    return false;
  end if;

  if not v_room.is_private then
    return true;
  end if;

  if v_room.host_id = auth.uid() then
    return true;
  end if;

  return upper(trim(coalesce(p_room_code, ''))) = upper(v_room.room_code);
end;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.user_interests enable row level security;
alter table public.friends enable row level security;
alter table public.friend_requests enable row level security;
alter table public.blocked_users enable row level security;
alter table public.rooms enable row level security;
alter table public.room_participants enable row level security;
alter table public.messages enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_players enable row level security;
alter table public.game_scores enable row level security;
alter table public.reports enable row level security;

-- Profiles: respect visibility & blocks
create policy "profiles_select_visible" on public.profiles
  for select using (
    id = auth.uid()
    or (
      not exists (
        select 1 from public.blocked_users b
        where (b.blocker_id = profiles.id and b.blocked_id = auth.uid())
           or (b.blocker_id = auth.uid() and b.blocked_id = profiles.id)
      )
      and (
        visibility = 'public'
        or (
          visibility = 'friends'
          and exists (
            select 1 from public.friends f
            where f.user_id = auth.uid() and f.friend_id = profiles.id
          )
        )
      )
    )
  );

create policy "profiles_insert_self" on public.profiles
  for insert with check (id = auth.uid());

create policy "profiles_update_self" on public.profiles
  for update using (id = auth.uid());

create policy "profiles_delete_self" on public.profiles
  for delete using (id = auth.uid());

-- User Interests
create policy "interests_select_all" on public.user_interests for select using (true);
create policy "interests_manage_self" on public.user_interests
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Friends
create policy "friends_select_own" on public.friends
  for select using (user_id = auth.uid() or friend_id = auth.uid());
create policy "friends_delete_own" on public.friends
  for delete using (user_id = auth.uid() or friend_id = auth.uid());

-- Friend Requests
create policy "fr_select_involved" on public.friend_requests
  for select using (sender_id = auth.uid() or receiver_id = auth.uid());
create policy "fr_insert_sender" on public.friend_requests
  for insert with check (sender_id = auth.uid());
create policy "fr_update_receiver" on public.friend_requests
  for update using (receiver_id = auth.uid());

-- Blocked Users
create policy "blocked_manage_self" on public.blocked_users
  for all using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

-- Rooms: public rooms visible to all; private rooms only to host or joined non-banned participants
create policy "rooms_select_accessible" on public.rooms
  for select using (
    not is_private
    or host_id = auth.uid()
    or exists (
      select 1 from public.room_participants rp
      where rp.room_id = rooms.id and rp.user_id = auth.uid() and not rp.is_banned
    )
  );

create policy "rooms_insert_host" on public.rooms
  for insert with check (host_id = auth.uid());

create policy "rooms_update_host" on public.rooms
  for update using (host_id = auth.uid());

-- Room Participants
create policy "rp_select_in_room" on public.room_participants
  for select using (
    exists (
      select 1 from public.rooms r
      where r.id = room_participants.room_id
        and (not r.is_private or r.host_id = auth.uid() or room_participants.user_id = auth.uid())
    )
  );

create policy "rp_insert_self" on public.room_participants
  for insert with check (user_id = auth.uid());

create policy "rp_update_self_or_mod" on public.room_participants
  for update using (
    user_id = auth.uid()
    or exists (
      select 1 from public.room_participants mod_rp
      where mod_rp.room_id = room_participants.room_id
        and mod_rp.user_id = auth.uid()
        and mod_rp.role in ('host', 'cohost')
    )
  );

-- Messages
create policy "messages_select_allowed" on public.messages
  for select using (
    sender_id = auth.uid()
    or recipient_id = auth.uid()
    or (
      room_id is not null and exists (
        select 1 from public.room_participants rp
        where rp.room_id = messages.room_id and rp.user_id = auth.uid() and not rp.is_banned
      )
    )
  );

create policy "messages_insert_sender" on public.messages
  for insert with check (sender_id = auth.uid());

-- Game Sessions, Players, Scores
create policy "game_sessions_select" on public.game_sessions for select using (true);
create policy "game_sessions_insert_host" on public.game_sessions
  for insert with check (host_id = auth.uid());
create policy "game_players_select" on public.game_players for select using (true);
create policy "game_players_insert_self" on public.game_players
  for insert with check (user_id = auth.uid());
create policy "game_scores_select" on public.game_scores for select using (true);

-- Reports: only reporter can insert and view their own reports
create policy "reports_insert_self" on public.reports
  for insert with check (reporter_id = auth.uid());
create policy "reports_select_self" on public.reports
  for select using (reporter_id = auth.uid());
