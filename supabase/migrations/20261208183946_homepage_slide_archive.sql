-- Nullable with no default: existing slides keep their current visibility and schedule.
alter table public.homepage_slides
  add column archived_at timestamptz,
  add constraint homepage_slides_archived_disabled check (archived_at is null or not enabled);
