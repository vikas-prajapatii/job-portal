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
- [Architecture Decisions & Trade-Offs (ADRs)](#architecture-decisions--trade-offs-adrs)
  - [1. Microservices vs. Modular Monolith](#1-microservices-vs-modular-monolith)
  - [2. Netflix Eureka vs. Consul / ZooKeeper / Kubernetes DNS](#2-netflix-eureka-vs-consul--zookeeper--kubernetes-dns)
  - [3. Spring Cloud Gateway MVC + Centralized JWT Edge Validation](#3-spring-cloud-gateway-mvc--centralized-jwt-edge-validation)
  - [4. Synchronous OpenFeign vs. Asynchronous Kafka vs. `@Async` Pools](#4-synchronous-openfeign-vs-asynchronous-kafka-vs-async-pools)
  - [5. Database-per-Service & Local `@Transactional` vs. Distributed 2PC/Saga](#5-database-per-service--local-transactional-vs-distributed-2pcsaga)
  - [6. Redis Read-Through Caching with Graceful DB Fallback](#6-redis-read-through-caching-with-graceful-db-fallback)
  - [7. Binary Resume Storage (`byte[]` in PostgreSQL) vs. Object Storage (S3/GCS)](#7-binary-resume-storage-byte-in-postgresql-vs-object-storage-s3gcs)
  - [8. Denormalized Preference Writes (`preference-service`)](#8-denormalized-preference-writes-preference-service)
- [Security & Authentication Architecture](#security--authentication-architecture)
- [Transaction Management, Consistency & Fault Tolerance](#transaction-management-consistency--fault-tolerance)
- [Low-Level Design (LLD)](#low-level-design-lld)
  - [Database-per-Service Schema & ER Model](#database-per-service-schema--er-model)
  - [Core Orchestration & Client Class Design](#core-orchestration--client-class-design)
  - [Application Lifecycle State Machine & AI Shortlist Tiers](#application-lifecycle-state-machine--ai-shortlist-tiers)
  - [Kafka Event Schemas (`common-lib`)](#kafka-event-schemas-common-lib)
- [AI Capabilities (`job-portal-ai-service`)](#ai-capabilities-job-portal-ai-service)
- [AI Latency Optimization & Live UX Engineering](#ai-latency-optimization--live-ux-engineering)
- [Container Resource Engineering & Trade-Offs](#container-resource-engineering--trade-offs)
- [Known Limitations & Production Hardening Roadmap](#known-limitations--production-hardening-roadmap)
- [Repository Structure](#repository-structure)
- [Environment Configuration](#environment-configuration)
- [Running the Platform](#running-the-platform)
  - [Option 1: Full Docker Compose Stack](#option-1-full-docker-compose-stack)
  - [Option 2: Local Development (Hybrid Docker Infra + Maven + Vite)](#option-2-local-development-hybrid-docker-infra--maven--vite)
- [Cloud Deployment Guide (AWS EC2 + Caddy HTTPS + Vercel)](#cloud-deployment-guide-aws-ec2--caddy-https--vercel)
  - [Step-by-Step Deployment](#step-by-step-deployment)
  - [Deployment Issues Faced & Solutions](#deployment-issues-faced--solutions)
  - [Jobs Feed Latency Optimization (Problem, Why & How)](#jobs-feed-latency-optimization-problem-why--how)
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
| **`job-portal-ai-service`** | **Google Gemini API** | `com.google.genai.Client` (`GeminiClient`) | Synchronous prompt/response inference with fast-first model fallback (`gemini-3.5-flash-lite` → `gemini-flash-lite-latest` → `gemini-3.8-flash` → `gemini-flash-latest`). |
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

- **Gateway Security & Header Trust Boundary**: `RouteConfig` validates `Authorization: Bearer <token>` using JJWT (`0.12.6`), injects trusted identity headers (`X-User-Id`, `X-User-Email`, `X-User-Roles`) downstream, and restricts `/api/admin/**` to `ROLE_ADMIN`.
- **Circuit Breaker Dependency & Fallback Endpoint**: `job-portal-api-gateway` includes `spring-cloud-starter-circuitbreaker-resilience4j` and `FallbackController` (`/fallback`), returning a structured `503 Service Unavailable` JSON payload when circuit-breaker fallback routing triggers.
- **Fault-Tolerant Redis Caching**: `RedisConfig` in `job-portal-job-service` configures a `10-minute` TTL (`Duration.ofMinutes(10)`), skips caching nulls, and attaches a custom `CacheErrorHandler`. If Redis is offline or unreachable, cache `GET`/`PUT`/`EVICT`/`CLEAR` failures are logged as warnings and requests transparently fall back to PostgreSQL.
- **Background AI Retry & Deterministic Shortlist Tiers**: `ApplicationScreeningService` retries AI scoring up to `3` attempts with incremental backoff (`1s`, `2s`) inside `@Async("screeningExecutor")` and maps scores to `AiShortlistStatus` (`>=90` `AUTO_SHORTLISTED`, `>=75` `REVIEW_RECOMMENDED`, `>=50` `PENDING_REVIEW`, `<50` `LOW_MATCH`).
- **AI Model Fallback Chain**: `GeminiClient` leads with fast models (`gemini-3.5-flash-lite` → `gemini-flash-lite-latest`) and falls back across `gemini-3.8-flash` and `gemini-flash-latest` on rate limits, 404/503s, or timeout/connection errors.
- **Centralized Configuration**: `job-portal-config-server` (`8888`) serves shared JPA (`open-in-view: false`, Hibernate dialect) and Eureka defaults (`backend/config-repo/application.yaml`) plus per-service YAML files. Services import it via `optional:configserver:...` so local overrides and Docker environment variables seamlessly supersede defaults.
- **Per-Service Database Isolation**: Six independent PostgreSQL 16 instances/schemas prevent cross-service table joins and enforce API/event boundaries.

---

## Architecture Decisions & Trade-Offs (ADRs)

### 1. Microservices vs. Modular Monolith
- **Decision:** Split the backend into 8 domain/support microservices + 3 Spring Cloud infrastructure modules (`discovery`, `config-server`, `gateway`), sharing only DTOs/events/exceptions via `backend/common-lib`.
- **Why Chosen:** Enables independent scaling of bursty workloads (e.g., `ai-service` and `application-service` during recruitment drives vs. read-heavy `job-service`), fault isolation (an AI outage or SMTP failure never takes down job search), and clear domain ownership.
- **Alternatives Considered:** A single Spring Boot modular monolith (simpler transactions, single deployment unit, lower RAM footprint).
- **Trade-Offs Accepted:** Higher operational complexity, inter-service network serialization latency (OpenFeign HTTP hops), eventual consistency across domains, and higher baseline JVM memory usage (~256–512 MB per container).

### 2. Netflix Eureka vs. Consul / ZooKeeper / Kubernetes DNS
- **Decision:** Use **Netflix Eureka** (`job-portal-service-registry` on `:8761`) with `prefer-ip-address: true` and Spring Cloud LoadBalancer (`lb://...`).
- **Why Chosen:** Native first-class integration with Spring Cloud OpenFeign and Spring Cloud Gateway MVC. Follows **AP** semantics in CAP: clients cache the registry locally, so existing inter-service traffic continues working even if the registry briefly restarts.
- **Standalone Dev Tuning:** On the standalone Eureka server, `register-with-eureka: false`, `fetch-registry: false`, `wait-time-in-ms-when-sync-empty: 0`, and `enable-self-preservation: false` are set so a single-node registry boots immediately and evicts crashed containers promptly in Docker/local dev.
- **Alternatives Considered:**
  - *Hardcoded URLs / Static Nginx Upstreams:* Breaks across local (`500x`) vs. Docker (`900x`) vs. multi-instance scaling.
  - *HashiCorp Consul (CP):* Provides KV config + health checks, but adds non-JVM operational tooling and blocks registry writes if consensus quorum drops.
  - *Kubernetes CoreDNS / Service Discovery:* Preferred if deployed on EKS/AKS—would eliminate the need for running a standalone Eureka server altogether.

### 3. Spring Cloud Gateway MVC + Centralized JWT Edge Validation
- **Decision:** Use `spring-cloud-starter-gateway-server-webmvc` (`job-portal-api-gateway`) as the single public entry point validating JJWT (`0.12.6`) tokens and passing `X-User-Id`, `X-User-Email`, and `X-User-Roles` downstream.
- **Why Chosen:** Prevents duplicating JWT parsing/secret distribution across 8 microservices, centralizes CORS (`CorsConfig`) and RBAC (`/api/admin/**` → `ROLE_ADMIN`), and hides internal service ports behind one edge proxy (`:5000` local / `:9000` Docker).
- **Alternatives Considered:**
  - *WebFlux Reactive Gateway:* Higher concurrency at extreme scale, but MVC aligns cleanly with servlet-based Spring Boot 4 services and simpler imperative filter logic in `RouteConfig`.
  - *Validating JWT inside every microservice (Zero-Trust defense-in-depth):* Safer against internal network spoofing if services are ever exposed directly, at the cost of repeating token verification overhead on every hop.

### 4. Synchronous OpenFeign vs. Asynchronous Kafka vs. `@Async` Pools
- **Decision:** Match the communication primitive to latency tolerance and user expectation:
  - **OpenFeign (Sync):** Used where caller execution *depends* on immediate data or authorization (`job-service` verifying company ownership; `application-service` verifying job/resume validity before persisting an application).
  - **Spring `@Async("screeningExecutor")`:** Used on application submission so the candidate doesn't wait 3–10 seconds for PDF byte extraction and Google Gemini scoring.
  - **Apache Kafka (Async Pub/Sub):** Used for cross-service side effects (`application.status.changed`, `application.note.added`) consumed by `notification-service` for HTML email delivery.
- **Why Kafka Instead of `@Async` or Direct Feign Call to Notification Service?**
  - Unlike in-memory `@Async` (lost if the JVM crashes), Kafka persists events durably on disk (`notification-service` consumes with `auto-offset-reset: earliest`), handles traffic spikes via consumer buffering, and allows adding future consumers (e.g., analytics, audit logs, push notifications) without modifying `application-service`.
- **Alternatives Considered:** RabbitMQ (great for complex routing/task queues, weaker log replay semantics than Kafka) or direct Feign POST to `notification-service` (tightly couples employer UI latency to Gmail SMTP availability).

### 5. Database-per-Service & Local `@Transactional` vs. Distributed 2PC/Saga
- **Decision:** Every stateful microservice owns its own PostgreSQL 16 database and uses **local Spring `@Transactional`** (`137` annotations across the 6 DB-backed services, distinguishing write transactions from `@Transactional(readOnly = true)` reads). `open-in-view: false` is enforced globally to prevent lazy-loading DB connections during HTTP serialization.
- **Why Chosen:** Enforces strict loose coupling (zero cross-service foreign keys or schema locks) and keeps local multi-table writes ACID (e.g., `Application` + `ApplicationStatusHistory` inside `ApplicationServiceImpl.createApplication`).
- **Trade-Offs & Alternatives:** Two-Phase Commit (2PC/XA) guarantees cross-DB atomicity but hurts availability and throughput. Instead, cross-service workflows accept **eventual consistency** (local DB commit + async `@Async` screening or Kafka event).

### 6. Redis Read-Through Caching with Graceful DB Fallback
- **Decision:** `job-portal-job-service` caches job listings/queries in Redis (`@Cacheable(value = "jobs")`, `@CacheEvict(value = "jobs", allEntries = true)` on writes) with a `10-minute` TTL and `GenericJackson2JsonRedisSerializer`, guarded by a custom `CacheErrorHandler`.
- **Why Chosen:** Job browsing is heavily read-skewed compared to job creation/updates. If Redis is absent or down (e.g., running `docker-compose.yml` without a Redis container), `RedisConfig.errorHandler()` logs warnings and transparently serves queries from PostgreSQL instead of failing HTTP requests with `500`.
- **Trade-Offs:** Coarse-grained `allEntries = true` eviction on job writes prioritizes consistency over partial cache retention; under very high write frequency, per-key/paginated cache invalidation or short TTLs would improve cache hit rate.

### 7. Binary Resume Storage (`byte[]` in PostgreSQL) vs. Object Storage (S3/GCS)
- **Decision:** `job-portal-resume-service` stores uploaded PDF/resume binaries (`UploadedResumeFile.data`) in PostgreSQL (capped at `10 MB` multipart limit), while frontend profile images upload directly to **Cloudinary**.
- **Why Chosen:** Keeps backend resume uploads self-contained with zero external cloud bucket credentials or CORS/IAM setup required for local/Docker deployments, and keeps Feign binary streaming (`GET /api/resumes/{id}/file`) simple between `resume-service`, `application-service`, and `ai-service`.
- **Trade-Offs:** Storing BLOBs in PostgreSQL increases DB backup size and memory pressure vs. Amazon S3 / MinIO + signed URLs; migrating `UploadedResumeFile` to S3-compatible storage is straightforward behind `ResumeClient.getResumeFile`.

### 8. Denormalized Preference Writes (`preference-service`)
- **Decision:** `SaveJobRequest` in `job-portal-preference-service` accepts denormalized job summary fields directly from the client instead of making synchronous Feign calls to `job-service` and `company-service` on every bookmark.
- **Why Chosen:** Eliminates cascading inter-service read latency and keeps `preference-service` completely decoupled (`0` Feign clients).
- **Trade-Off:** If a job title or company name changes after bookmarking, saved snapshots remain stale unless refreshed or updated via Kafka events.

---

## Security & Authentication Architecture

1. **Password Security:** `SecurityConfig` (`job-portal-user-service`) hashes local user passwords with `BCryptPasswordEncoder`.
2. **Stateless JWT + Role Enforcement:**
   - Successful login/OTP verification/OAuth2 flow issues a signed JWT (JJWT `0.12.6`) containing user ID, email, and role authorities (`ROLE_JOB_SEEKER` / `ROLE_EMPLOYER` / `ROLE_ADMIN`).
   - API Gateway strips/replaces `X-User-Id`, `X-User-Email`, and `X-User-Roles` on every protected route (`/api/**`), ensuring downstream services only trust Gateway-validated identity headers.
3. **Hybrid Google OAuth2 + OTP Flow:**
   - `HttpCookieOAuth2AuthorizationRequestRepository` stores OAuth2 authorization state in browser cookies instead of relying solely on sticky server sessions across Gateway proxies.
   - `SecurityConfig` enables `SessionCreationPolicy.IF_REQUIRED` only for OAuth2 handshakes and includes a `BeanPostProcessor` (`oauth2RedirectUriNormalizer`) to normalize redirect URIs cleanly between Docker (`:9000`) and local Gateway (`:5000`) ports.
   - New Google OAuth2 signups still pass through email OTP verification (`MailServiceImpl` via Gmail SMTP `587`, 5-minute OTP expiry) before full activation.

---

## Transaction Management, Consistency & Fault Tolerance

| Failure Scenario | Built-In Mitigation | Resulting System Behavior |
| :--- | :--- | :--- |
| **Google Gemini transient error / rate limit / timeout** | `GeminiClient` fast-first fallback chain (`gemini-3.5-flash-lite` → `gemini-flash-lite-latest` → `gemini-3.8-flash` → `gemini-flash-latest`) with cause-chain timeout detection + `ApplicationScreeningService` `3`-attempt retry (`1s`, `2s` backoff) | Async screening retries transparently; if all attempts fail, exception is caught and logged while the application remains safely saved for manual employer re-screening. |
| **Redis unavailable or timeout** | Custom `CacheErrorHandler` in `RedisConfig` | Logs warning and falls back to PostgreSQL `job_portal_job`; zero downtime on job search/detail endpoints. |
| **Notification Service down during employer status update** | Kafka durable broker (`application.status.changed`, `application.note.added`) + `auto-offset-reset: earliest` | Employer status update returns immediately; `notification-service` consumes missed messages and delivers HTML emails once it comes back online. |
| **Eureka temporarily unreachable** | Client-side registry cache inside Gateway and OpenFeign services | Calls to already-discovered service instances continue until Eureka recovers; new instances wait until registry refresh. |
| **DB write failure during application creation** | Local `@Transactional` in `ApplicationServiceImpl.createApplication` | Rolls back both `Application` and `ApplicationStatusHistory` atomically in `applicationdb`. |

---

## Low-Level Design (LLD)

### Database-per-Service Schema & ER Model

Each stateful microservice owns an isolated PostgreSQL 16 database. **Cross-service relationships are stored as plain `Long` identifiers (e.g., `candidateId`, `jobId`, `companyId`, `employerId`, `resumeId`, `ownerId`) with zero cross-database foreign keys**, while intra-service relationships use JPA `@ManyToOne`, `@ManyToMany`, `@Embedded`, and `@ElementCollection` mappings.

#### Domain Entity Relationships

```mermaid
erDiagram
    USERS ||--o{ OTPS : "has (user_id)"
    COMPANIES ||--o{ COMPANY_LOCATIONS : "has (company_id)"
    COMPANIES ||--o{ COMPANY_SOCIAL_LINKS : "element collection"

    JOB_CATEGORIES ||--o{ JOBS : "categorizes (category_id)"
    JOBS }o--o{ JOB_SKILLS : "job_skill_mapping"
    JOBS }o--o{ JOB_TAGS : "job_tag_mapping"

    RESUMES ||--o{ WORK_EXPERIENCES : "resume_id"
    RESUMES ||--o{ EDUCATIONS : "resume_id"
    RESUMES ||--o{ PROJECTS : "resume_id"
    RESUMES ||--o{ CERTIFICATIONS : "resume_id"
    RESUMES ||--o{ AWARDS : "resume_id"
    RESUMES ||--o{ LANGUAGES : "resume_id"
    RESUMES ||--o{ RESUME_SKILLS : "resume_id"
    RESUMES ||--o| RESUME_FILES : "resumeId (unique)"

    APPLICATIONS ||--o{ APPLICATION_STATUS_HISTORY : "audit trail (application_id)"
    APPLICATIONS ||--o{ APPLICATION_NOTES : "internal notes (application_id)"
    APPLICATIONS ||--o| APPLICATION_SCREENINGS : "application_id (unique)"
```

#### Table & Constraint Inventory

| Database | Tables | Key Constraints, Embeddings & Cross-Service IDs |
| :--- | :--- | :--- |
| **`job_portal_user`** | `users`, `otps` | `users.email` (`UNIQUE`), `role` (`ROLE_ADMIN`, `ROLE_JOB_SEEKER`, `ROLE_EMPLOYER`), `authProvider`, `verified`, `status`, `tokenVersion`; `otps.user_id` FK → `users.id`. |
| **`job-portal-company`** / **`job_portal_company`** | `companies`, `company_locations`, `company_social_links` | `companies.name`, `slug`, `registrationNumber`, `ownerId` (`UNIQUE`); `ownerId` references `users.id`; `company_locations.company_id` FK → `companies.id`. |
| **`job_portal_job`** | `jobs`, `job_categories`, `job_skills`, `job_tags`, `job_skill_mapping`, `job_tag_mapping` | `jobs.companyId` and `jobs.employerId` (plain IDs); `@Embedded JobLocation`, `@Embedded SalaryRange`; `jobType`, `workMode`, `experienceLevel`, `status`, `viewCount`, `applicationCount`. |
| **`job_portal_resume`** | `resumes`, `work_experiences`, `educations`, `projects`, `certifications`, `awards`, `languages`, `resume_skills`, `resume_files`, `resume_parse_jobs` | `resumes.candidateId` (plain ID); `@Embedded PersonalInfo`; `resume_files.resumeId` (`UNIQUE`, stores `file_data` `byte[]`); `resume_parse_jobs` tracks `ParseStatus` (`PENDING`, etc.). |
| **`job_portal_application`** | `applications`, `application_screenings`, `screening_matched_skills`, `screening_missing_skills`, `screening_strengths`, `screening_concerns`, `application_status_history`, `application_notes` | `uq_candidate_job (candidate_id, job_id)` prevents duplicate applications; denormalized `companyId`, `employerId`, `resumeId`, `aiScore`, `aiShortlistStatus` speed up employer queries without Feign joins; `uq_screening_application (application_id)`. |
| **`job-portal-preference`** / **`job_portal_preference`** | `saved_jobs`, `job_alerts`, `job_preferences` | `uq_candidate_saved_job (candidate_id, job_id)` + denormalized `companyId`; `uq_candidate_preference (candidate_id)` with `@ElementCollection` criteria lists. |

---

### Core Orchestration & Client Class Design

```mermaid
classDiagram
    class RouteConfig {
        -JwtUtil jwtUtil
        +authRoutes() RouterFunction
        +adminRoutes() RouterFunction
        +userServiceRoutes() RouterFunction
        +jobServiceRoutes() RouterFunction
        +applicationServiceRoutes() RouterFunction
        -jwtAuthFilter(ServerRequest) ServerRequest
        -requireRole(ServerRequest, String) ServerRequest
    }

    class ApplicationServiceImpl {
        -ApplicationRepository applicationRepository
        -ApplicationScreeningService screeningService
        -ApplicationEventPublisher eventPublisher
        -JobClient jobClient
        -ResumeClient resumeClient
        -CompanyClient companyClient
        -UserClient userClient
        +createApplication(Long, CreateApplicationRequest) ApplicationResponse
        +updateStatus(Long, Long, UpdateStatusRequest) ApplicationResponse
        +withdraw(Long, Long, WithdrawApplicationRequest) ApplicationResponse
    }

    class ApplicationScreeningService {
        -JobClient jobClient
        -ResumeClient resumeClient
        -AiClient aiClient
        +screenAsync(Long, Long, Long, Long) void
        +screenNow(Application) void
        +screenWithManualFile(Application, String, byte[]) void
        -callAiWithRetry(ScreeningScoreRequest, Long) ScreeningScoreResponse
        -resolveStatus(int) AiShortlistStatus
    }

    class ApplicationEventPublisher {
        +TOPIC_STATUS_CHANGED = "application.status.changed"
        +TOPIC_NOTE_ADDED = "application.note.added"
        -KafkaTemplate kafkaTemplate
        -UserClient userClient
        -JobClient jobClient
        -CompanyClient companyClient
        +publishStatusChanged(Application, ApplicationStatus, String) void
        +publishNoteAdded(Application) void
    }

    class NotificationKafkaConsumer {
        -EmailNotificationService emailService
        +handleStatusChanged(ApplicationStatusChangedEvent) void
        +handleNoteAdded(ApplicationNoteAddedEvent) void
    }

    class GeminiClient {
        -Client genAiClient
        -FALLBACK_MODELS
        -generateWithFallback(String, GenerateContentConfig) String
    }

    ApplicationServiceImpl --> ApplicationScreeningService : "@Async('screeningExecutor')"
    ApplicationServiceImpl --> ApplicationEventPublisher : "status change"
    ApplicationScreeningService --> GeminiClient : "via OpenFeign AiClient"
    ApplicationEventPublisher ..> NotificationKafkaConsumer : "Kafka Topics"
```

---

### Application Lifecycle State Machine & AI Shortlist Tiers

1. **Application Status Transitions (`ApplicationStatus` + Append-Only `ApplicationStatusHistory`):**

```mermaid
stateDiagram-v2
    [*] --> PENDING : Candidate submits application
    PENDING --> REVIEWING : Employer opens / moves to review
    REVIEWING --> SHORTLISTED : Employer shortlists candidate
    SHORTLISTED --> INTERVIEW_SCHEDULED : Interview scheduled
    INTERVIEW_SCHEDULED --> HIRED : Offer accepted
    PENDING --> REJECTED : Employer rejects
    REVIEWING --> REJECTED : Employer rejects
    SHORTLISTED --> REJECTED : Employer rejects
    INTERVIEW_SCHEDULED --> REJECTED : Employer rejects
    PENDING --> WITHDRAWN : Candidate withdraws
    REVIEWING --> WITHDRAWN : Candidate withdraws
    SHORTLISTED --> WITHDRAWN : Candidate withdraws
    INTERVIEW_SCHEDULED --> WITHDRAWN : Candidate withdraws
    HIRED --> [*]
    REJECTED --> [*]
    WITHDRAWN --> [*]
```

- Every transition writes an immutable audit row in `application_status_history` (`fromStatus`, `toStatus`, `changedByUserId`, `note`, `changedAt`).
- Terminal business guards in `ApplicationServiceImpl`: already-`WITHDRAWN` applications cannot have their status updated, and `HIRED` offers cannot be withdrawn by the candidate.

2. **AI Screening Score Rubric (`ApplicationScreeningService.resolveStatus`):**
   - `NOT_SCREENED`: Initial default on `Application.aiShortlistStatus` before `screenAsync` completes.
   - `overallScore >= 90` → `AUTO_SHORTLISTED`
   - `75 <= overallScore < 90` → `REVIEW_RECOMMENDED`
   - `50 <= overallScore < 75` → `PENDING_REVIEW`
   - `overallScore < 50` → `LOW_MATCH`

---

### Kafka Event Schemas (`common-lib`)

| Topic | Event DTO (`com.noir.job.common.event`) | Key | Payload Fields |
| :--- | :--- | :--- | :--- |
| `application.status.changed` | `ApplicationStatusChangedEvent` | `String.valueOf(applicationId)` | `applicationId`, `candidateId`, `candidateEmail`, `candidateName`, `oldStatus`, `newStatus`, `note`, `jobTitle`, `companyName`, `changedAt` |
| `application.note.added` | `ApplicationNoteAddedEvent` | `String.valueOf(applicationId)` | `applicationId`, `candidateId`, `candidateEmail`, `candidateName`, `jobTitle`, `companyName`, `addedAt` |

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

## AI Latency Optimization & Live UX Engineering

To prevent AI workflows (natural-language job search, resume analysis, skill gap, job matching, cover letter drafting) from blocking users on slow or static loading screens, both **real backend inference time** and **perceived frontend latency** were optimized:

### 1. Backend Inference Speedup (`21,577 ms` → `1,252 ms`)
- **Bottleneck Diagnosed:** Live benchmarking of `POST /api/ai/search/enhance` showed `gemini-3.8-flash` stalling/timing out (`>20s–25s`) before `GeminiClient` failed over to `gemini-3.5-flash-lite` (`~1.2s`), inflating every single AI request above `21 seconds`.
- **Fixes Implemented:**
  - Updated `backend/config-repo/job-portal-ai-service.yml` (`gemini.api.model: gemini-3.5-flash-lite`).
  - Reordered `FALLBACK_MODELS` in `GeminiClient` (`gemini-3.5-flash-lite` → `gemini-flash-lite-latest` → `gemini-3.8-flash` → `gemini-flash-latest`) and bypassed leading with `gemini-3.8-flash` if stale remote config sets it.
  - Expanded `GeminiClient.isRetryableModelError(...)` to walk the full exception cause chain for timeout/connection drops (`timed out`, `timeout`, `connection`, `closed`, `429`, `503`, `500`, `404`).
- **Measured Impact (`/api/ai/search/enhance`):** Cold first request dropped to `2,311 ms`; warm requests dropped to **`1,252 ms`** (~17× faster).

### 2. Frontend Live "AI Generating" UX (`AiGenerationLoader`)
- **Dynamic Multi-Stage Loader (`frontend/src/components/ui/AiGenerationLoader.jsx` + `frontend/src/index.css`):** Replaces static spinners with sweeping CSS shimmer animations (`ai-shimmer-sweep`, `ai-progress-bar`), a live elapsed timer, and cycling pipeline steps (e.g., *Extracting resume text → Scanning technical skills → Benchmarking ATS score → Compiling improvements*).
- **Layout-Matched Skeleton Previews:** Renders tailored shimmer placeholders (`search`, `resume`, `skills`, `matches`, `editor`) across AI Job Search (`Jobs.jsx`), Resume Analyzer & Cover Letter Builder (`AITools.jsx`), `SkillGapAnalyzer.jsx`, `JobMatchRecommendations.jsx`, `CareerFeedbackDialog.jsx`, `AiResumeBuilderDialog.jsx`, and `ScheduleInterviewDialog.jsx`.
- **Typewriter Stream-In (`CoverLetterEditor.jsx`):** Smoothly streams generated cover-letter text into the editor after completion rather than snapping abruptly.

---

## Container Resource Engineering & Trade-Offs

- **Bounded Memory & CPU Limits (`docker/docker-compose.yml`):** Every Spring Boot and PostgreSQL 16 container is capped at `mem_limit: 512m` (`mem_reservation: 256m`, `cpus: 0.5`), ZooKeeper at `512m`, and Kafka at `1g` (`1.0` CPU) so the full 19-container topology remains predictable on constrained VMs (e.g., 8–12 GB RAM with swap or cloud free-tier instances).
- **Dual Kafka Topologies:**
  - `docker/docker-compose.yml`: Runs `confluentinc/cp-kafka:7.6.1` + `confluentinc/cp-zookeeper:7.6.1` (`KAFKA_ADVERTISED_LISTENERS` split across internal `kafka:9092` and host `localhost:29092`).
  - `docker/docker-compose.dev.yml`: Runs ZooKeeperless **KRaft** `apache/kafka:4.1.1` (`:9092`/`:9093`) + `redis:7-alpine` (`:6379`) for lightweight local development without containerizing all Spring Boot apps.
- **Ordered Health-Checked Startup:** `discovery` → `config-server` + DBs/Kafka → domain microservices & `gateway` enforce healthcheck readiness (`depends_on: condition: service_healthy`) to minimize cold-start connection failures.

---

## Known Limitations & Production Hardening Roadmap

1. **Transactional Outbox / `afterCommit` Hook:** Currently `screenAsync(...)` and `ApplicationEventPublisher` are invoked inside `@Transactional` service methods; moving them to `TransactionSynchronizationManager.afterCommit()` or a DB-backed Transactional Outbox prevents rare race conditions where an `@Async` thread or Kafka consumer runs before the parent DB transaction commits, or if Kafka publishing fails after commit.
2. **Per-Route Resilience4j Wiring in Gateway:** `FallbackController` (`/fallback`) and the Resilience4j Circuit Breaker starter are present in `job-portal-api-gateway`; explicitly attaching per-route `.filter(CircuitBreakerFilterFunctions.circuitBreaker(...))` and rate limiters (e.g., Redis-backed) in `RouteConfig` would actively trip circuits on slow downstream services.
3. **Database Migrations (Flyway/Liquibase):** Configs currently rely on Hibernate `ddl-auto: update`; production deployments should switch to `validate` paired with versioned Flyway/Liquibase migrations.
4. **Object Storage Migration for Resumes:** Offloading `UploadedResumeFile.data` (`byte[]` in PostgreSQL) to S3 / MinIO / GCS will reduce database storage growth as candidate volume scales.
5. **Kafka Dead-Letter Topics (DLT) & Idempotency:** Adding a Spring Kafka DLT + retry backoff (`DefaultErrorHandler`) in `notification-service` ensures permanently failing SMTP payloads are quarantined rather than dropped after catch-and-log.
6. **Observability Stack:** Adding distributed tracing (`Micrometer Tracing` + Zipkin/OpenTelemetry) across Gateway → OpenFeign → `@Async` → Kafka would allow end-to-end latency profiling per request correlation ID.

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

## Cloud Deployment Guide (AWS EC2 + Caddy HTTPS + Vercel)

In production, the React + Vite frontend is hosted on **Vercel** (HTTPS) and communicates with the **AWS EC2** backend through a **Caddy HTTPS reverse proxy** (`80`/`443` → `localhost:9000` API Gateway).

### Step-by-Step Deployment

1. **Build & Push All 11 Backend Images to Docker Hub (Jib):**
   From `backend/`, build and push the cloud infrastructure and business microservices (no local Docker daemon required for Jib):
   ```bash
   ./mvnw -pl cloud/job-portal-service-registry,cloud/job-portal-config-server,cloud/job-portal-api-gateway,services/job-portal-user-service,services/job-portal-company-service,services/job-portal-job-service,services/job-portal-application-service,services/job-portal-notification-service,services/job-portal-preference-service,services/job-portal-resume-service,services/job-portal-ai-service -am compile jib:build -DskipTests
   ```

2. **Launch an AWS EC2 Instance (`Ubuntu 24.04 LTS`):**
   - **Instance Type:** `t3.large` (8 GiB RAM) or `t3.xlarge` (16 GiB RAM) to run all 19 containers (`6` PostgreSQL 16 instances, ZooKeeper, Kafka, Eureka, Config Server, Gateway, and `8` microservices). Avoid `t2.micro`/`t3.micro` (1 GiB RAM).
   - **Storage:** Set root EBS volume to **`30 GiB gp3`** (default `8 GiB` fills up quickly across images, database volumes, and swap).
   - **File Systems:** Leave as **None**.
   - **Security Group Inbound Rules:**
     - `SSH (22)` from `Anywhere-IPv4 (0.0.0.0/0)` during setup (or `My IP` IPv4 if using local SSH)
     - `HTTP (80)` from `0.0.0.0/0` (ACME TLS challenge & HTTP redirect)
     - `HTTPS (443)` from `0.0.0.0/0` (Caddy TLS endpoint for Vercel)
     - `Custom TCP (9000)` from `0.0.0.0/0` *(optional for direct Gateway debugging; can be removed after HTTPS is verified)*

3. **Add Swap, Install Docker & Clone the Repository on EC2:**
   Connect via **EC2 Instance Connect** (or `ssh -i <key>.pem ubuntu@<EC2_PUBLIC_IP>`) and run:
   ```bash
   # 1. Create a 4 GB swap file as an OOM safety net
   sudo fallocate -l 4G /swapfile && sudo chmod 600 /swapfile && sudo mkswap /swapfile && sudo swapon /swapfile
   echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

   # 2. Install Git, Docker, and Docker Compose plugin
   sudo apt update && sudo apt install -y ca-certificates curl git
   curl -fsSL https://get.docker.com | sudo sh
   sudo usermod -aG docker $USER
   newgrp docker

   # 3. Verify Compose and clone repository
   docker compose version
   git clone https://github.com/vikas-prajapatii/job-portal.git
   cd job-portal/docker
   ```

4. **Create `docker/.env` on EC2 (Never Commit Secrets):**
   Using `<EC2-IP-DASHED>.sslip.io` (for example, `203-0-113-10.sslip.io` for IP `203.0.113.10`) provides a free DNS name mapped to your EC2 IP so Caddy can issue a trusted TLS certificate without buying a domain:
   ```env
   DB_PASSWORD=<your-strong-postgres-password>
   GEMINI_API_KEY=<your-gemini-api-key>
   GOOGLE_CLIENT_ID=<your-google-oauth-client-id>
   GOOGLE_CLIENT_SECRET=<your-google-oauth-client-secret>
   MAIL_USERNAME=<your-gmail-address>
   MAIL_PASSWORD=<your-16-char-gmail-app-password-without-spaces>

   CORS_ALLOWED_ORIGINS=https://<your-vercel-domain>.vercel.app,http://localhost:5173
   FRONTEND_BASE_URL=https://<your-vercel-domain>.vercel.app
   GOOGLE_REDIRECT_URI=https://<EC2-IP-DASHED>.sslip.io/login/oauth2/code/google
   ```

5. **Start the Microservices Stack & Caddy HTTPS Reverse Proxy:**
   ```bash
   docker compose pull
   docker compose up -d

   docker run -d --name caddy --restart unless-stopped --network host \
     -v caddy_data:/data -v caddy_config:/config \
     caddy:alpine caddy reverse-proxy --from <EC2-IP-DASHED>.sslip.io --to localhost:9000
   ```
   Wait ~60–90 seconds for Eureka, Config Server, and API Gateway to finish booting, then verify:
   ```bash
   docker compose ps
   docker logs job-portal-gateway --tail 30
   curl -i https://<EC2-IP-DASHED>.sslip.io/api/jobs
   ```

6. **Register Cloud Callback in Google Cloud Console:**
   Open **Google Cloud Console → Google Auth Platform → Clients → Your OAuth Client** and add the exact redirect URI under **Authorised redirect URIs**:
   ```text
   https://<EC2-IP-DASHED>.sslip.io/login/oauth2/code/google
   ```

7. **Configure & Redeploy Frontend on Vercel:**
   - Ensure [frontend/vercel.json](frontend/vercel.json) is committed so non-root SPA routes rewrite to `/index.html`.
   - In **Vercel Dashboard → Project Settings → Environment Variables**, add `VITE_API_BASE_URL` = `https://<EC2-IP-DASHED>.sslip.io` with **Type set to `Config`**.
   - Go to **Deployments → Redeploy** so Vite bakes the production HTTPS API URL into the bundle.

---

### Deployment Issues Faced & Solutions

| Issue Faced | Root Cause | Resolution |
| :--- | :--- | :--- |
| **Vercel login failed (`Access other apps and services` / Mixed Content)** | Browser blocked an `https://` Vercel frontend calling plain `http://` / `localhost` backend URLs, and CORS + OAuth redirect URLs were hardcoded for localhost. | Parameterized `CORS_ALLOWED_ORIGINS`, `FRONTEND_BASE_URL`, and `GOOGLE_REDIRECT_URI` across `CorsConfig`, `OAuth2SuccessHandler`, `SecurityConfig`, and `docker/docker-compose.yml`, and fronted port `9000` with **Caddy HTTPS** via `sslip.io`. |
| **EC2 Security Group error: `You may not specify an IPv4 CIDR for an existing IPv6 CIDR rule`** | Choosing `My IP` on a dual-stack ISP created an IPv6 SSH rule (`.../32`), blocking AWS browser **EC2 Instance Connect**, and AWS rejects switching an existing IPv6 rule in-place to IPv4. | Deleted the IPv6 SSH rule and created a new IPv4 `SSH (22)` rule (`0.0.0.0/0` during setup, later restricted to `My IP`), plus HTTP (`80`) and HTTPS (`443`). |
| **`docker compose pull` failed: `pull access denied for vikasprajapatii/job-portal-notification-service`** | `job-portal-notification-service`, `job-portal-service-registry`, and `job-portal-config-server` had not been pushed to Docker Hub yet (`404`), aborting the parallel pull. | Built and pushed all 3 missing images via Maven Jib (`compile jib:build -DskipTests`), verified all 11 Docker Hub repositories were public, then re-ran `docker compose pull`. |
| **Caddy logged `502` / `read: connection reset by peer` to `127.0.0.1:9000`** | Docker binds host port `9000` immediately at container start, before the JVM/Netty inside `job-portal-gateway` finishes initializing via Config Server & Eureka (~60–90s). | Waited ~1 minute for `gateway` startup to complete and verified HTTP responses via `docker logs job-portal-gateway` and `curl -i https://<EC2-IP-DASHED>.sslip.io/api/jobs`. |
| **Google OAuth `401 invalid_client` & redirect mismatch** | Stale/invalid OAuth credentials and `SecurityConfig` port-rewriting logic (`:9000` → `:5000`) interfered with cloud callbacks. | Provisioned a fresh OAuth client, updated `SecurityConfig.oauth2RedirectUriNormalizer` to honor explicit `GOOGLE_REDIRECT_URI`, and matched it in Google Cloud Console + `docker/.env`. |
| **Vercel blocked saving `VITE_API_BASE_URL` (`Remove the public framework prefix...`)** | `VITE_*` variables are bundled into public browser code, so Vercel rejects saving them under the **Secret** variable type. | Changed variable type from **Secret** to **Config**, saved, and triggered a manual **Redeploy** so Vite rebuilt with the new base URL. |
| **Gmail App Password spacing & dynamic EC2 IP caveat** | Copied Gmail App Passwords contain spaces (`xxxx xxxx xxxx xxxx`) that can break `.env` parsing; also stopping/starting EC2 without an Elastic IP changes its public IPv4 address. | Stripped spaces from `MAIL_PASSWORD` in `docker/.env`; recommended attaching an **Elastic IP** before stop/start cycles (or updating the `sslip.io` domain, OAuth URI, and Vercel env var if the IP changes). |

---

### Jobs Feed Latency Optimization (Problem, Why & How)

#### The Problem We Faced
After seeding 175 `OPEN` jobs on EC2, navigating to `/jobs` right after login or account creation left the screen stuck on loading skeletons for several seconds.

#### Why Fixing It Was Necessary
- Without deduplication or batching, `GET /api/jobs` scaled linearly (`O(N)`) with job count in both cross-service HTTP calls (`job-service` → `company-service`) and database round-trips (`category`, `skills`, `tags`).
- Because Redis was missing from the production Compose stack, `@Cacheable("jobs")` failed on every request instead of serving cached feeds in milliseconds.
- On the client side, redundant auth bootstrapping and an unconditional initial debounce added extra delay before `/api/jobs` was even requested.

#### How We Solved It (4 Optimizations)

| Layer | Problem / Bottleneck | Solution Implemented |
| :--- | :--- | :--- |
| **1. Cross-Service Feign Calls** | `JobServiceImpl` called `companyClient.getCompanySummaryById(job.getCompanyId())` inside a per-job stream (`175` jobs = `175` sequential HTTP calls to `company-service`). | Added `convertToResponseList(List<Job>)` in [JobServiceImpl.java](backend/services/job-portal-job-service/src/main/java/com/noir/job/service/impl/JobServiceImpl.java) to deduplicate unique `companyId`s (`Set<Long>`), fetch each distinct company summary once per request (`fetchCompanySummarySafely` with `FeignException` fallback), and apply it across `getJobs`, `getJobsByCompany`, `getJobsByEmployer`, `getJobsByCategory`, and `getAllJobsAdmin`. |
| **2. Hibernate N+1 Queries** | `Job` lazily loads `category`, `skills`, and `tags`, causing hundreds of individual `SELECT` queries when mapping `175` jobs in `JobMapper.toResponse`. | Set `spring.jpa.properties.hibernate.default_batch_fetch_size: 100` in [job-portal-job-service.yaml](backend/config-repo/job-portal-job-service.yaml) and [application.yaml](backend/services/job-portal-job-service/src/main/resources/application.yaml) so Hibernate fetches lazy associations in batched `IN (...)` queries. |
| **3. Missing Production Redis Cache** | `@Cacheable(value = "jobs")` was enabled in `JobPortalJobServiceApplication`, but [docker-compose.yml](docker/docker-compose.yml) had no `redis` service—causing `job-service` to hit unreachable `localhost:6379` on every `GET`/`PUT` and skip caching completely. | Added `redis:7-alpine` (`job-portal-redis`) with healthchecks to [docker-compose.yml](docker/docker-compose.yml), wired `SPRING_REDIS_HOST=redis` and `SPRING_REDIS_PORT=6379` into `job-service`, and set `spring.data.redis.timeout: 500ms` so local runs without Redis fail fast. |
| **4. Frontend Initial Fetch & Revisit Lag** | [App.jsx](frontend/src/App.jsx) dispatched a duplicate `fetchCurrentUser()` alongside `AppBootstrap`, and [Jobs.jsx](frontend/src/pages/user/Jobs.jsx) waited `400ms` on initial mount before fetching `/api/jobs` while blanking cached jobs to skeletons on revisit. | Removed the duplicate `fetchCurrentUser()` call in `App.jsx`, fired initial/cleared `/api/jobs` fetches at `0ms` in `Jobs.jsx` (keeping a `300ms` debounce only while typing), and kept cached jobs visible when `jobs.length > 0` during background refreshes. |

To deploy the backend optimization to EC2, rebuild and push `job-service` via Jib and restart with Redis:
```bash
cd ~/job-portal && git pull origin main
cd docker && docker compose pull job-service && docker compose up -d redis job-service
```

---

## API Testing

Import [backend/job-portal-endpoints.json](backend/job-portal-endpoints.json) into **Postman** to test endpoints directly against the API Gateway (`http://localhost:5000` locally or `http://localhost:9000` via Docker).
