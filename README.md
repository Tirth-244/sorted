# sorted — AI Productivity & Focus Workspace

An AI-powered SaaS productivity application built with **React, Vite, Tailwind CSS, FastAPI, PostgreSQL, Google Gemini, Docker, and Nginx**.

## Architecture Overview

```text
Browser (http://localhost)
   |
   v
Nginx Reverse Proxy (:80)  [rate limiting, gzip, security headers]
   ├── /            --> Frontend Container (React + Vite static build via non-root Nginx :8080)
   └── /api, /health, /ready --> Backend Container (FastAPI + Alembic via non-root Python :8000)
                                    ├── PostgreSQL Container (:5432, persistent volume postgres_data)
                                    └── Google Gemini API (structured JSON + Pydantic validation)
```

- **Routes (`backend/app/routes/`)**: HTTP endpoints, JWT auth checks, status codes.
- **Services (`backend/app/services/`)**: Business logic and strict `user_id`-scoped database operations.
- **AI Layer (`backend/app/ai/`)**: Provider-abstracted `AIProvider` (`GeminiProvider`), Pydantic `AIStructuredPlan` validation, hallucinated-ID guard, and confirmation-gated writes.
- **Database (`backend/app/models/`, `alembic/`)**: PostgreSQL via SQLAlchemy ORM and Alembic versioned migrations.
- **Frontend (`frontend/src/`)**: **sorted** dark-charcoal + lime/lavender Bento UI, interactive Workspace, and Sorted AI chat with review cards.

## Environment Variables

Copy `.env.example` to `.env` before running (never commit `.env`):

```bash
cp .env.example .env
```

| Variable | Description | Example |
|---|---|---|
| `APP_NAME` | Application display name | `AI Task Assistant` |
| `ENVIRONMENT` | Runtime environment (`development`, `production`) | `development` |
| `DEBUG` | Enable debug mode (`true`/`false`) | `true` |
| `LOG_LEVEL` | Structured log verbosity (`INFO`, `DEBUG`) | `INFO` |
| `POSTGRES_USER` | PostgreSQL username | `postgres` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `postgres` |
| `POSTGRES_DB` | PostgreSQL database name | `ai_task_assistant` |
| `POSTGRES_PORT` | Exposed PostgreSQL port locally | `5432` |
| `DATABASE_URL` | SQLAlchemy connection string (local non-Docker dev) | `postgresql+psycopg://postgres:postgres@localhost:5432/ai_task_assistant` |
| `CORS_ORIGINS` | Allowed frontend origins (comma-separated, never `*` in prod) | `http://localhost,http://localhost:5173` |
| `JWT_SECRET_KEY` | Secret key for signing JWTs (32+ chars, `openssl rand -hex 32`) | `replace-with-strong-secret` |
| `JWT_ALGORITHM` | JWT signing algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT lifetime in minutes | `60` |
| `GEMINI_API_KEY` | Google Gemini API key | `your-gemini-api-key-here` |
| `GEMINI_MODEL` | Gemini model name | `gemini-3.1-flash-lite` |
| `AI_TIMEOUT_SECONDS` | Max wait time for Gemini API calls | `45` |
| `AI_MAX_OUTPUT_TOKENS` | Max output tokens per AI response | `1024` |
| `NGINX_PORT` | Host port exposed by Nginx reverse proxy | `80` |

## Option A: Run Full Stack with Docker Compose (Recommended)

1. Ensure `.env` exists with a real `GEMINI_API_KEY` and strong `JWT_SECRET_KEY`.
2. Build and start all 4 containers (`db`, `backend`, `frontend`, `nginx`):
   ```bash
   docker compose up -d --build
   ```
3. Check container health:
   ```bash
   docker compose ps
   ```
4. Access the app:
   - **Web App**: `http://localhost`
   - **Health / Readiness**: `http://localhost/health` and `http://localhost/ready`
   - **API Docs**: `http://localhost/docs`
5. Stop containers (database data persists in the `postgres_data` volume):
   ```bash
   docker compose down
   ```

## Option B: Run Locally Without Full Docker (Dev Mode)

1. Start PostgreSQL only: `docker compose up -d db`
2. Backend (`backend/`):
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   alembic upgrade head
   uvicorn app.main:app --reload
   ```
3. Frontend (`frontend/`):
   ```bash
   npm install
   npm run dev
   ```

## Automated Testing

- **Backend unit & integration tests (`backend/`):**
  ```bash
  pip install -r requirements-dev.txt
  pytest -v
  ```
- **Frontend production build check (`frontend/`):**
  ```bash
  npm run build
  ```

## Database Backup & Restore

- **Create a backup:**
  ```bash
  docker compose exec -T db pg_dump -U postgres ai_task_assistant > backup_$(date +%Y%m%d_%H%M%S).sql
  ```
- **Restore from a backup:**
  ```bash
  cat backup_file.sql | docker compose exec -T db psql -U postgres -d ai_task_assistant
  ```

## Production Readiness Checklist & Remaining Operational Risks

> **Important:** Running cleanly in Docker Compose locally does **not** mean the app is production-ready yet. Before deploying to a live cloud environment (such as AWS EC2), address these remaining items:

1. **HTTPS / TLS Certificates:** Currently Nginx listens on HTTP port `80` only. In production, terminate TLS (HTTPS) using Let's Encrypt (Certbot) or an AWS Application Load Balancer, and redirect HTTP -> HTTPS.
2. **Secret Management:** Local `.env` files should be replaced with AWS Secrets Manager / SSM Parameter Store or encrypted CI/CD secrets in production, with rotated `JWT_SECRET_KEY` and strong `POSTGRES_PASSWORD`.
3. **Database Durability & Managed Backups:** A single Docker volume on one host is a single point of failure. Schedule automated off-host `pg_dump` uploads to S3 (or use Amazon RDS Multi-AZ with automated snapshots) and test restores regularly.
4. **Monitoring & Centralized Logging:** FastAPI emits structured JSON logs to stdout, but Prometheus metrics, Grafana dashboards, alerting, and log aggregation (CloudWatch/Loki) are planned for a later DevOps phase.
5. **Security & Image Scanning:** Run dependency and container vulnerability scans (e.g., `pip-audit`, `npm audit`, `trivy image`) in CI/CD before pushing images, restrict EC2 security groups (only ports 80/443 public; never expose Postgres 5432 publicly), and disable `/docs` in `ENVIRONMENT=production` if desired.
6. **High Availability & Scaling:** Single-instance `docker compose` has no zero-downtime rolling updates or multi-node failover (planned for CI/CD + Kubernetes phases).

## Development Roadmap

- [x] **Phase 1**: Project foundation, PostgreSQL Compose, FastAPI config, logging, `/health` & `/ready`
- [x] **Phase 2**: Database models (`User`, `Task`, `Conversation`, `ChatMessage`), Alembic migrations, Auth (register/login/JWT)
- [x] **Phase 3**: Task CRUD, search/filter, Dashboard summary APIs & user data isolation
- [x] **Phase 4**: AI provider abstraction, Gemini structured JSON, confirmation-gated actions & chat history
- [x] **Phase 5**: Automated backend `pytest` suite (health, auth, CRUD, user isolation, AI validation)
- [x] **Phase 6**: React SaaS UI (**sorted** theme, Bento Dashboard, Workspace CRUD, Profile)
- [x] **Phase 7**: Frontend Sorted AI chat, starter prompts, conversation history & review cards
- [x] **Phase 8**: Full Dockerization (non-root containers, multi-stage frontend, Nginx reverse proxy, rate limiting, healthchecks, production checklist)
