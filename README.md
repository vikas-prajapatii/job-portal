# NoirHire AI (`job-portal`) — Cloud-Native Microservices Platform

NoirHire AI is a full-stack, cloud-native job search, recruitment, and applicant tracking system built on a **Spring Boot / Spring Cloud microservices architecture**, **Apache Kafka** event streaming, **Redis** caching, **PostgreSQL** database-per-service isolation, **Google Gemini AI** cognitive services, and a **React + Vite + Redux Toolkit** frontend.

---

## Table of Contents

- [System Architecture Overview](#system-architecture-overview)
- [Service & Port Catalog](#service--port-catalog)
- [Synchronous vs. Asynchronous Communication](#synchronous-vs-asynchronous-communication)
  - [1. Synchronous Communication Paths](#1-synchronous-communication-paths)
  - [2. Asynchronous Communication Paths](#2-asynchronous-communication-paths)
  - [End-to-End Hybrid Data Flows](#end-to-end-hybrid-data-flows)
- [Infrastructure & Resilience Patterns](#infrastructure--resilience-patterns)
- [AI Capabilities (`job-portal-ai-service`)](#ai-capabilities-job-portal-ai-service)
- [Repository Structure](#repository-structure)
- [Environment Configuration](#environment-configuration)
- [Running the Platform](#running-the-platform)
  - [Option 1: Full Docker Compose Stack](#option-1-full-docker-compose-stack)
  - [Option 2: Local Development (Hybrid Docker Infra + Maven + Vite)](#option-2-local-development-hybrid-docker-infra--maven--vite)
- [API Testing](#api-testing)

---

## System Architecture Overview

All client traffic enters through a single **API Gateway**, which validates JWT tokens (`JJWT`), enforces role-based access rules, propagates trusted user headers (`X-User-Id`, `X-User-Email`, `X-User-Roles`), and routes requests dynamically via **Netflix Eureka** service discovery (`lb://...`). Every core domain owns an isolated **PostgreSQL 16** database, while cross-cutting concerns use **Redis** caching, **Spring `@Async`** background thread pools, and **Apache Kafka** event-driven messaging.

```mermaid
flowchart TB
    Client["React + Vite Frontend (:5173)"] -->|HTTPS / REST + JWT| Gateway["API Gateway (:5000 local / :9000 docker)"]
    Client -->|Image Upload| Cloudinary["Cloudinary CDN"]
    Client <-->|OAuth2 Flow| Gateway

    subgraph ControlPlane["Spring Cloud Infrastructure"]
        Eureka["Service Registry - Eureka (:8761)"]
        Config["Config Server (:8888) <- backend/config-repo"]
    end

    Gateway -.->|Service Discovery| Eureka
    Gateway -->|Circuit Breaker Fallback| Fallback["/fallback (HTTP 503)"]

    %% Synchronous Gateway Routing
    Gateway -->|"/auth/**, /oauth2/**, /login/**, /api/users/**, /api/admin/**"| UserSvc["User Service (:5001 / :9001)"]
    Gateway -->|"/api/companies/**"| CompanySvc["Company Service (:5002 / :9002)"]
    Gateway -->|"/api/jobs/**, /api/job-categories/**, /api/job-skills/**, /api/job-tags/**"| JobSvc["Job Service (:5003 / :9003)"]
    Gateway -->|"/api/resumes/**"| ResumeSvc["Resume Service (:5004 / :9009)"]
    Gateway -->|"/api/applications/**"| AppSvc["Application Service (:5005 / :9004)"]
    Gateway -->|"/api/preferences/**"| PrefSvc["Preference Service (:5006 / :9008)"]
    Gateway -->|"/api/ai/**"| AiSvc["AI Service (:6000 / :9010)"]

    %% Synchronous Feign Calls
    JobSvc -->|OpenFeign Sync| CompanySvc
    AppSvc -->|OpenFeign Sync| JobSvc
    AppSvc -->|OpenFeign Sync| CompanySvc
    AppSvc -->|OpenFeign Sync| ResumeSvc
    AppSvc -->|OpenFeign Sync| UserSvc

    %% Async Executor + Feign Screening
    AppSvc -.->|"@Async('screeningExecutor') -> OpenFeign"| AiSvc
    AiSvc -->|GenAI SDK Sync + Fallback Chain| Gemini["Google Gemini API"]

    %% Async Kafka Event Bus
    AppSvc -.->|"Kafka Producer: application.status.changed, application.note.added"| Kafka["Apache Kafka (:9092)"]
    Kafka -.->|"Kafka Consumer Group: notification-service"| NotifSvc["Notification Service (:5008 / :9005)"]

    %% External Mail & OAuth
    UserSvc -->|OAuth2| GoogleOAuth["Google OAuth2"]
    UserSvc -->|SMTP 587 Sync| Mail["Gmail SMTP"]
    NotifSvc -->|SMTP 587 Async Worker| Mail

    %% Cache & Datastores
    JobSvc <-->|Spring Cache + DB Fallback| Redis["Redis 7 (:6379)"]
    UserSvc --- UserDB[("Postgres: userdb")]
    CompanySvc --- CompanyDB[("Postgres: companydb")]
    JobSvc --- JobDB[("Postgres: jobdb")]
    ResumeSvc --- ResumeDB[("Postgres: resumedb")]
    AppSvc --- AppDB[("Postgres: applicationdb")]
    PrefSvc --- PrefDB[("Postgres: preferencedb")]
```

---

## Service & Port Catalog

> **Port Mapping Note:** Local Spring profiles (`backend/config-repo/`) and Docker Compose (`docker/docker-compose.yml`) bind different host ports so services can run seamlessly either natively or containerized.

| Module | Artifact / Folder | Local Port | Docker Port | Database / Backing Store | Core Responsibilities |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Service Registry** | `backend/cloud/job-portal-service-registry` | `8761` | `8761` | — | Netflix Eureka server for dynamic service registration & discovery |
| **Config Server** | `backend/cloud/job-portal-config-server` | `8888` | `8888` | Git (`backend/config-repo`) | Centralized Spring Cloud configuration server |
| **API Gateway** | `backend/cloud/job-portal-api-gateway` | `5000` | `9000` | — | Spring Cloud Gateway WebMVC, JWT validation, RBAC (`ROLE_ADMIN`), CORS, Resilience4j `/fallback` |
| **User Service** | `backend/services/job-portal-user-service` | `5001` | `9001` | PostgreSQL `job_portal_user` (`5433` Docker) | Registration, login, JWT issuance, Google OAuth2, OTP/password reset emails, admin management |
| **Company Service** | `backend/services/job-portal-company-service` | `5002` | `9002` | PostgreSQL `job-portal-company` / `job_portal_company` (`5434` Docker) | Employer company profiles, verification metadata, company lookup summaries |
| **Job Service** | `backend/services/job-portal-job-service` | `5003` | `9003` | PostgreSQL `job_portal_job` (`5435` Docker) + Redis (`6379`) | Job CRUD, bulk posting, search specs, categories/skills/tags, Redis caching |
| **Resume Service** | `backend/services/job-portal-resume-service` | `5004` | `9009` | PostgreSQL `job_portal_resume` (`5440` Docker) | Structured candidate profiles, PDF/file binary storage (`byte[]`, 10 MB limit), parse job tracking |
| **Application Service** | `backend/services/job-portal-application-service` | `5005` | `9004` | PostgreSQL `job_portal_application` (`5436` Docker) | Application submission, status history, employer notes, AI screening orchestration, Kafka producer |
| **Preference Service** | `backend/services/job-portal-preference-service` | `5006` | `9008` | PostgreSQL `job-portal-preference` / `job_portal_preference` (`5439` Docker) | Saved jobs, job alerts, candidate job preferences (denormalized inputs to avoid extra Feign hops) |
| **Notification Service** | `backend/services/job-portal-notification-service` | `5008` | `9005` | Kafka Consumer (`9092`) | Listens to Kafka application events and sends styled HTML notification emails via Gmail SMTP |
| **AI Service** | `backend/services/job-portal-ai-service` | `6000` | `9010` | Google Gemini API | Resume parsing/PDF byte text extraction, ATS scoring, JD generation, semantic search parsing |
| **Frontend Web App** | `frontend` | `5173` | — | — | React 19 + Vite + Redux Toolkit + Tailwind CSS + Radix UI / Recharts client |

---

## Synchronous vs. Asynchronous Communication

The platform intentionally mixes **synchronous request-response** calls (where immediate consistency, authorization checks, or user-facing UI output is required) with **asynchronous execution and event streaming** (where slow AI inference or external SMTP I/O would block user requests).

### 1. Synchronous Communication Paths

| Caller | Target | Mechanism | Purpose & Reason for Sync |
| :--- | :--- | :--- | :--- |
| **Frontend (`React`)** | **API Gateway** | HTTPS / REST (`Axios`) | UI queries/mutations require immediate HTTP status codes and payloads; Gateway enforces JWT auth & routing. |
| **API Gateway** | **All Core Microservices** | Spring Cloud Gateway MVC (`lb://job-portal-*`) | Proxies external client traffic to Eureka-resolved instances after validating JWT and injecting `X-User-Id`, `X-User-Email`, `X-User-Roles`. |
| **`job-portal-job-service`** | **`job-portal-company-service`** | OpenFeign (`CompanyClient`) | Validates employer company ownership and fetches company details/summaries when creating or serving jobs (`GET /api/companies/my`, `/api/companies/{id}`, `/api/companies/summary/{id}`). |
| **`job-portal-application-service`** | **`job-portal-job-service`** | OpenFeign (`JobClient`) | Validates job existence, resolves `companyId` and `employerId` on submission (`GET /api/jobs/{id}`), and enriches responses (`GET /api/jobs/{id}/summary`). |
| **`job-portal-application-service`** | **`job-portal-resume-service`** | OpenFeign (`ResumeClient`) | Verifies candidate ownership of the selected resume on submit (`GET /api/resumes/{id}`) and fetches resume metadata/PDF bytes during screening or employer resume viewing. |
| **`job-portal-application-service`** | **`job-portal-company-service`** | OpenFeign (`CompanyClient`) | Resolves employer's `companyId` for authorization and enriches application/event payloads (`getMyCompany`, `getCompanySummaryById`). |
| **`job-portal-application-service`** | **`job-portal-user-service`** | OpenFeign (`UserClient`) | Fetches candidate profile details (`GET /api/users/{userId}`) to populate `ApplicationResponse` and Kafka event metadata. |
| **`job-portal-application-service`** | **`job-portal-ai-service`** | OpenFeign (`AiClient`) | Calls `extractResumeTextFromBytes` and `scoreCandidate` during **manual/on-demand** employer AI screening (`screenNow` / `screenWithManualFile`) and from inside background screening workers. |
| **`job-portal-ai-service`** | **Google Gemini API** | `com.google.genai.Client` (`GeminiClient`) | Synchronous prompt/response inference with automatic model fallback (`gemini-3.8-flash` → `gemini-3.5-flash-lite` → `gemini-flash-latest`). |
| **`job-portal-job-service`** | **Redis (`6379`)** | Spring Cache (`RedisCacheManager`) | Synchronous cache lookup (`@Cacheable(value = "jobs")`) and invalidation (`@CacheEvict(value = "jobs", allEntries = true)`), falling back cleanly to PostgreSQL if Redis is unreachable. |
| **`job-portal-user-service`** | **Gmail SMTP (`587`)** | `JavaMailSender` (`MailServiceImpl`) | Sends verification OTPs (5-minute expiry) and password-reset links inline during auth requests so failures immediately surface to the caller (`EmailDeliveryException`). |
| **`job-portal-preference-service`** | **None (Isolated)** | Denormalized Request Payload | Client passes denormalized job fields (`SaveJobRequest`) directly so saving jobs avoids extra synchronous Feign calls. |

### 2. Asynchronous Communication Paths

| Producer / Trigger | Consumer / Worker | Mechanism / Channel | Topic / Pool Configuration | Why Asynchronous |
| :--- | :--- | :--- | :--- | :--- |
| **`job-portal-application-service`** (`ApplicationServiceImpl.createApplication`) | **`ApplicationScreeningService.screenAsync`** | Spring `@Async("screeningExecutor")` (`@EnableAsync`) | `ThreadPoolTaskExecutor`: `corePoolSize=4`, `maxPoolSize=10`, `queueCapacity=50`, prefix `screening-` | Prevents candidate `POST /api/applications` submissions from blocking on PDF byte transfer and Gemini LLM latency. Candidate receives an immediate response while screening results populate in the background. |
| **`job-portal-application-service`** (`ApplicationEventPublisher.publishStatusChanged`) | **`job-portal-notification-service`** (`NotificationKafkaConsumer.handleStatusChanged`) | Apache Kafka Pub/Sub (`KafkaTemplate` + `@KafkaListener`) | Topic: `application.status.changed`<br>Group: `notification-service`<br>Key: `applicationId` (`StringSerializer`)<br>Value: `ApplicationStatusChangedEvent` (`JacksonJsonSerializer`) | Decouples employer status updates (`REVIEWING`, `SHORTLISTED`, `INTERVIEW_SCHEDULED`, `REJECTED`, `HIRED`, `WITHDRAWN`) from slow external SMTP delivery; broker buffers events if Notification Service restarts. |
| **`job-portal-application-service`** (`ApplicationEventPublisher.publishNoteAdded`) | **`job-portal-notification-service`** (`NotificationKafkaConsumer.handleNoteAdded`) | Apache Kafka Pub/Sub (`KafkaTemplate` + `@KafkaListener`) | Topic: `application.note.added`<br>Group: `notification-service`<br>Key: `applicationId` (`StringSerializer`)<br>Value: `ApplicationNoteAddedEvent` (`JacksonJsonSerializer`) | Sends candidate activity email alerts when recruiters add notes without delaying the recruiter dashboard mutation or failing the note transaction if SMTP has transient errors. |
| **`job-portal-resume-service`** (`ResumeParseJobController`) | **`ResumeParseJob`** State Table | DB-backed Lifecycle (`PENDING`, `/api/resumes/parse-jobs/{jobId}`) | `ParseStatus` tracking | Provides asynchronous job tracking endpoints (`POST /api/resumes/parse-jobs`, `GET /api/resumes/parse-jobs/{jobId}`) rather than holding long-lived parse connections. |

### End-to-End Hybrid Data Flows

#### A. Job Application Submission + Background AI Screening (`Sync` + `@Async`)

```mermaid
sequenceDiagram
    autonumber
    actor Candidate
    participant GW as API Gateway
    participant App as Application Service
    participant Job as Job Service
    participant Res as Resume Service
    participant Pool as @Async screeningExecutor
    participant AI as AI Service
    participant Gemini as Google Gemini API

    Candidate->>GW: POST /api/applications (JWT)
    GW->>App: Validate JWT & forward X-User-* headers
    App->>Job: [Sync Feign] GET /api/jobs/{jobId}
    App->>Res: [Sync Feign] GET /api/resumes/{resumeId}
    App->>App: Persist Application (PENDING) + StatusHistory
    App--)Pool: [Async Fire-and-Forget] screenAsync(appId, candidateId, jobId, resumeId)
    App-->>Candidate: HTTP Response (Application created immediately)

    Note over Pool,Gemini: Runs on background thread (screening-1..N)
    Pool->>Job: [Sync Feign] GET /api/jobs/{jobId}
    Pool->>Res: [Sync Feign] GET /api/resumes/{resumeId} & /file
    Pool->>AI: [Sync Feign] POST /api/ai/resume/extract-text-bytes (if PDF)
    Pool->>AI: [Sync Feign] POST /api/ai/application/screening-score
    AI->>Gemini: Generate match score, strengths, gaps & decision
    Gemini-->>AI: Structured JSON
    AI-->>Pool: ScreeningResult
    Pool->>App: Persist screening score & shortlist recommendation
```

#### B. Application Status Change & Recruiter Note Notification (`Sync` + `Kafka`)

```mermaid
sequenceDiagram
    autonumber
    actor Employer
    participant GW as API Gateway
    participant App as Application Service
    participant Feign as User/Job/Company Services
    participant Kafka as Apache Kafka (:9092)
    participant Notif as Notification Service
    participant SMTP as Gmail SMTP (:587)
    actor Candidate

    Employer->>GW: PATCH /api/applications/{id}/status or POST /notes
    GW->>App: Validate JWT & forward headers
    App->>App: Save status change / note in applicationdb
    App->>Feign: [Sync Feign] Fetch candidate, job & company summary
    App--)Kafka: [Async Publish] topic: application.status.changed / application.note.added
    App-->>Employer: HTTP 200 OK (Immediate UI update)

    Kafka-->>Notif: [Async Consume] @KafkaListener (group: notification-service)
    Notif->>SMTP: Render HTML email & send via JavaMailSender
    SMTP-->>Candidate: Email Notification Delivered
```

---

## Infrastructure & Resilience Patterns

- **Gateway Security & Header Trust Boundary**: `RouteConfig` validates `Authorization: Bearer <token>` using JJWT (`0.12.6`), strips client forgery risk by overwriting `X-User-Id`, `X-User-Email`, and `X-User-Roles` headers, and restricts `/api/admin/**` to `ROLE_ADMIN`.
- **Circuit Breaker Fallback**: `job-portal-api-gateway` includes `spring-cloud-starter-circuitbreaker-resilience4j` and `FallbackController` (`/fallback`), returning a structured `503 Service Unavailable` JSON payload when downstream routes fail.
- **Fault-Tolerant Redis Caching**: `RedisConfig` in `job-portal-job-service` implements `CachingConfigurer` with a custom `CacheErrorHandler`. If Redis is offline or unreachable, cache `GET`/`PUT`/`EVICT`/`CLEAR` failures are logged as warnings and requests transparently fall back to PostgreSQL.
- **AI Model Fallback Chain**: `GeminiClient` tries the configured primary model (`gemini-3.8-flash`) and automatically falls back across `gemini-3.5-flash-lite` and `gemini-flash-latest` on rate limits or transient model errors.
- **Centralized Configuration**: `job-portal-config-server` (`8888`) serves shared JPA/Eureka defaults (`backend/config-repo/application.yaml`) and service-specific configs. Services import it via `optional:configserver:...` so local overrides and Docker environment variables seamlessly supersede defaults.
- **Per-Service Database Isolation**: Six independent PostgreSQL 16 instances/schemas prevent cross-service table joins and enforce API/event boundaries.

---

## AI Capabilities (`job-portal-ai-service`)

| Controller | Base Path | Key Endpoints | Capabilities |
| :--- | :--- | :--- | :--- |
| **`AiApplicationController`** | `/api/ai/application` | `/cover-letter`, `/screening-score`, `/screening-score-file`, `/skills-gap`, `/skills-gap-file`, `/summarize-notes` | Cover letter drafting, ATS candidate match scoring, skill gap analysis, recruiter note summarization |
| **`AiResumeController`** | `/api/ai/resume` | `/summary`, `/experience-bullets`, `/parse`, `/improvements`, `/career-feedback`, `/extract-text`, `/extract-text-bytes`, `/analyze`, `/analyze-file`, `/generate-full` | PDF text extraction, structured resume JSON parsing, ATS bullet optimization, full resume audit & generation |
| **`AiJobController`** | `/api/ai/job` | `/describe`, `/requirements`, `/salary-suggestion`, `/skills-recommendation`, `/responsibilities`, `/benefits`, `/tags-recommendation`, `/match`, `/match-recommendations`, `/match-recommendations-file` | Markdown JD builder, salary benchmarking, skill/tag suggestions, candidate-to-job matching |
| **`AiSearchController`** | `/api/ai/search` | `/enhance`, `/job-match`, `/alert-suggestion` | Natural-language query parsing into structured search filters, job matching, alert recommendations |
| **`AiCompanyController`** | `/api/ai/company` | `/describe`, `/taglines` | Company profile description and tagline generation |

---

## Repository Structure

```text
job-portal-main/
├── backend/
│   ├── pom.xml                                # Parent Maven POM (Java 17, Spring Boot 4.0.2, Spring Cloud 2025.1.0)
│   ├── common-lib/                            # Shared DTOs, domain enums, Kafka event models, exceptions
│   ├── config-repo/                           # Centralized YAML configs served by Config Server
│   ├── cloud/
│   │   ├── job-portal-service-registry/       # Port 8761: Netflix Eureka Server
│   │   ├── job-portal-config-server/          # Port 8888: Spring Cloud Config Server
│   │   └── job-portal-api-gateway/            # Port 5000 (local) / 9000 (docker): Routing, JWT, CORS, Fallback
│   ├── services/
│   │   ├── job-portal-user-service/           # Auth, JWT, Google OAuth2, OTP mail, User & Admin APIs
│   │   ├── job-portal-company-service/        # Employer company management
│   │   ├── job-portal-job-service/            # Jobs, taxonomy & Redis caching
│   │   ├── job-portal-resume-service/         # Candidate resumes, PDF binary storage & parse jobs
│   │   ├── job-portal-application-service/    # Applications, @Async screening & Kafka producer
│   │   ├── job-portal-preference-service/     # Saved jobs, job alerts & preferences
│   │   ├── job-portal-notification-service/   # Kafka consumer & HTML SMTP notifications
│   │   └── job-portal-ai-service/             # Google Gemini GenAI integration
│   ├── .env.example                           # Backend environment template
│   └── job-portal-endpoints.json              # Postman API collection
├── docker/
│   ├── docker-compose.yml                     # Full containerized stack (6 Postgres DBs, Zookeeper, Kafka, Cloud & Services)
│   └── docker-compose.dev.yml                 # Lightweight local infra only (Apache Kafka 4.1.1 + Redis 7)
├── frontend/
│   ├── package.json                           # React 19, Vite 8, Redux Toolkit, React Router 7, Tailwind CSS 4, Axios
│   ├── .env.example                           # Frontend environment template
│   └── src/                                   # UI pages, Redux store, API clients & components
├── project.md                                 # Feature & architecture roadmap notes
└── README.md
```

---

## Environment Configuration

Do **not** commit real `.env` files or API keys. Configure environment variables using the provided templates:

1. **Docker / Backend Variables** (see [backend/.env.example](backend/.env.example) and [docker/docker-compose.yml](docker/docker-compose.yml)):
   - `DB_PASSWORD` — PostgreSQL password
   - `GEMINI_API_KEY` — Google Gemini API key (`ai-service`)
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` — Google OAuth2 credentials (`user-service`)
   - `MAIL_USERNAME`, `MAIL_PASSWORD` — Gmail SMTP App Password (`user-service` & `notification-service`)
   - `KAFKA_BOOTSTRAP_SERVERS` — Defaults to `localhost:9092` locally or `kafka:9092` in Docker
   - `SPRING_REDIS_HOST`, `SPRING_REDIS_PORT` — Defaults to `localhost:6379` (`job-service`)

2. **Frontend Variables** (see [frontend/.env.example](frontend/.env.example)):
   - `VITE_API_BASE_URL` — API Gateway URL (`http://localhost:5000` for native local run, `http://localhost:9000` for Docker Compose, or your deployed HTTPS gateway URL)
   - `VITE_CLOUDINARY_CLOUD_NAME`, `VITE_CLOUDINARY_UPLOAD_PRESET` — Unsigned Cloudinary upload settings for profile images

---

## Running the Platform

### Option 1: Full Docker Compose Stack

Runs all 6 PostgreSQL 16 databases, Zookeeper, Kafka, Eureka, Config Server, API Gateway (`9000`), and all 8 microservices inside `job-portal-net`:

1. Create `docker/.env` containing `DB_PASSWORD`, `GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `MAIL_USERNAME`, and `MAIL_PASSWORD`.
2. Start the stack:
   ```bash
   cd docker
   docker compose up -d
   ```
3. Verify Eureka registration at `http://localhost:8761`, then start the React frontend:
   ```bash
   cd frontend
   npm install
   # Ensure VITE_API_BASE_URL=http://localhost:9000 in frontend/.env
   npm run dev
   ```

### Option 2: Local Development (Hybrid Docker Infra + Maven + Vite)

**Prerequisites:** Java 17+, Maven 3.9+, PostgreSQL 16+, Docker (for Kafka & Redis), Node.js 18+.

1. **Start Local Kafka & Redis**:
   ```bash
   cd docker
   docker compose -f docker-compose.dev.yml up -d
   ```
2. **Ensure PostgreSQL Databases Exist**:
   Create the local databases matching `backend/config-repo/`:
   `job_portal_user`, `job-portal-company`, `job_portal_job`, `job_portal_resume`, `job_portal_application`, `job-portal-preference`.
3. **Install Shared Library**:
   ```bash
   cd backend
   ./mvnw clean install -DskipTests
   ```
4. **Boot Backend Modules in Order**:
   - `backend/cloud/job-portal-service-registry` (`:8761`)
   - `backend/cloud/job-portal-config-server` (`:8888`)
   - Core services inside `backend/services/` (`user`, `company`, `job`, `resume`, `application`, `preference`, `notification`, `ai`)
   - `backend/cloud/job-portal-api-gateway` (`:5000`)
5. **Start Frontend** (`:5173`):
   ```bash
   cd frontend
   npm install
   # Set VITE_API_BASE_URL=http://localhost:5000 in frontend/.env
   npm run dev
   ```

---

## API Testing

Import [backend/job-portal-endpoints.json](backend/job-portal-endpoints.json) into **Postman** to test endpoints directly against the API Gateway (`http://localhost:5000` locally or `http://localhost:9000` via Docker).
