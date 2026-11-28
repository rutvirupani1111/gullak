-- A prize jar never holds more than it was filled with, and a jar that never runs out has no count at all.
alter table prizes add constraint prizes_remaining_within_total
  check (remaining is null or (total_stock is not null and remaining <= total_stock));

-- Staff PIN failures now slow down only the phone and network that typed them (rate_buckets keys
-- "pinfail:..."), so no shop-wide lock is left standing from the old rule.
update staff set failed_count = 0, locked_until = null where failed_count > 0 or locked_until is not null;

-- Rate-limit keys now hold an HMAC of the address, never the address. Drop any key written the old way.
delete from rate_buckets
 where key ~ '^(demo|login|recover|signup|pin):'
   and key !~ '^(demo|login|recover|signup|pin|scan):[A-Za-z0-9_-]{22}$';
