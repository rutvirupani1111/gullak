select set_config('app.bypass', 'on', true);

-- Any event outside the monthly partitions lands here, so a month nobody created can never stop
-- plays, scans or stamps. The daily cron runs as the app role, which may not create tables.
create table if not exists events_default partition of events default;

-- The small prize that never runs out is logged as its own kind, so "Jeete" counts real prizes only.
alter table events drop constraint if exists events_kind_check;
alter table events add constraint events_kind_check
  check (kind in ('scan','open','play','win','consolation','redeem','undo','opt_in'));
alter table shop_hourly_stats add column if not exists consolations int not null default 0;

-- Left behind by shops that were already removed: their events, and phones that nothing points to any more.
delete from events e where not exists (select 1 from shops s where s.id = e.shop_id);
delete from devices d
 where d.merged_into is null
   and not exists (select 1 from visits v where v.device_id = d.id)
   and not exists (select 1 from customers c where c.device_id = d.id)
   and not exists (select 1 from plays p where p.device_id = d.id)
   and not exists (select 1 from coupons co where co.device_id = d.id)
   and not exists (select 1 from gift_slips g where g.from_device = d.id or g.saved_by_device = d.id)
   and not exists (select 1 from device_transfers t where t.from_device = d.id or t.claimed_by = d.id)
   and not exists (select 1 from devices m where m.merged_into = d.id);
