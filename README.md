# sorted — AI-Powered Productivity & Focus Workspace

> **Chaos in. Everything sorted.**  
> A production-minded, full-stack SaaS productivity workspace that transforms natural-language goals into structured, prioritized action items using **Google Gemini**, **FastAPI**, **PostgreSQL**, **React**, **Tailwind CSS**, **Docker**, and **Nginx**.

![Python](https://img.shields.io/badge/Python-3.12%2B-3776AB?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-Reverse_Proxy-009639?style=flat-square&logo=nginx&logoColor=white)

---

## Why This Project Exists

Most AI tutorials wrap an LLM in a basic chat box with no data validation, no persistence, and no user boundaries. **sorted** is architected like a real multi-user SaaS application:

- **AI as a structured planner, never the database owner:** Gemini converts natural language into strict JSON validated by **Pydantic** before any business logic runs.
- **Human-in-the-loop safety:** Proposed creations, edits, and deletions always return to the UI for user review and confirmation (`POST /api/v1/ai/confirm`) before touching PostgreSQL.
- **Zero hallucinated IDs or cross-user leaks:** Every query and AI action is scoped to `current_user.id`, and any unrecognized or unowned `task_id` returned by the model is stripped by the orchestrator.
- **Provider-agnostic AI layer:** An abstract `AIProvider` interface (`backend/app/ai/base.py`) decouples routes and business logic from Gemini so additional LLM providers can be swapped in cleanly.

---

## Key Features

### Authentication & Multi-User Isolation
- Account registration and login with **Argon2id** password hashing (`pwdlib`) and **HS256 JWT** Bearer authentication (`PyJWT`).
- Strict row-level authorization on every task, dashboard metric, and AI conversation (`404` returned on unauthorized cross-user access to avoid leaking resource IDs).

### Focus Overview Dashboard
- Bento-style SaaS analytics powered by real-time PostgreSQL aggregations:
  - Total, pending, in-progress, completed, overdue, and high-priority counts.
  - Workload mix visualization and priority distribution bars.
  - Interactive 7-day schedule pulse and dot-matrix focus score.
  - Upcoming deadlines (with one-click completion) and recent activity feed.

### Workspace (Full CRUD & Search)
- Create, edit, complete (with automatic `completed_at` timestamp tracking), and delete items.
- Case-insensitive search across titles/notes, status & priority filtering, overdue-only filtering, and smart priority sorting (`high > medium > low`).

### Sorted AI Assistant
- Natural-language extraction of multiple tasks, suggested priorities, and timezone-aware deadlines.
- Project/goal breakdown into actionable subtasks.
- Real database-grounded queries (*"Show all my pending tasks"*, *"Which tasks should I complete first?"*).
- Interactive review cards where users can edit titles, priorities, or deadlines—or cancel destructive deletions—before confirming.
- Persistent per-user conversation threads stored in PostgreSQL (`conversations` + `chat_messages` with `JSONB` payloads).

---

## System Architecture

```text
                        ┌───────────────────────────────┐
                        │     Browser (Client SPA)      │
                        │   React + Vite + Tailwind     │
                        └───────────────┬───────────────┘
                                        │ HTTP (:80)
                                        ▼
                        ┌───────────────────────────────┐
                        │    Nginx Reverse Proxy (:80)  │
                        │  • Rate limiting (API/Auth/AI)│
                        │  • Security headers & gzip    │
                        └───────┬───────────────┬───────┘
                                │               │
                / (SPA static)  │               │  /api/*, /health, /ready
                                ▼               ▼
        ┌───────────────────────────┐   ┌───────────────────────────────┐
        │  Frontend Container (:8080)│  │   FastAPI Backend (:8000)     │
        │  nginx-unprivileged       │   │  • Non-root appuser           │
        │  Multi-stage Vite build   │   │  • Structured JSON logging    │
        └───────────────────────────┘   │  • Alembic auto-migration     │
                                        └───┬───────────────────────┬───┘
                                            │                       │
                            SQLAlchemy ORM  │                       │ Structured JSON
                            (user_id scoped)│                       │ + Pydantic checks
                                            ▼                       ▼
                            ┌───────────────────────┐   ┌───────────────────────┐
                            │   PostgreSQL 16 (:5432)│  │   Google Gemini API   │
                            │   Volume: postgres_data│  │  (gemini-3.1-flash-lite)
                            └───────────────────────┘   └───────────────────────┘
```

### AI Safety Pipeline

```text
User Prompt ──▶ Orchestrator loads ONLY current_user's tasks & chat history
                    │
                    ▼
             AIProvider (Gemini) returns structured JSON
                    │
                    ▼
          Pydantic validates AIStructuredPlan (502 if invalid)
                    │
                    ▼
       Ownership Guard strips unowned/hallucinated task_ids
                    │
          ┌─────────┴──────────┐
          ▼                    ▼
     Read Intents         Write / Delete Intents
  (list / prioritize)     (requires_confirmation = true)
          │                    │
          ▼                    ▼
  Query real DB tasks    Render AIProposalCard in UI
                               │ (User edits & clicks Confirm)
                               ▼
                     POST /api/v1/ai/confirm ──▶ task_service.py ──▶ PostgreSQL
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite, JavaScript, Tailwind CSS, Axios, React Router, Lucide Icons |
| **Backend** | Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic |
| **AI** | Google GenAI SDK (`google-genai`), Structured JSON Outputs, Provider Abstraction |
| **Auth & Security** | Argon2id (`pwdlib`), JWT (`PyJWT`), CORS allowlist, Nginx rate limiting |
| **Database** | PostgreSQL 16 (with `JSONB`, composite indexes, cascade foreign keys) |
| **Infrastructure** | Docker, Docker Compose, Multi-stage builds, Non-root containers, Nginx |
| **Testing** | Pytest, FastAPI `TestClient` (`httpx`), Isolated SQLite test fixtures |

---

## Project Structure

```text
sorted/
├── .env.example                    # Environment variable template (safe to commit)
├── .gitignore
├── docker-compose.yml              # Orchestrates db, backend, frontend, and nginx
├── nginx/
│   └── default.conf                # Reverse proxy, rate limiting, security headers
├── backend/
│   ├── Dockerfile                  # Non-root Python 3.12 container + healthcheck
│   ├── entrypoint.sh               # Runs `alembic upgrade head` then Uvicorn
│   ├── requirements.txt            # Production Python dependencies
│   ├── requirements-dev.txt        # Test dependencies (pytest, httpx)
│   ├── alembic/                    # Versioned database migrations
│   ├── app/
│   │   ├── main.py                 # FastAPI app, CORS, logging middleware, routers
│   │   ├── config.py               # Pydantic-validated environment settings
│   │   ├── database.py             # SQLAlchemy engine, sessions, DB health check
│   │   ├── models/                 # User, Task, Conversation, ChatMessage ORM models
│   │   ├── schemas/                # Request/response & AIStructuredPlan schemas
│   │   ├── routes/                 # health, auth, tasks, dashboard, ai endpoints
│   │   ├── services/               # Auth, Task CRUD, Dashboard aggregation logic
│   │   ├── ai/                     # AIProvider base, GeminiProvider, prompts, orchestrator
│   │   ├── middleware/             # Request ID & latency JSON logging middleware
│   │   └── utils/                  # Argon2/JWT security, dependencies, JSON logger
│   └── tests/                      # Automated unit & integration test suite (17 tests)
└── frontend/
    ├── Dockerfile                  # Multi-stage Node 22 build -> nginx-unprivileged
    ├── nginx.conf                  # SPA routing & static asset caching
    ├── package.json
    └── src/
        ├── components/             # BrandLogo, SortedBackground, AuthShell, TaskModal, AIProposalCard
        ├── context/                # AuthContext (JWT restoration & session handling)
        ├── hooks/                  # useTasks filter/mutation hook
        ├── layouts/                # Responsive dark sidebar & top header (AppLayout)
        ├── pages/                  # Login, Register, Dashboard, Workspace, Sorted AI, Profile
        ├── services/               # Axios client & domain API services
        └── utils/                  # Date formatting & API error parsing
```

---

## API Reference

Interactive Swagger documentation is available at `http://localhost/docs` when running locally.

| Group | Method & Path | Description |
|---|---|---|
| **Health** | `GET /health` | Liveness probe (API process status) |
| **Health** | `GET /ready` | Readiness probe (verifies PostgreSQL connectivity) |
| **Auth** | `POST /api/v1/auth/register` | Create user account (Argon2 hashed password) |
| **Auth** | `POST /api/v1/auth/login` | Authenticate & receive Bearer JWT |
| **Auth** | `GET /api/v1/auth/me` | Get authenticated user profile |
| **Auth** | `POST /api/v1/auth/logout` | Acknowledge session sign-out |
| **Tasks** | `POST /api/v1/tasks` | Create a new item |
| **Tasks** | `GET /api/v1/tasks` | Search, filter (`status`, `priority`, `overdue_only`), sort & paginate |
| **Tasks** | `GET /api/v1/tasks/{id}` | Retrieve single owned item |
| **Tasks** | `PATCH /api/v1/tasks/{id}` | Partially update owned item |
| **Tasks** | `POST /api/v1/tasks/{id}/complete` | Mark item completed & record `completed_at` |
| **Tasks** | `DELETE /api/v1/tasks/{id}` | Delete owned item (`204 No Content`) |
| **Dashboard** | `GET /api/v1/dashboard/summary` | Aggregated counts, upcoming deadlines & recent activity |
| **AI** | `POST /api/v1/ai/chat` | Parse natural language into structured plan (no unconfirmed writes) |
| **AI** | `POST /api/v1/ai/confirm` | Execute user-approved creations, updates, or deletions |
| **AI** | `GET /api/v1/ai/conversations` | List user's saved AI conversations |
| **AI** | `GET /api/v1/ai/conversations/{id}` | Fetch conversation message history |

---

## Getting Started

### Prerequisites
- **Docker Desktop** (for containerized full-stack setup)
- **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)
- *(Optional for non-Docker local dev)* Python 3.11+ and Node.js 20+

### Option 1: Run Full Stack with Docker Compose (Recommended)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Tirth-244/sorted.git
   cd sorted
   ```
2. **Create your environment file:**
   ```bash
   cp .env.example .env
   ```
   Update `.env` with:
   - A strong `JWT_SECRET_KEY` (e.g., `openssl rand -hex 32`)
   - Your `GEMINI_API_KEY`
3. **Build and launch all 4 containers (`db`, `backend`, `frontend`, `nginx`):**
   ```bash
   docker compose up -d --build
   ```
4. **Verify container health:**
   ```bash
   docker compose ps
   ```
5. **Open the app:**
   - **Web App:** `http://localhost`
   - **Health / Readiness:** `http://localhost/health` and `http://localhost/ready`
   - **API Docs:** `http://localhost/docs`

### Option 2: Run Locally Without Full Docker (Dev Mode)

1. **Start PostgreSQL:**
   ```bash
   docker compose up -d db
   ```
2. **Start the FastAPI backend (`backend/`):**
   ```bash
   cd backend
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   alembic upgrade head
   uvicorn app.main:app --reload
   ```
3. **Start the React frontend (`frontend/`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173` (Vite proxies `/api` requests to `http://127.0.0.1:8000`).

---

## Environment Variables

| Variable | Description | Default / Example |
|---|---|---|
| `APP_NAME` | Application title | `AI Task Assistant` |
| `ENVIRONMENT` | Runtime mode (`development`, `production`) | `development` |
| `DEBUG` | Debug flag (`true`/`false`) | `true` |
| `LOG_LEVEL` | Structured JSON log level | `INFO` |
| `POSTGRES_USER` | PostgreSQL username | `postgres` |
| `POSTGRES_PASSWORD` | PostgreSQL password | `postgres` |
| `POSTGRES_DB` | PostgreSQL database name | `ai_task_assistant` |
| `POSTGRES_PORT` | Host port mapped for local dev | `5432` |
| `DATABASE_URL` | SQLAlchemy URL (Compose overrides host to `db`) | `postgresql+psycopg://postgres:postgres@localhost:5432/ai_task_assistant` |
| `CORS_ORIGINS` | Comma-separated allowed origins (no `*` in prod) | `http://localhost,http://localhost:5173` |
| `JWT_SECRET_KEY` | Signing secret (minimum 32 characters) | `openssl rand -hex 32` |
| `JWT_ALGORITHM` | JWT algorithm | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Token lifetime (minutes) | `60` |
| `GEMINI_API_KEY` | Google Gemini API key (backend-only) | `AIza...` |
| `GEMINI_MODEL` | Gemini model identifier | `gemini-3.1-flash-lite` |
| `AI_TIMEOUT_SECONDS` | Upstream AI request timeout | `45` |
| `AI_MAX_OUTPUT_TOKENS` | Output token cap per AI turn | `1024` |
| `NGINX_PORT` | Public host port for Nginx | `80` |

---

## Testing & Quality

### Backend Test Suite (`17` Tests)
Uses isolated in-memory SQLite (`PRAGMA foreign_keys=ON`) and mocked AI providers so tests run deterministically in `< 1s` without touching PostgreSQL or incurring API costs:

```bash
cd backend
pip install -r requirements-dev.txt
pytest -v
```

Coverage includes:
- `/health` & `/ready` dependency checks (`200` and `503`).
- Registration, email normalization, duplicate conflicts (`409`), weak password validation (`422`), JWT login & `/me` protection (`401`).
- Task CRUD, search, filtering, priority sorting, `completed_at` lifecycle, and dashboard summary accuracy.
- **Cross-user isolation** (verifying User B receives `404` on User A's tasks, AI conversations, and confirmation requests).
- **AI safety & error handling** (missing key `503`, malformed JSON `502`, Pydantic mismatch `502`, `MAX_TOKENS` `502`, rate limits `429`, timeouts `504`, confirmation-gating, and hallucinated ID filtering).

### Frontend Production Build Check
```bash
cd frontend
npm run build
```

---

## Database Backup & Restore

- **Backup PostgreSQL volume to SQL file:**
  ```bash
  docker compose exec -T db pg_dump -U postgres ai_task_assistant > backup_$(date +%Y%m%d_%H%M%S).sql
  ```
- **Restore from SQL backup:**
  ```bash
  cat backup_file.sql | docker compose exec -T db psql -U postgres -d ai_task_assistant
  ```

---

## Production Readiness & DevOps Roadmap

Running smoothly in Docker Compose locally does **not** make an application production-ready. Before deploying to a live cloud environment, these operational controls are required:

- [x] **Phase 1 — Local Engineering & Containerization:** Git hygiene, unit/integration tests, multi-stage non-root Dockerfiles, Nginx reverse proxy with rate limits, persistent volume.
- [ ] **Phase 2 — Cloud Deployment (AWS EC2 + HTTPS):** Provision EC2, configure DNS, terminate TLS/HTTPS (Let's Encrypt / ALB), lock down security groups (only 80/443 public; never expose 5432), and replace `.env` with AWS Secrets Manager / SSM.
- [ ] **Phase 3 — CI/CD Automation (GitHub Actions):** Run `pytest` and `npm run build` on every PR, scan dependencies/images (`pip-audit`, `npm audit`, `trivy`), and automate deployments.
- [ ] **Phase 4 — Observability:** Add Prometheus metrics, Grafana dashboards, alerting, and centralized log shipping.
- [ ] **Phase 5 — Reliability & Scale:** Automated off-host S3 backups / Amazon RDS Multi-AZ, load testing, and Kubernetes manifests (`Ingress`, `ConfigMaps`, `Secrets`, horizontal scaling).
