-- Demo salon: slug "demo", 3 chairs, staff PIN 123456, Neon Night theme.
-- Safe to run more than once.

insert into public.salons (slug, name, address, is_demo, theme)
values ('demo', 'Demo Salon', 'Main Boulevard, Lahore', true, '{"preset": "neon-night"}'::jsonb)
on conflict (slug) do nothing;

-- bcrypt hash of "123456"
insert into public.salon_secrets (salon_id, staff_pin_hash)
select id, '$2b$10$ypPZ4351a26DfzcKiRZNdeeicWk8xeWb5fqsL623zuK9p/Ez7.lbO'
from public.salons where slug = 'demo'
on conflict (salon_id) do update set staff_pin_hash = excluded.staff_pin_hash;

insert into public.chairs (salon_id, label, sort_order)
select s.id, v.label, v.sort_order
from public.salons s
cross join (values ('Chair 1', 1), ('Chair 2', 2), ('Chair 3', 3)) as v (label, sort_order)
where s.slug = 'demo'
  and not exists (select 1 from public.chairs c where c.salon_id = s.id);
