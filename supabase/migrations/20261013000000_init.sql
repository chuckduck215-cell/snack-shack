-- Snack Shack database setup.
-- Paste this whole file into the Supabase SQL Editor and click "Run".

-- ─── Admins ────────────────────────────────────────────────────────────────
-- Anyone whose login email is in this table can manage items and orders.
create table public.admins (
  email text primary key check (email = lower(email))
);

alter table public.admins enable row level security;
-- No policies on purpose: nobody can read or change this table through the
-- website. You add admins from the Supabase dashboard (see README).

-- True when the logged-in user is an admin.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins
    where email = lower(auth.jwt() ->> 'email')
  );
$$;

-- ─── Items ─────────────────────────────────────────────────────────────────
create table public.items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  price_cents integer not null check (price_cents >= 0),
  photo_url text,
  stock integer not null default 0 check (stock >= 0),
  created_at timestamptz not null default now()
);

alter table public.items enable row level security;

create policy "Anyone can see items"
  on public.items for select
  to anon, authenticated
  using (true);

create policy "Admins can add items"
  on public.items for insert
  to authenticated
  with check (public.is_admin());

create policy "Admins can edit items"
  on public.items for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can remove items"
  on public.items for delete
  to authenticated
  using (public.is_admin());

-- ─── Orders ────────────────────────────────────────────────────────────────
create table public.orders (
  id bigint generated always as identity primary key,
  -- If an item is deleted later, the order keeps its name and price.
  item_id uuid references public.items (id) on delete set null,
  item_name text not null,
  price_cents integer not null,
  quantity integer not null check (quantity between 1 and 20),
  customer_name text not null check (char_length(customer_name) between 1 and 60),
  meet_spot text not null check (char_length(meet_spot) between 1 and 120),
  status text not null default 'new'
    check (status in ('new', 'getting_ready', 'ready', 'delivered')),
  created_at timestamptz not null default now()
);

create index orders_created_at_idx on public.orders (created_at desc);

alter table public.orders enable row level security;

-- Only admins can see or update orders. Customers place orders through the
-- place_order function below, never by writing to this table directly.
create policy "Admins can see orders"
  on public.orders for select
  to authenticated
  using (public.is_admin());

create policy "Admins can update orders"
  on public.orders for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete orders"
  on public.orders for delete
  to authenticated
  using (public.is_admin());

-- Places an order and lowers the stock in one step. The stock check and the
-- decrement happen in a single UPDATE, so two people can never both buy the
-- last one. Returns the new order number.
create function public.place_order(
  p_item_id uuid,
  p_quantity integer,
  p_customer_name text,
  p_meet_spot text
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_price integer;
  v_order_id bigint;
begin
  p_customer_name := btrim(coalesce(p_customer_name, ''));
  p_meet_spot := btrim(coalesce(p_meet_spot, ''));

  if p_quantity is null or p_quantity < 1 or p_quantity > 20 then
    raise exception 'Please pick a quantity between 1 and 20.';
  end if;
  if char_length(p_customer_name) not between 1 and 60 then
    raise exception 'Please enter your name (60 characters max).';
  end if;
  if char_length(p_meet_spot) not between 1 and 120 then
    raise exception 'Please say where and when to meet (120 characters max).';
  end if;

  update public.items
     set stock = stock - p_quantity
   where id = p_item_id
     and stock >= p_quantity
  returning name, price_cents into v_name, v_price;

  if not found then
    raise exception 'Sorry, there aren''t enough left for that order.';
  end if;

  insert into public.orders (item_id, item_name, price_cents, quantity, customer_name, meet_spot)
  values (p_item_id, v_name, v_price, p_quantity, p_customer_name, p_meet_spot)
  returning id into v_order_id;

  return v_order_id;
end;
$$;

revoke execute on function public.place_order(uuid, integer, text, text) from public;
grant execute on function public.place_order(uuid, integer, text, text) to anon, authenticated;

-- ─── Photo storage ─────────────────────────────────────────────────────────
-- A public bucket: anyone can view photos, only admins can upload or delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-photos', 'item-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Admins can see photo files"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'item-photos' and public.is_admin());

create policy "Admins can upload photos"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'item-photos' and public.is_admin());

create policy "Admins can replace photos"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'item-photos' and public.is_admin());

create policy "Admins can delete photos"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'item-photos' and public.is_admin());
