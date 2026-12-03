begin;
create table public.boards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  revision integer not null default 0,
  created_at timestamptz not null default now()
);
create index boards_owner on public.boards(owner_id,created_at);
create table public.lists (
  id uuid primary key default gen_random_uuid(),
  board_id uuid not null references public.boards on delete cascade,
  title text not null check (length(trim(title)) between 1 and 120),
  position integer not null check (position >= 0),
  unique(board_id,position) deferrable initially deferred
);
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.lists on delete cascade,
  title text not null check(length(trim(title)) between 1 and 160),
  description text not null default '' check(length(description)<=4000),
  priority text not null default 'Medium' check(priority in ('Low','Medium','High')),
  due_date date,
  position integer not null check(position>=0),
  updated_at timestamptz not null default now(),
  unique(list_id,position) deferrable initially deferred
);
alter table public.boards enable row level security;
alter table public.lists enable row level security;
alter table public.cards enable row level security;
revoke all on public.boards,public.lists,public.cards from public,anon,authenticated;
grant select on public.boards,public.lists,public.cards to authenticated;
create policy own_boards on public.boards for select to authenticated using(owner_id=(select auth.uid()));
create policy own_lists on public.lists for select to authenticated using(exists(select from public.boards b where b.id=board_id));
create policy own_cards on public.cards for select to authenticated using(exists(select from public.lists l where l.id=list_id));

-- All writes use scoped RPCs; a browser cannot bypass revision checks.
create function public.workspace_start() returns void language plpgsql security definer set search_path='' as $$
declare
  u uuid := auth.uid(); b uuid; backlog uuid; active uuid; done uuid;
begin
  if u is null then raise exception 'Session required'; end if;
  perform pg_advisory_xact_lock(hashtextextended(u::text,0));
  if exists(select from public.boards where owner_id=u) then return; end if;
  insert into public.boards(title) values('AI Feature Launch Roadmap') returning id into b;
  insert into public.lists(board_id,title,position) values(b,'To Do',0) returning id into backlog;
  insert into public.lists(board_id,title,position) values(b,'In Progress',1) returning id into active;
  insert into public.lists(board_id,title,position) values(b,'Done',2) returning id into done;
  insert into public.cards(list_id,position,title,description,priority,due_date) values
    (backlog,0,'Build the evaluation dataset','Curate 50 anonymized support questions and label the expected answers.','High',current_date+2),
    (backlog,1,'Write the launch playbook','Document the rollout stages, owner handoffs, and rollback criteria.','Medium',current_date+5),
    (backlog,2,'Polish onboarding copy','Review empty states and first-run guidance with the design team.','Low',current_date+7),
    (active,0,'Tune retrieval quality','Compare hybrid search against the baseline on ambiguous queries.','High',current_date-1),
    (active,1,'Instrument response latency','Track p50 and p95 generation times across the staging pipeline.','Medium',current_date+3),
    (done,0,'Define launch success metrics','Agreed on answer quality, adoption, and latency targets for the pilot.','High',current_date-3),
    (done,1,'Prototype the assistant flow','Validated a clickable chat experience with five internal testers.','Low',current_date-2);
end $$;

create function public.board_write(op text, b uuid, rev integer, p jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  u uuid:=auth.uid(); current_rev integer; target uuid:=(p->>'id')::uuid;
  lane uuid:=(p->>'list_id')::uuid; old_lane uuid; dest integer; max_pos integer;
begin
  if u is null then raise exception 'Session required'; end if;
  if op='board.create' then
    perform pg_advisory_xact_lock(hashtextextended(u::text,0));
    insert into public.boards(title) values(trim(p->>'title')) returning id into b;
    return b;
  end if;
  select revision into current_rev from public.boards where id=b and owner_id=u for update;
  if not found or current_rev is distinct from rev then raise exception 'Board changed. Latest version loaded; retry your edit.'; end if;
  if op='board.delete' then delete from public.boards where id=b; return b; end if;
  if op in ('list.rename','list.delete') and not exists(select from public.lists where id=target and board_id=b)
    then raise exception 'List unavailable'; end if;
  if op in ('card.create','card.move') and not exists(select from public.lists where id=lane and board_id=b)
    then raise exception 'Destination unavailable'; end if;
  if op in ('card.edit','card.delete','card.move') then
    select c.list_id into strict old_lane from public.cards c join public.lists l on l.id=c.list_id where c.id=target and l.board_id=b;
  end if;
  case op
    when 'board.rename' then update public.boards set title=trim(p->>'title') where id=b;
    when 'list.create' then insert into public.lists(board_id,title,position)
      select b,trim(p->>'title'),coalesce(max(position),-1)+1 from public.lists where board_id=b;
    when 'list.rename' then update public.lists set title=trim(p->>'title') where id=target;
    when 'list.delete' then delete from public.lists where id=target;
    when 'card.create' then insert into public.cards(list_id,title,description,priority,due_date,position)
      select lane,trim(p->>'title'),p->>'description',p->>'priority',(p->>'due_date')::date,coalesce(max(position),-1)+1 from public.cards where list_id=lane;
    when 'card.edit' then update public.cards set title=trim(p->>'title'),description=p->>'description',priority=p->>'priority',
      due_date=(p->>'due_date')::date,updated_at=now() where id=target;
    when 'card.delete' then delete from public.cards where id=target;
    when 'card.move' then
      select count(*) into max_pos from public.cards where list_id=lane and id<>target;
      dest:=(p->>'position')::integer;
      if dest is null or dest not between 0 and max_pos then raise exception 'Invalid position'; end if;
      -- Rank without the dragged card, leaving one slot at the destination.
      with ranked as (
        select id,list_id,(row_number() over(partition by list_id order by position)-1)::integer as n
        from public.cards where list_id in (old_lane,lane) and id<>target
      )
      update public.cards c set position=r.n+case when r.list_id=lane and r.n>=dest then 1 else 0 end
      from ranked r where c.id=r.id;
      update public.cards set list_id=lane,position=dest,updated_at=now() where id=target;
    else raise exception 'Unsupported operation';
  end case;
  update public.boards set revision=revision+1 where id=b;
  return b;
end $$;

-- Durable per-session cooldown and shared hourly budget across serverless instances.
create schema if not exists relay_private;
revoke all on schema relay_private from public,anon,authenticated;
create table relay_private.ai_budget(bucket text primary key, start_time timestamptz not null, hits int not null);
create function public.reserve_summary(b uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); t timestamptz:=clock_timestamp();
begin
  if not exists(select from public.boards where id=b and owner_id=u) then return false; end if;
  perform pg_advisory_xact_lock(19388,731);
  delete from relay_private.ai_budget where start_time<t-interval '1 hour';
  if exists(select from relay_private.ai_budget where (bucket=u::text and start_time>t-interval '15 seconds') or (bucket='global' and hits>=50)) then return false; end if;
  insert into relay_private.ai_budget values(u::text,t,1) on conflict(bucket) do update set start_time=t;
  insert into relay_private.ai_budget values('global',t,1) on conflict(bucket) do update set hits=relay_private.ai_budget.hits+1;
  return true;
end $$;
revoke all on function public.workspace_start(),public.board_write(text,uuid,integer,jsonb),public.reserve_summary(uuid) from public,anon;
grant execute on function public.workspace_start(),public.board_write(text,uuid,integer,jsonb),public.reserve_summary(uuid) to authenticated;
commit;
