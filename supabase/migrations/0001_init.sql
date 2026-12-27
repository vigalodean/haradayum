-- Side quest: tables, access rules, functions and storage.
-- Run once in the Supabase SQL editor, or with `supabase db push`.

create table boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  year int not null default 2027,
  accent text not null default '#FF7A45' check (accent ~ '^#[0-9A-Fa-f]{6}$'),
  grid_mode text not null default '9x9' check (grid_mode in ('3x3', '9x9')),
  box_size int not null default 88 check (box_size between 64 and 120),
  unique (user_id, year)
);

create table cells (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references boards on delete cascade,
  block int not null check (block between 0 and 8),
  slot int not null check (slot between 0 and 8),
  text text not null default '',
  rationale text,
  starting_point text,
  is_habit boolean not null default false,
  col_span int not null default 1 check (col_span in (1, 2)),
  row_span int not null default 1 check (row_span in (1, 2)),
  fill text not null default 'dark' check (fill in ('dark', 'black', 'accent', 'light')),
  text_position text check (text_position in ('top', 'middle', 'bottom')),
  text_size text not null default 'small' check (text_size in ('small', 'medium', 'large')),
  image_path text,
  image_alt text,
  image_style text not null default 'tint' check (image_style in ('tint', 'units', 'original')),
  image_zoom numeric not null default 1 check (image_zoom between 1 and 3),
  image_x numeric not null default 0.5 check (image_x between 0 and 1),
  image_y numeric not null default 0.5 check (image_y between 0 and 1),
  image_source text check (image_source in ('upload', 'pixabay')),
  image_credit text,
  image_page_url text,
  unique (board_id, block, slot) deferrable initially immediate, -- lets two boxes swap
  check (block = 4 or slot <> 4)
);

create table action_items (
  id uuid primary key default gen_random_uuid(),
  cell_id uuid not null references cells on delete cascade,
  text text not null,
  remind_at timestamptz,
  repeat text check (repeat in ('daily', 'weekly')),
  done boolean not null default false
);

create table habit_logs (
  cell_id uuid not null references cells on delete cascade,
  day date not null,
  primary key (cell_id, day)
);

create table journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  day date not null,
  body text not null default '',
  created_at timestamptz not null default now()
);

create table journal_goals (
  entry_id uuid references journal_entries on delete cascade,
  cell_id uuid references cells on delete cascade,
  primary key (entry_id, cell_id)
);

create table journal_media (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references journal_entries on delete cascade,
  path text not null,
  kind text not null check (kind in ('photo', 'voice'))
);

create index on cells (board_id);
create index on action_items (cell_id);
create index on journal_entries (user_id, day);
create index on journal_goals (cell_id);
create index on journal_media (entry_id);

-- Access rules. Without them, anyone holding the public key can read every board.

alter table boards enable row level security;
create policy own_boards on boards for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table cells enable row level security;
create policy own_cells on cells for all to authenticated
  using (exists (select 1 from boards b where b.id = board_id and b.user_id = auth.uid()))
  with check (exists (select 1 from boards b where b.id = board_id and b.user_id = auth.uid()));

alter table action_items enable row level security;
create policy own_items on action_items for all to authenticated
  using (exists (select 1 from cells c where c.id = cell_id))
  with check (exists (select 1 from cells c where c.id = cell_id));

alter table habit_logs enable row level security;
create policy own_logs on habit_logs for all to authenticated
  using (exists (select 1 from cells c where c.id = cell_id))
  with check (exists (select 1 from cells c where c.id = cell_id));

alter table journal_entries enable row level security;
create policy own_entries on journal_entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table journal_goals enable row level security;
create policy own_goals on journal_goals for all to authenticated
  using (exists (select 1 from journal_entries e where e.id = entry_id))
  with check (exists (select 1 from journal_entries e where e.id = entry_id)
    and exists (select 1 from cells c where c.id = cell_id));

alter table journal_media enable row level security;
create policy own_media on journal_media for all to authenticated
  using (exists (select 1 from journal_entries e where e.id = entry_id))
  with check (exists (select 1 from journal_entries e where e.id = entry_id));

-- Functions

-- Creates a board with its 73 empty boxes, or returns the one that exists
create function start_board(p_year int default 2027)
returns uuid language plpgsql security invoker as $$
declare b uuid;
begin
  insert into boards (year) values (p_year)
    on conflict (user_id, year) do update set year = excluded.year
    returning id into b;
  insert into cells (board_id, block, slot)
    select b, bl, sl from generate_series(0, 8) bl, generate_series(0, 8) sl
    where (bl = 4 or sl <> 4)
      and not exists (select 1 from cells c where c.board_id = b);
  return b;
end $$;

-- Swaps two actions. Themes and the goal stay where they are
create function swap_cells(p_a uuid, p_b uuid)
returns void language plpgsql security invoker as $$
begin
  update cells c
    set block = o.block, slot = o.slot
    from cells o
    where c.id in (p_a, p_b) and o.id in (p_a, p_b) and c.id <> o.id
      and c.board_id = o.board_id and c.block <> 4 and o.block <> 4;
  if not found then raise exception 'These boxes cannot be swapped'; end if;
end $$;

-- Saves an entry, ticks the tracker, and adds newly chosen goals to it
create function save_entry(p_day date, p_body text, p_cells uuid[])
returns uuid language plpgsql security invoker as $$
declare e uuid;
begin
  insert into journal_entries (day, body) values (p_day, p_body) returning id into e;
  insert into journal_goals (entry_id, cell_id) select e, unnest(p_cells);
  insert into habit_logs (cell_id, day) select unnest(p_cells), p_day on conflict do nothing;
  update cells set is_habit = true where id = any (p_cells);
  return e;
end $$;

-- Storage: a private bucket; each file sits in a folder named after the user's id

insert into storage.buckets (id, name, public)
  values ('media', 'media', false)
  on conflict (id) do nothing;

create policy own_files on storage.objects for all to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
