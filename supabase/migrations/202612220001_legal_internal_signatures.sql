create table if not exists public.ops_employee_profiles (
  id uuid primary key,
  auth_user_id uuid unique references auth.users(id) on delete set null,
  employee_id text unique not null,
  name text not null,
  email text not null,
  department text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.legal_signature_requests (
  id uuid primary key default gen_random_uuid(),
  contract_id text not null,
  original_document_path text not null,
  provider text not null default 'docusign',
  provider_envelope_id text,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'viewed', 'signed', 'declined', 'voided', 'completed')),
  requested_by uuid not null references auth.users(id),
  contract_owner uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  sent_at timestamptz,
  completed_at timestamptz
);

create table if not exists public.legal_signature_signers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.legal_signature_requests(id) on delete cascade,
  employee_profile_id uuid not null references public.ops_employee_profiles(id),
  employee_id text not null,
  signing_order integer not null check (signing_order > 0),
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'viewed', 'signed', 'declined', 'voided')),
  provider_recipient_id text,
  provider_status text,
  signed_at timestamptz,
  declined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, employee_profile_id),
  unique (request_id, signing_order)
);

create table if not exists public.legal_signature_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.legal_signature_requests(id) on delete cascade,
  signer_id uuid references public.legal_signature_signers(id) on delete set null,
  provider_event_id text,
  event_type text not null,
  provider_payload jsonb,
  received_at timestamptz not null default now(),
  unique (provider_event_id)
);

create table if not exists public.legal_signature_documents (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.legal_signature_requests(id) on delete cascade,
  signed_document_path text,
  evidence_document_path text,
  sha256 text,
  stored_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.legal_signature_notifications (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.legal_signature_requests(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  kind text not null,
  channel text not null check (channel in ('dashboard', 'email')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists legal_signature_notification_once_idx
  on public.legal_signature_notifications(request_id, user_id, kind, channel);
create unique index if not exists legal_signature_one_open_request_per_contract_idx
  on public.legal_signature_requests(contract_id)
  where status in ('draft', 'sent', 'viewed');

create table if not exists public.legal_audit_events (
  id uuid primary key default gen_random_uuid(),
  contract_id text not null,
  request_id uuid references public.legal_signature_requests(id) on delete set null,
  actor_id uuid references auth.users(id),
  action text not null,
  detail jsonb,
  created_at timestamptz not null default now()
);

create index if not exists legal_signature_requests_contract_idx
  on public.legal_signature_requests(contract_id);
create index if not exists legal_signature_signers_request_idx
  on public.legal_signature_signers(request_id);
create index if not exists legal_signature_signers_profile_idx
  on public.legal_signature_signers(employee_profile_id);
create index if not exists legal_audit_events_contract_idx
  on public.legal_audit_events(contract_id, created_at desc);

insert into storage.buckets (id, name, public)
values
  ('contract-originals', 'contract-originals', false),
  ('contract-signed', 'contract-signed', false),
  ('contract-evidence', 'contract-evidence', false)
on conflict (id) do nothing;

create or replace function public.is_legal_user()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce(auth.jwt()->'app_metadata'->>'role', '') in ('admin', 'legal')
    or exists (
      select 1
      from public.ops_employee_profiles profile
      where profile.auth_user_id = auth.uid()
        and coalesce(profile.department, '') = 'Legal'
        and profile.active
    );
$$;

create or replace function public.can_access_signature_request(request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    public.is_legal_user()
    or exists (
      select 1
      from public.legal_signature_requests request
      join public.legal_signature_signers signer on signer.request_id = request.id
      join public.ops_employee_profiles profile on profile.id = signer.employee_profile_id
      where request.id = $1
        and profile.auth_user_id = auth.uid()
        and profile.active
    )
    or exists (
      select 1
      from public.legal_signature_requests request
      where request.id = $1
        and (request.requested_by = auth.uid() or request.contract_owner = auth.uid())
    );
$$;

alter table public.ops_employee_profiles enable row level security;
alter table public.legal_signature_requests enable row level security;
alter table public.legal_signature_signers enable row level security;
alter table public.legal_signature_events enable row level security;
alter table public.legal_signature_documents enable row level security;
alter table public.legal_signature_notifications enable row level security;
alter table public.legal_audit_events enable row level security;

create policy "Employees can read their own profile"
  on public.ops_employee_profiles for select
  using (auth_user_id = auth.uid() or public.is_legal_user());

create policy "Legal can manage employee profiles"
  on public.ops_employee_profiles for all
  using (public.is_legal_user())
  with check (public.is_legal_user());

create policy "Authorized users can read signature requests"
  on public.legal_signature_requests for select
  using (public.can_access_signature_request(id));

create policy "Authorized users can read signers"
  on public.legal_signature_signers for select
  using (public.can_access_signature_request(request_id));

create policy "Authorized users can read signature events"
  on public.legal_signature_events for select
  using (public.can_access_signature_request(request_id));

create policy "Authorized users can read signature documents"
  on public.legal_signature_documents for select
  using (public.can_access_signature_request(request_id));

create policy "Users read their signature notifications"
  on public.legal_signature_notifications for select
  using (user_id = auth.uid() or public.is_legal_user());

create policy "Authorized users read signature audit"
  on public.legal_audit_events for select
  using (
    public.is_legal_user()
    or actor_id = auth.uid()
  );

create policy "Legal uploads original signature documents"
  on storage.objects for insert
  with check (
    bucket_id = 'contract-originals'
    and public.is_legal_user()
  );

create policy "Authorized users read signature documents"
  on storage.objects for select
  using (
    public.is_legal_user()
    or (
      bucket_id in ('contract-signed', 'contract-evidence')
      and exists (
        select 1
        from public.legal_signature_requests request
        join public.legal_signature_signers signer on signer.request_id = request.id
        join public.ops_employee_profiles profile on profile.id = signer.employee_profile_id
        where request.id::text = split_part(name, '/', 1)
          and profile.auth_user_id = auth.uid()
          and profile.active
      )
    )
  );

create policy "Legal reads original signature documents"
  on storage.objects for select
  using (
    bucket_id = 'contract-originals'
    and public.is_legal_user()
  );
