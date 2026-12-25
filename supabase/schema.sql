-- =====================================================================
--  BINGO BABY SHOWER · Esquema de base de datos para Supabase
--  Pega este archivo completo en Supabase > SQL Editor y presiona "Run".
--  Es seguro ejecutarlo una sola vez en un proyecto nuevo.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Tablas
-- ---------------------------------------------------------------------

create table if not exists public.games (
  id          uuid primary key default gen_random_uuid(),
  name        text not null default 'Bingo Baby Shower'
              check (char_length(name) between 1 and 80),
  status      text not null default 'waiting'
              check (status in ('waiting', 'in_progress', 'paused', 'finished')),
  is_current  boolean not null default false,
  created_at  timestamptz not null default now(),
  started_at  timestamptz,
  finished_at timestamptz
);

-- Solo puede existir UNA partida actual a la vez.
create unique index if not exists games_only_one_current
  on public.games (is_current) where is_current;

create table if not exists public.players (
  id            uuid primary key default gen_random_uuid(),
  game_id       uuid not null references public.games (id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 40),
  token_hash    text not null,                -- sha256 del identificador secreto del dispositivo
  recovery_hash text not null,                -- sha256 del código de recuperación
  card          smallint[] not null,          -- 25 números, fila por fila; el centro (índice 12) es 0 = LIBRE
  marks         boolean[] not null default array_fill(false, array[25]),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint players_card_len  check (array_length(card, 1) = 25),
  constraint players_marks_len check (array_length(marks, 1) = 25)
);

-- Un mismo dispositivo (identificador) no puede registrarse dos veces en la misma partida.
create unique index if not exists players_unique_token    on public.players (game_id, token_hash);
create unique index if not exists players_unique_recovery on public.players (game_id, recovery_hash);
-- No puede haber dos cartones iguales en la misma partida (garantizado por la base de datos).
create unique index if not exists players_unique_card     on public.players (game_id, card);

create table if not exists public.draws (
  id         bigint generated always as identity primary key,
  game_id    uuid not null references public.games (id) on delete cascade,
  number     smallint not null check (number between 1 and 75),
  seq        smallint not null check (seq between 1 and 75),
  drawn_at   timestamptz not null default now()
);

-- Ningún número se repite en una partida, y el orden es único.
create unique index if not exists draws_unique_number on public.draws (game_id, number);
create unique index if not exists draws_unique_seq    on public.draws (game_id, seq);

-- ---------------------------------------------------------------------
-- Seguridad (Row Level Security)
--   * games y draws: lectura pública (son datos que todos ven en pantalla).
--   * players: nadie lo lee ni lo escribe directamente; solo mediante
--     funciones que validan el identificador secreto del jugador.
--   * Nadie con la clave pública puede escribir en ninguna tabla.
-- ---------------------------------------------------------------------

alter table public.games   enable row level security;
alter table public.players enable row level security;
alter table public.draws   enable row level security;

drop policy if exists "games are public"  on public.games;
drop policy if exists "draws are public"  on public.draws;
create policy "games are public" on public.games for select to anon, authenticated using (true);
create policy "draws are public" on public.draws for select to anon, authenticated using (true);

revoke all on public.players from anon, authenticated;
revoke insert, update, delete, truncate on public.games from anon, authenticated;
revoke insert, update, delete, truncate on public.draws from anon, authenticated;
grant select on public.games, public.draws to anon, authenticated;

-- ---------------------------------------------------------------------
-- Funciones auxiliares
-- ---------------------------------------------------------------------

create or replace function public.bingo_hash(p_secret text)
returns text
language sql immutable strict
set search_path = pg_catalog
as $$
  select encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
$$;

-- Cartón tradicional de 75 bolas: B 1-15, I 16-30, N 31-45, G 46-60, O 61-75.
-- Se devuelve fila por fila (índice = fila * 5 + columna). El centro es 0 (LIBRE).
create or replace function public.bingo_generate_card()
returns smallint[]
language plpgsql volatile
set search_path = pg_catalog, public
as $$
declare
  col    smallint[];
  card   smallint[] := array_fill(0::smallint, array[25]);
  c      int;
  r      int;
begin
  for c in 0..4 loop
    select array_agg(n order by ord)
      into col
      from (
        select n::smallint as n, random() as ord
          from generate_series(c * 15 + 1, c * 15 + 15) as n
         order by ord
         limit 5
      ) s;
    for r in 0..4 loop
      card[r * 5 + c + 1] := col[r + 1];
    end loop;
  end loop;
  card[13] := 0;  -- casilla central LIBRE (índice 12 en base 0)
  return card;
end;
$$;

create or replace function public.bingo_player_json(p public.players)
returns json
language sql stable
set search_path = pg_catalog, public
as $$
  select json_build_object(
    'id', p.id,
    'game_id', p.game_id,
    'name', p.name,
    'card', p.card,
    'marks', p.marks,
    'created_at', p.created_at
  );
$$;

-- ---------------------------------------------------------------------
-- Funciones públicas para jugadores (validan el identificador en el servidor)
-- ---------------------------------------------------------------------

-- Registrar jugador en la partida actual. Idempotente: si el mismo
-- dispositivo ya está registrado, devuelve su cartón existente.
create or replace function public.join_game(p_token text, p_name text, p_recovery text)
returns json
language plpgsql volatile security definer
set search_path = pg_catalog, public
as $$
declare
  g        public.games;
  p        public.players;
  v_name   text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
  v_hash   text;
  v_rhash  text;
  attempts int := 0;
begin
  if p_token is null or char_length(p_token) < 32 or char_length(p_token) > 128 then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;
  if p_recovery is null or char_length(p_recovery) < 8 or char_length(p_recovery) > 32 then
    raise exception 'invalid_recovery' using errcode = 'P0001';
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 40 then
    raise exception 'invalid_name' using errcode = 'P0001';
  end if;

  select * into g from public.games where is_current;
  if not found then
    raise exception 'no_game' using errcode = 'P0001';
  end if;

  v_hash  := public.bingo_hash(p_token);
  v_rhash := public.bingo_hash(upper(p_recovery));

  select * into p from public.players where game_id = g.id and token_hash = v_hash;
  if found then
    return public.bingo_player_json(p);
  end if;

  if g.status = 'finished' then
    raise exception 'game_finished' using errcode = 'P0001';
  end if;

  if (select count(*) from public.players where game_id = g.id) >= 500 then
    raise exception 'game_full' using errcode = 'P0001';
  end if;

  loop
    attempts := attempts + 1;
    begin
      insert into public.players (game_id, name, token_hash, recovery_hash, card)
      values (g.id, v_name, v_hash, v_rhash, public.bingo_generate_card())
      returning * into p;
      return public.bingo_player_json(p);
    exception when unique_violation then
      -- ¿Otra solicitud simultánea del mismo dispositivo ya lo registró?
      select * into p from public.players where game_id = g.id and token_hash = v_hash;
      if found then
        return public.bingo_player_json(p);
      end if;
      -- Si no, chocó el cartón (o el código): se genera otro y se reintenta.
      if attempts >= 25 then
        raise exception 'could_not_assign_card' using errcode = 'P0001';
      end if;
    end;
  end loop;
end;
$$;

-- Recuperar el cartón del jugador en la partida actual.
create or replace function public.get_my_player(p_token text)
returns json
language plpgsql stable security definer
set search_path = pg_catalog, public
as $$
declare
  p public.players;
begin
  if p_token is null or char_length(p_token) < 32 then
    return null;
  end if;
  select pl.* into p
    from public.players pl
    join public.games g on g.id = pl.game_id and g.is_current
   where pl.token_hash = public.bingo_hash(p_token);
  if not found then
    return null;
  end if;
  return public.bingo_player_json(p);
end;
$$;

-- Recuperar el cartón desde otro navegador con el código de recuperación.
-- El dispositivo nuevo pasa a ser el dueño del cartón.
create or replace function public.recover_player(p_recovery text, p_new_token text)
returns json
language plpgsql volatile security definer
set search_path = pg_catalog, public
as $$
declare
  p public.players;
begin
  if p_new_token is null or char_length(p_new_token) < 32 or char_length(p_new_token) > 128 then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;
  if p_recovery is null or char_length(p_recovery) < 8 or char_length(p_recovery) > 32 then
    raise exception 'invalid_recovery' using errcode = 'P0001';
  end if;

  update public.players pl
     set token_hash = public.bingo_hash(p_new_token),
         updated_at = now()
    from public.games g
   where g.id = pl.game_id and g.is_current
     and pl.recovery_hash = public.bingo_hash(upper(p_recovery))
  returning pl.* into p;

  if not found then
    perform pg_sleep(0.5); -- frena intentos de adivinar códigos
    raise exception 'recovery_not_found' using errcode = 'P0001';
  end if;
  return public.bingo_player_json(p);
end;
$$;

-- Guardar las marcas del jugador (solo su propio cartón).
create or replace function public.set_marks(p_token text, p_marks boolean[])
returns json
language plpgsql volatile security definer
set search_path = pg_catalog, public
as $$
declare
  p public.players;
begin
  if p_marks is null or array_length(p_marks, 1) <> 25 or array_position(p_marks, null) is not null then
    raise exception 'invalid_marks' using errcode = 'P0001';
  end if;
  if p_token is null or char_length(p_token) < 32 then
    raise exception 'invalid_token' using errcode = 'P0001';
  end if;

  update public.players pl
     set marks = p_marks, updated_at = now()
    from public.games g
   where g.id = pl.game_id and g.is_current
     and pl.token_hash = public.bingo_hash(p_token)
  returning pl.* into p;

  if not found then
    raise exception 'player_not_found' using errcode = 'P0001';
  end if;
  return json_build_object('ok', true, 'updated_at', p.updated_at);
end;
$$;

-- ---------------------------------------------------------------------
-- Funciones administrativas (solo service_role; se llaman desde el
-- servidor de Vercel después de validar la contraseña)
-- ---------------------------------------------------------------------

create or replace function public.admin_draw()
returns json
language plpgsql volatile security definer
set search_path = pg_catalog, public
as $$
declare
  g      public.games;
  v_num  smallint;
  v_seq  smallint;
  d      public.draws;
begin
  -- Bloquea la partida actual: dos extracciones simultáneas se hacen en fila.
  select * into g from public.games where is_current for update;
  if not found then
    raise exception 'no_game' using errcode = 'P0001';
  end if;
  if g.status <> 'in_progress' then
    raise exception 'game_not_running' using errcode = 'P0001';
  end if;

  select count(*) + 1 into v_seq from public.draws where game_id = g.id;
  if v_seq > 75 then
    raise exception 'no_numbers_left' using errcode = 'P0001';
  end if;

  select n::smallint into v_num
    from generate_series(1, 75) as n
   where not exists (select 1 from public.draws dr where dr.game_id = g.id and dr.number = n)
   order by random()
   limit 1;

  insert into public.draws (game_id, number, seq)
  values (g.id, v_num, v_seq)
  returning * into d;

  return json_build_object('number', d.number, 'seq', d.seq, 'drawn_at', d.drawn_at, 'game_id', d.game_id);
end;
$$;

create or replace function public.admin_set_status(p_status text)
returns json
language plpgsql volatile security definer
set search_path = pg_catalog, public
as $$
declare
  g public.games;
begin
  select * into g from public.games where is_current for update;
  if not found then
    raise exception 'no_game' using errcode = 'P0001';
  end if;

  if p_status = 'in_progress' and g.status in ('waiting', 'paused') then
    update public.games set status = 'in_progress', started_at = coalesce(started_at, now())
     where id = g.id returning * into g;
  elsif p_status = 'paused' and g.status = 'in_progress' then
    update public.games set status = 'paused' where id = g.id returning * into g;
  elsif p_status = 'finished' and g.status <> 'finished' then
    update public.games set status = 'finished', finished_at = now() where id = g.id returning * into g;
  else
    raise exception 'invalid_transition' using errcode = 'P0001';
  end if;

  return row_to_json(g);
end;
$$;

create or replace function public.admin_new_game(p_name text)
returns json
language plpgsql volatile security definer
set search_path = pg_catalog, public
as $$
declare
  g      public.games;
  v_name text := btrim(coalesce(p_name, ''));
begin
  if char_length(v_name) < 1 then v_name := 'Bingo Baby Shower'; end if;
  if char_length(v_name) > 80 then
    raise exception 'invalid_name' using errcode = 'P0001';
  end if;

  perform 1 from public.games where is_current for update;
  update public.games
     set is_current = false,
         status = 'finished',
         finished_at = coalesce(finished_at, now())
   where is_current;

  insert into public.games (name, status, is_current) values (v_name, 'waiting', true)
  returning * into g;
  return row_to_json(g);
end;
$$;

create or replace function public.admin_state()
returns json
language sql stable security definer
set search_path = pg_catalog, public
as $$
  select json_build_object(
    'game', (select row_to_json(g) from public.games g where g.is_current),
    'players', coalesce((
      select json_agg(json_build_object('id', p.id, 'name', p.name, 'created_at', p.created_at) order by p.created_at)
        from public.players p join public.games g on g.id = p.game_id and g.is_current
    ), '[]'::json),
    'draws', coalesce((
      select json_agg(json_build_object('number', d.number, 'seq', d.seq, 'drawn_at', d.drawn_at) order by d.seq)
        from public.draws d join public.games g on g.id = d.game_id and g.is_current
    ), '[]'::json)
  );
$$;

-- ---------------------------------------------------------------------
-- Permisos de ejecución
--   Por defecto Postgres deja ejecutar funciones a todos; aquí se cierra.
-- ---------------------------------------------------------------------

revoke execute on function
  public.bingo_hash(text),
  public.bingo_generate_card(),
  public.bingo_player_json(public.players),
  public.join_game(text, text, text),
  public.get_my_player(text),
  public.recover_player(text, text),
  public.set_marks(text, boolean[]),
  public.admin_draw(),
  public.admin_set_status(text),
  public.admin_new_game(text),
  public.admin_state()
from public, anon, authenticated;

-- Jugadores (clave pública): solo estas cuatro.
grant execute on function
  public.join_game(text, text, text),
  public.get_my_player(text),
  public.recover_player(text, text),
  public.set_marks(text, boolean[])
to anon, authenticated;

-- Servidor (clave secreta service_role): todo.
grant execute on function
  public.join_game(text, text, text),
  public.get_my_player(text),
  public.recover_player(text, text),
  public.set_marks(text, boolean[]),
  public.admin_draw(),
  public.admin_set_status(text),
  public.admin_new_game(text),
  public.admin_state()
to service_role;

-- ---------------------------------------------------------------------
-- Tiempo real: avisar a todos cuando sale un número o cambia la partida
-- ---------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'games'
  ) then
    alter publication supabase_realtime add table public.games;
  end if;
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'draws'
  ) then
    alter publication supabase_realtime add table public.draws;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- Primera partida
-- ---------------------------------------------------------------------

insert into public.games (name, status, is_current)
select 'Bingo Baby Shower', 'waiting', true
where not exists (select 1 from public.games where is_current);

-- Reinicia la partida en cualquier momento: borra los números cantados y
-- las marcas, y cada jugador conserva su nombre y su mismo cartón.
create or replace function public.admin_restart_game()
returns json
language plpgsql volatile security definer
set search_path = pg_catalog, public
as $$
declare
  old public.games;
  g   public.games;
begin
  select * into old from public.games where is_current for update;
  if not found then
    raise exception 'no_game' using errcode = 'P0001';
  end if;

  update public.games
     set is_current = false,
         status = 'finished',
         finished_at = coalesce(finished_at, now())
   where id = old.id;

  insert into public.games (name, status, is_current, started_at)
  values (old.name, 'in_progress', true, now())
  returning * into g;

  insert into public.players (game_id, name, token_hash, recovery_hash, card, created_at)
  select g.id, p.name, p.token_hash, p.recovery_hash, p.card, p.created_at
    from public.players p
   where p.game_id = old.id;

  return row_to_json(g);
end;
$$;

revoke execute on function public.admin_restart_game() from public, anon, authenticated;
grant execute on function public.admin_restart_game() to service_role;

-- Avisar a la API de Supabase que hay tablas y funciones nuevas.
notify pgrst, 'reload schema';
