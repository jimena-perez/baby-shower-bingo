-- =====================================================================
--  BINGO BABY SHOWER · Actualización 2: reiniciar la partida
--  Es seguro ejecutarlo varias veces. El servidor lo aplica solo.
-- =====================================================================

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

notify pgrst, 'reload schema';
