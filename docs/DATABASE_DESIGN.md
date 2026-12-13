# GlobalCart Database Design

PostgreSQL (deployed on Neon Serverless Postgres, Supabase, Render Postgres, or local PostgreSQL) is the primary database.

> **Migration Note**: GlobalCart primarily used **CockroachDB Cloud** during initial development and was migrated to standard **PostgreSQL** after the CockroachDB subscription ended. All schemas, relationships, constraints, indexes, and migrations (`0001_init`) were converted to standard PostgreSQL types without altering any application features.
