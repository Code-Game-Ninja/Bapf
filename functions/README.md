# Archived Firebase Functions

This workspace is retained only as historical reference.

The active runtime logic previously handled by Firebase Cloud Functions has been replaced by Supabase database triggers and scheduled jobs defined in:

- `supabase/migrations/001_initial_schema.sql`

Replaced areas include:

- policy commission creation
- commission cancellation on policy cancellation
- audit-log-driven notifications
- overdue premium marking
- expired policy marking
- renewal reminder generation
- attendance auto-marking and notification cleanup
- weekly aggregation
- monthly reporting

This package is intentionally not deployable anymore. Do not add new logic here.
Use Supabase migrations or application routes/services for new server-side behavior.
