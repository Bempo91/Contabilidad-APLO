/* SERVIDOR (Supabase): el código que el usuario pega UNA vez en «SQL Editor» de su proyecto de Supabase (botón
   «📋 Copiar el código para Supabase» en ⚙️ Ajustes). Se puede volver a ejecutar sin problema (cuando una revisión
   lo cambie). Crea:
   - miembros: una fila por persona (se crea sola al registrarse; la primera persona es la administradora). admin = lo
     ve y lo cambia todo y da acceso a los demás; ve / edita = secciones que puede ver / cambiar ('almaraz', 'trillo'…).
   - datos: una fila por sección con todos sus datos (lo mismo que S en el navegador), su versión y quién la cambió.
     Se guarda con guardar(sección, datos, versión que tenía): si otra persona guardó antes, da «conflicto».
   - historial: copias anteriores de cada sección (como mucho una cada media hora; se guardan las 100 últimas).
   - el almacén «facturas» (privado): los PDF, en una carpeta por sección («trillo/…»; las actas firmadas, en «trillo/actas/…»).
   - guardar_parte(sección, 'actas' | 'socios', valor, versión): la secretaría cambia solo las actas o el censo
     (en miembros.edita, «trillo:actas», «trillo:socios»).
   Los permisos los comprueba el servidor (Row Level Security), no la app. */
const AP_SRV_SQL=`-- Contabilidad APLO · base de datos en Supabase
-- Pega todo este código en «SQL Editor» y pulsa «Run». Se puede volver a ejecutar sin problema.

create table if not exists public.miembros(
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  nombre text not null default '',
  admin boolean not null default false,
  ve text[] not null default '{}',
  edita text[] not null default '{}',
  alta timestamptz not null default now()
);
create table if not exists public.datos(
  seccion text primary key,
  datos jsonb not null default '{}'::jsonb,
  version integer not null default 0,
  cambiado timestamptz not null default now(),
  por text not null default ''
);
create table if not exists public.historial(
  id bigserial primary key,
  seccion text not null,
  version integer not null,
  datos jsonb not null,
  por text not null default '',
  cambiado timestamptz not null,
  guardado timestamptz not null default now()
);
create index if not exists historial_seccion on public.historial(seccion, id desc);

alter table public.miembros enable row level security;
alter table public.datos enable row level security;
alter table public.historial enable row level security;

-- ¿Es administrador quien pregunta? ¿Puede ver (o cambiar) esta sección?
create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $f$
  select coalesce((select m.admin from public.miembros m where m.id = auth.uid()), false)
$f$;
create or replace function public.puede(p_sec text, p_escribir boolean) returns boolean
language sql stable security definer set search_path = public as $f$
  select exists(select 1 from public.miembros m where m.id = auth.uid()
    and (m.admin or p_sec = any(m.edita) or (not p_escribir and p_sec = any(m.ve))))
$f$;

-- La secretaría cambia solo partes de una sección: «almaraz:actas» (las actas) y «almaraz:socios» (el censo) en edita
create or replace function public.puede_parte(p_sec text, p_parte text) returns boolean
language sql stable security definer set search_path = public as $f$
  select public.puede(p_sec, true) or exists(select 1 from public.miembros m where m.id = auth.uid()
    and (p_sec || ':' || p_parte) = any(m.edita))
$f$;
-- (la secretaría de la revisión 15 pasa a «Secretaría general»: actas y censo de las dos secciones)
update public.miembros set edita = array['almaraz:actas','almaraz:socios','trillo:actas','trillo:socios'] where edita = array['actas','afiliados'];

-- Cada persona que se registra queda «sin acceso» hasta que el administrador se lo da (la primera, administradora)
create or replace function public.nuevo_miembro() returns trigger
language plpgsql security definer set search_path = public as $f$
begin
  insert into public.miembros(id, email, admin, alta)
  values (new.id, coalesce(new.email, ''), not exists(select 1 from public.miembros), coalesce(new.created_at, now()))
  on conflict (id) do nothing;
  return new;
end
$f$;
drop trigger if exists aplo_nuevo_miembro on auth.users;
create trigger aplo_nuevo_miembro after insert on auth.users for each row execute function public.nuevo_miembro();
-- (si alguien se registró antes de pegar este código)
insert into public.miembros(id, email, alta) select u.id, coalesce(u.email, ''), u.created_at from auth.users u on conflict (id) do nothing;
update public.miembros set admin = true
  where id = (select id from public.miembros order by alta limit 1) and not exists(select 1 from public.miembros where admin);

-- Guardar una sección: solo si nadie la ha cambiado desde la versión que tenía quien guarda
create or replace function public.guardar(p_sec text, p_datos jsonb, p_version integer) returns integer
language plpgsql security invoker set search_path = public as $f$
declare v integer; quien text;
begin
  if not public.puede(p_sec, true) then
    raise exception 'sin permiso para cambiar %', p_sec using errcode = '42501';
  end if;
  select coalesce(nullif(m.nombre, ''), m.email) into quien from public.miembros m where m.id = auth.uid();
  insert into public.datos as d(seccion, datos, version, cambiado, por)
  values (p_sec, p_datos, 1, now(), coalesce(quien, ''))
  on conflict (seccion) do update set datos = excluded.datos, version = d.version + 1, cambiado = now(), por = excluded.por
    where d.version = p_version
  returning d.version into v;
  if v is null then raise exception 'conflicto'; end if;
  return v;
end
$f$;

-- Guardar solo una parte (actas o censo) de una sección, también con su versión
create or replace function public.guardar_parte(p_sec text, p_parte text, p_valor jsonb, p_version integer) returns integer
language plpgsql security definer set search_path = public as $f$
declare v integer; quien text;
begin
  if p_parte not in ('actas', 'socios') then raise exception 'parte desconocida: %', p_parte using errcode = '22023'; end if;
  if not public.puede_parte(p_sec, p_parte) then
    raise exception 'sin permiso para cambiar % de %', p_parte, p_sec using errcode = '42501';
  end if;
  select coalesce(nullif(m.nombre, ''), m.email) into quien from public.miembros m where m.id = auth.uid();
  update public.datos d set datos = jsonb_set(d.datos, array[p_parte], p_valor, true), version = d.version + 1, cambiado = now(), por = coalesce(quien, '')
    where d.seccion = p_sec and d.version = p_version
    returning d.version into v;
  if v is null then
    if not exists(select 1 from public.datos d where d.seccion = p_sec) then
      raise exception 'La sección % aún no tiene datos en el servidor: que su tesorería entre una vez', p_sec using errcode = 'P0002';
    end if;
    raise exception 'conflicto';
  end if;
  return v;
end
$f$;

-- Copia de la versión anterior (como mucho una cada media hora; se guardan las 100 últimas de cada sección)
create or replace function public.datos_historial() returns trigger
language plpgsql security definer set search_path = public as $f$
begin
  if not exists(select 1 from public.historial h where h.seccion = old.seccion and h.guardado > now() - interval '30 minutes') then
    insert into public.historial(seccion, version, datos, por, cambiado) values (old.seccion, old.version, old.datos, old.por, old.cambiado);
    delete from public.historial h where h.seccion = old.seccion
      and h.id not in (select h2.id from public.historial h2 where h2.seccion = old.seccion order by h2.id desc limit 100);
  end if;
  return new;
end
$f$;
drop trigger if exists aplo_historial on public.datos;
create trigger aplo_historial before update on public.datos for each row
  when (old.datos is distinct from new.datos) execute function public.datos_historial();

-- Quién puede ver y cambiar qué
drop policy if exists aplo_miembros_ver on public.miembros;
create policy aplo_miembros_ver on public.miembros for select to authenticated using (id = auth.uid() or public.es_admin());
drop policy if exists aplo_miembros_cambiar on public.miembros;
create policy aplo_miembros_cambiar on public.miembros for update to authenticated using (public.es_admin()) with check (public.es_admin());
drop policy if exists aplo_datos_ver on public.datos;
create policy aplo_datos_ver on public.datos for select to authenticated using (public.puede(seccion, false));
drop policy if exists aplo_datos_crear on public.datos;
create policy aplo_datos_crear on public.datos for insert to authenticated with check (public.puede(seccion, true));
drop policy if exists aplo_datos_cambiar on public.datos;
create policy aplo_datos_cambiar on public.datos for update to authenticated using (public.puede(seccion, true)) with check (public.puede(seccion, true));
drop policy if exists aplo_historial_ver on public.historial;
create policy aplo_historial_ver on public.historial for select to authenticated using (public.es_admin());

revoke all on public.miembros, public.datos, public.historial from anon;
grant usage on schema public to authenticated;
grant select, update on public.miembros to authenticated;
grant select, insert, update on public.datos to authenticated;
grant select on public.historial to authenticated;
revoke all on function public.guardar(text, jsonb, integer) from public, anon;
grant execute on function public.guardar(text, jsonb, integer) to authenticated;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.puede(text, boolean) to authenticated;
revoke all on function public.guardar_parte(text, text, jsonb, integer) from public, anon;
grant execute on function public.guardar_parte(text, text, jsonb, integer) to authenticated;
grant execute on function public.puede_parte(text, text) to authenticated;

-- Facturas: almacén privado, una carpeta por sección
insert into storage.buckets(id, name, public) values ('facturas', 'facturas', false) on conflict (id) do nothing;
drop policy if exists aplo_facturas_ver on storage.objects;
create policy aplo_facturas_ver on storage.objects for select to authenticated
  using (bucket_id = 'facturas' and public.puede((storage.foldername(name))[1], false));
-- (las actas firmadas van en «sección/actas/…»: también las sube la secretaría)
drop policy if exists aplo_facturas_subir on storage.objects;
create policy aplo_facturas_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'facturas' and (public.puede((storage.foldername(name))[1], true)
    or ((storage.foldername(name))[2] = 'actas' and public.puede_parte((storage.foldername(name))[1], 'actas'))));
drop policy if exists aplo_facturas_cambiar on storage.objects;
create policy aplo_facturas_cambiar on storage.objects for update to authenticated
  using (bucket_id = 'facturas' and (public.puede((storage.foldername(name))[1], true)
    or ((storage.foldername(name))[2] = 'actas' and public.puede_parte((storage.foldername(name))[1], 'actas'))))
  with check (bucket_id = 'facturas' and (public.puede((storage.foldername(name))[1], true)
    or ((storage.foldername(name))[2] = 'actas' and public.puede_parte((storage.foldername(name))[1], 'actas'))));
`;
