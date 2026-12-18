-- The auditor: reports, history and the audit queue. Safe to run more than once.

create table if not exists audits (
  id              text primary key,                 -- unguessable, used in the share link /r/<id>
  url             text not null,                    -- what the visitor asked for
  final_url       text,                             -- after redirects
  host            text not null,                    -- groups audits of the same site for history
  status          text not null default 'queued'
                  check (status in ('queued', 'running', 'done', 'failed', 'cancelled')),
  visitor_hash    text not null,                    -- sha256(ip + salt); never the raw IP
  created_at      timestamptz not null default now(),
  started_at      timestamptz,
  finished_at     timestamptz,
  progress        integer not null default 0,       -- 0 to 100
  stage           text,                             -- "accessibility", "performance", ...
  pages_done      integer not null default 0,
  pages_total     integer not null default 0,
  log             jsonb not null default '[]',      -- [{t, status, text}] shown on the live screen
  partial         jsonb not null default '{}',      -- problems found so far per category, for the live screen
  error           text,                             -- plain-language reason when failed
  overall_score   integer,
  grade           text,
  metrics         jsonb,                            -- LCP, CLS, TBT, ...
  duration_ms     integer,
  peak_memory_mb  integer,                          -- measured per audit, to size the Cloud Run job
  memory          jsonb
);
alter table audits add column if not exists partial jsonb not null default '{}';

create index if not exists audits_host_created on audits (host, created_at desc);
create index if not exists audits_visitor_created on audits (visitor_hash, created_at desc);
create index if not exists audits_status on audits (status) where status in ('queued', 'running');
create index if not exists audits_created on audits (created_at desc);

create table if not exists pages (
  audit_id    text not null references audits (id) on delete cascade,
  position    integer not null,
  url         text not null,
  path        text not null,
  status_code integer,
  load_ms     integer,
  problems    integer not null default 0,
  error       text,
  primary key (audit_id, position)
);

create table if not exists scores (
  audit_id text not null references audits (id) on delete cascade,
  category text not null check (category in ('accessibility', 'performance', 'security', 'seo')),
  score    integer not null check (score between 0 and 100),
  primary key (audit_id, category)
);

create table if not exists findings (
  id         bigint generated always as identity primary key,
  audit_id   text not null references audits (id) on delete cascade,
  position   integer not null,                      -- worst first
  category   text not null,
  rule_id    text not null,                         -- key into the fix library
  severity   text not null check (severity in ('critical', 'serious', 'minor')),
  title      text not null,
  pages      text[] not null default '{}',
  count      integer not null default 1,
  evidence   jsonb not null default '[]',
  reference  text,
  help_url   text
);
create index if not exists findings_audit on findings (audit_id, position);
