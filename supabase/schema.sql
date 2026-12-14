-- Quitado: estrutura do banco. Rode uma vez no Supabase: SQL Editor > New query > colar > Run.
-- Cada tabela tem user_id e uma regra (RLS) que deixa cada pessoa ver e mudar só os próprios dados.

create table if not exists contas (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  grupo text not null default 'outros',      -- entrada, meta, impostos, moradia, familia, casa, dividas, outros
  dia int not null default 10,
  valor numeric(12,2) not null default 0,    -- valor padrão de cada mês
  inicio text not null,                      -- 'AAAA-MM'
  fim text,                                  -- 'AAAA-MM' ou nulo (sem fim)
  valores jsonb not null default '{}',       -- exceções por mês: {"2027-11": 3549.98}
  ordem int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists pagamentos (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  ref text not null,                         -- 'conta:<id>' ou 'fatura:<id do cartão>'
  mes text not null,                         -- 'AAAA-MM'
  valor numeric(12,2) not null,
  data date not null,
  updated_at timestamptz not null default now(),
  unique (user_id, ref, mes)
);

create table if not exists cartoes (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  fechamento int not null default 3,
  vencimento int not null default 10,
  estimativa numeric(12,2) not null default 0, -- quanto você espera gastar por mês
  ordem int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists compras (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  cartao_id uuid not null references cartoes on delete cascade,
  descricao text not null default '',
  valor numeric(12,2) not null,              -- valor total da compra
  parcelas int not null default 1,
  data date not null,
  categoria text not null default 'outros',
  fatura text,                               -- 'AAAA-MM' fixo (compras importadas de fatura)
  updated_at timestamptz not null default now()
);

create table if not exists ajustes (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  dados jsonb not null default '{}',         -- envelopes, regras de categoria aprendidas
  updated_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['contas','pagamentos','cartoes','compras','ajustes'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists "dono" on %I', t);
    execute format('create policy "dono" on %I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- O app (usuário logado) pode ler e gravar; visitante sem login não acessa nada.
grant usage on schema public to authenticated;
grant select, insert, update, delete on contas, pagamentos, cartoes, compras, ajustes to authenticated;
revoke all on contas, pagamentos, cartoes, compras, ajustes from anon;

-- Mantém o projeto acordado: a tarefa semanal do GitHub chama esta função.
create or replace function ping() returns text language sql security definer as $$ select 'ok' $$;
grant execute on function ping() to anon;
