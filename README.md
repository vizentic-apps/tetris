# CyberLast

Tender & cyber legal compliance platform: turns tender documents into a traceable compliance matrix, links requirements to laws and standards, scores them deterministically, and tracks risks, clarifications, evidence and remediation.

Built on a **local copy** of the existing Supabase database (regulatory library, legal texts, tenders). The online Supabase project is only ever read, once, by `pg_dump`.

## Features

| Area | What it does |
|---|---|
| Dashboard | KPIs, tender pipeline (kanban by status), compliance alignment by area per tender, top risks, deadlines, overdue CAPA |
| Tenders | Create tenders, status workflow, Go / No-Go / Review decision, CSV export of the matrix (Excel-ready) |
| Compliance matrix | Requirement, source doc/page/section, type, topic classes, legal/normative basis, assessment; filter, assess, add gaps, actions and clarification questions |
| Document upload | PDF / DOCX / TXT. Requirements extracted with page references by Claude (if `ANTHROPIC_API_KEY` is set, with a check that each citation exists in the source) or by multilingual rules (shall/must/doit/obligatoire/muss/moet…) |
| Document review | Full text with obligation, advisory and vague terms highlighted, plus term counts |
| Regulatory library | Instruments by region/country/domain/binding level, verification status, source documents, relations, citing requirements |
| Legal text search | Full-text search across all fetched legal passages (`search_text`) |
| Country coverage | Which legal building blocks exist per country (`country_coverage` view) |
| Remediation | Tender actions across all tenders + organisation CAPA with overdue flags |
| Regulatory alerts | Detected instrument changes and the tenders they affect |
| Audit trail | Every user action (`ta_audit_log`) and database trigger log (`audit_log`) |

### Scoring rules (`lib/scoring.js`)
- Compliant = 1, partial = 0.5, non-compliant = 0, weighted must/should/could = 3/2/1.
- *Not assessed* and *to clarify* are **excluded** from the score and shown as coverage; never counted as compliant.
- Any mandatory requirement assessed non-compliant ⇒ **NO-GO**, whatever the score. Open items ⇒ **REVIEW**.
- AI never sets an assessment: extracted requirements always start as *Not assessed*.

## Stack
Next.js 16 (App Router, server components and server actions, plain JS/CSS) · PostgreSQL 17 + pgvector · Docker Compose.

## Run

```bash
cp .env.example .env    # fill in the values
docker compose up -d --build
```

Services:
- `db`: local Postgres with pgvector (`db/init` recreates the Supabase `extensions` schema and roles the dump refers to).
- `clone`: one-shot. If the local DB is empty, `pg_dump --schema=public` from `SUPABASE_DB_URL` and restore locally. If the DB already holds data it does nothing, so local changes are never overwritten. One `schema "public" already exists` message during restore is expected.
- `app`: the web app on port 3000. Applies `db/app.sql` (idempotent, local-only additions) on start and creates the admin user from `ADMIN_USERNAME` / `ADMIN_PASSWORD` on first login.

Use the Supabase **Session pooler** connection string (IPv4); Docker networks usually have no IPv6, so the direct `db.<ref>.supabase.co` host won't resolve.

To re-clone from scratch (discards local changes): `docker compose down -v && docker compose up -d`.

### Deploy on Dokploy
Create a **Compose** service from this repository (`docker-compose.yml`), set the variables from `.env.example` in *Environment*, deploy, then add a domain on service `app`, port `3000`. Set `COOKIE_SECURE=true` once HTTPS is on.

### Local development
```bash
npm install
# dev DB with mock data (clearly labelled MOCK): db/init/01-supabase-compat.sql, db/dev-schema.sql, db/dev-seed.sql
DATABASE_URL=postgres://... ADMIN_USERNAME=admin ADMIN_PASSWORD=... npm run dev
npm test   # scoring and extraction unit tests
```

## Known limitations
- Files in the Supabase storage bucket (`texts`, ~1 GB of source PDFs) are not copied; the extracted text is (`documents.full_text`, `chunks`).
- Search is keyword full-text. The 384-dim embeddings are copied, but there is no local embedding model to vectorise a query yet.
- Scheduled ingestion jobs (pg_cron / pg_net) stay on Supabase and are not reproduced locally.
- Scanned PDFs need OCR before upload.
