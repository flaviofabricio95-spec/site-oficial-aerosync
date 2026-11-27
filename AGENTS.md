# Architecture

- Keep blog data in Cloud tables with RLS and server-side role checks; expose published data only through the safe public projection, never private review fields.
- Use auth users without a profiles table; article bylines are editorial fields rather than account profiles.
- Store article images in a private bucket with publication-aware read policies so unpublishing immediately removes anonymous access.
- Derive due scheduled publication from publication timestamps in queries and RLS to avoid recurring jobs.
- Keep blog public routes SSR-enabled and editorial routes under the managed authentication layout.
- Fetch a fresh article before mounting its editor and use revision-checked atomic saves; background refetches must not reset unsaved content.
