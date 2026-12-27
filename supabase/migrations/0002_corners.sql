-- Each box chooses its own corners. Square by default.
alter table cells
  add column corner text not null default 'square'
  check (corner in ('square', 'soft', 'round'));
