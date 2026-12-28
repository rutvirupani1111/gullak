-- An optional prize name in Devanagari for Hindi mode. Prizes without one keep showing label_hi.
alter table prizes add column if not exists label_deva text;
alter table prizes drop constraint if exists prizes_label_deva_len;
alter table prizes add constraint prizes_label_deva_len check (label_deva is null or char_length(label_deva) between 1 and 40);
