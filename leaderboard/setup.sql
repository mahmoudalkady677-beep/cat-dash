-- Online leaderboard for MeowRun. NOT applied anywhere yet: run it in the game's OWN Supabase project (never in another app's project).
create table if not exists public.scores (
  dev   text primary key check (dev ~ '^[a-z0-9]{16,32}$'),   -- random device code, one row per device (best score kept)
  nick  text not null check (char_length(nick) between 1 and 30),
  score integer not null check (score between 1 and 5000000),
  dist  integer not null check (dist between 0 and 200000),
  stage smallint not null check (stage between 0 and 13),
  updated_at timestamptz not null default now()
);
alter table public.scores enable row level security;          -- no direct table access for the public

create or replace view public.top_scores as
  select nick, score, dist, stage from public.scores order by score desc limit 50;
grant select on public.top_scores to anon;

-- the only write path: sanity limits (score must be plausible for the distance) + keeps the best score per device
create or replace function public.submit_score(p_dev text, p_nick text, p_score int, p_dist int, p_stage int)
returns void language plpgsql security definer set search_path = public as $$
declare n text := btrim(regexp_replace(coalesce(p_nick,''), '[<>&"]', '', 'g'));
begin
  if p_dev !~ '^[a-z0-9]{16,32}$' or char_length(n) not between 1 and 30 then raise exception 'bad input'; end if;
  if p_score < 1 or p_dist < 0 or p_dist > 200000 or p_score > greatest(p_dist,100) * 40 then raise exception 'implausible'; end if;
  insert into scores(dev,nick,score,dist,stage) values (p_dev,n,p_score,p_dist,least(greatest(p_stage,0),13))
  on conflict (dev) do update set nick = excluded.nick, updated_at = now(),
    score = greatest(scores.score, excluded.score),
    dist  = case when excluded.score > scores.score then excluded.dist  else scores.dist  end,
    stage = case when excluded.score > scores.score then excluded.stage else scores.stage end
  where scores.updated_at < now() - interval '5 seconds';      -- simple spam brake
end $$;
grant execute on function public.submit_score(text,text,int,int,int) to anon;
