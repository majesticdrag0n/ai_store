# 🤖 AI Store System

An AI-powered e-commerce store simulator built with a **microservices architecture**. It uses **Ollama (Llama 3)** to generate realistic AI-driven customer personas, product descriptions, reviews, and purchase behaviour — then visualises everything on a real-time **Next.js dashboard**.

---

## ✨ Why Is This Useful?

| Use Case | Description |
|---|---|
| **AI / LLM Experimentation** | See how a local LLM (Llama 3 via Ollama) can drive realistic e-commerce behaviour — generating customer profiles, product copy, reviews, and purchasing decisions. |
| **Microservices Learning** | A full, working example of an event-driven microservices system with an API Gateway, Docker networking, health-checks, and service discovery. |
| **Full-Stack Portfolio Piece** | End-to-end project covering backend (Node.js), frontend (Next.js), infrastructure (PostgreSQL, Redis, Nginx), containerisation (Docker), and data engineering (Go → Snowflake). |
| **Simulation & Analytics** | Run simulated customer activity and watch orders, reviews, and trends populate in real-time on the dashboard. |

---

## 🏗️ Architecture Overview

```
                  ┌──────────┐
   Browser ──────►│  Nginx   │:80
                  └────┬─────┘
            ┌──────────┴──────────┐
            ▼                     ▼
     ┌────────────┐       ┌─────────────┐
     │  Frontend  │:3006  │ API Gateway │:3000
     │  (Next.js) │       │  (Express)  │
     └────────────┘       └──────┬──────┘
                                 │
       ┌──────────┬──────────┬───┴──────┬──────────┐
       ▼          ▼          ▼          ▼          ▼
  ┌─────────┐┌─────────┐┌─────────┐┌──────────┐┌─────────┐
  │Customer ││ Product ││  Order  ││Simulator ││   AI    │
  │ Service ││ Service ││ Service ││ Service  ││ Service │
  │  :3001  ││  :3002  ││  :3003  ││  :3004   ││  :3005  │
  └────┬────┘└────┬────┘└────┬────┘└──────────┘└────┬────┘
       │          │          │                      │
       ▼          ▼          ▼                      ▼
  ┌──────────┐  ┌─────┐                     ┌───────────┐
  │PostgreSQL│  │Redis│                     │Ollama LLM │
  │  :5432   │  │:6379│                     │  :11434   │
  └──────────┘  └─────┘                     └───────────┘
```

### Services

| Service | Port | Tech | Role |
|---|---|---|---|
| **Nginx** | 80 | Nginx Alpine | Reverse proxy & rate-limiting |
| **Frontend** | 3006 | Next.js 14 / React 18 / Recharts | Real-time dashboard with charts |
| **API Gateway** | 3000 | Node.js / Express | Central routing to all services |
| **Customer Service** | 3001 | Node.js | CRUD for AI-generated customer personas |
| **Product Service** | 3002 | Node.js | Product catalog with AI descriptions |
| **Order Service** | 3003 | Node.js | Order processing & tracking |
| **Simulator Service** | 3004 | Node.js | Orchestrates AI-driven purchase simulations |
| **AI Service** | 3005 | Node.js | Proxy to Ollama (Llama 3) for text generation |
| **Data Pipeline** | CLI | Go | ETL pipeline: API → NDJSON → Snowflake |

### Infrastructure

| Component | Purpose |
|---|---|
| **PostgreSQL 15** | Primary data store (customers, products, orders, reviews) |
| **Redis 7** | Caching layer |
| **Ollama** | Local LLM host running Llama 3 (runs on the host machine) |
| **Docker Compose** | Orchestrates all containers on a shared `ai-store-net` bridge network |

---

## 📋 Prerequisites

- **Docker Desktop** — [Install Docker](https://www.docker.com/products/docker-desktop/)
- **Ollama** — [Install Ollama](https://ollama.com/) with the **Llama 3** model pulled:
  ```bash
  ollama pull llama3
  ```
- **Go 1.21+** *(only if you want to run the data pipeline to Snowflake)*

---

## 🚀 How to Run

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd ai-store-system
```

### 2. Start Ollama

Make sure Ollama is running on your host machine (it listens on port `11434` by default):

```bash
ollama serve
```

### 3. Launch All Services with Docker Compose

```bash
docker-compose up --build
```

This will:
- Start **PostgreSQL** and **Redis** with health-checks
- Run the `init.sql` script to create database tables automatically
- Build and start all **6 microservices**, the **API Gateway**, and the **Frontend**
- Start **Nginx** as the unified entry-point on port **80**

### 4. Open the Dashboard

| URL | What You'll See |
|---|---|
| [http://localhost](http://localhost) | Main dashboard (via Nginx) |
| [http://localhost/api/health](http://localhost/api/health) | API health-check |

### 5. Run a Simulation

Use the dashboard's simulator controls, or call the API directly:

```bash
# Start a simulation run
curl -X POST http://localhost/api/simulator/start

# Check simulation status
curl http://localhost/api/simulator/status
```

---

## 🗂️ Project Structure

```
ai-store-system/
├── docker-compose.yml        # Orchestrates all containers
├── .env                      # Environment variables
├── infrastructure/
│   └── init.sql              # Database schema (auto-runs on first start)
├── gateway/
│   └── nginx.conf            # Nginx reverse-proxy config
├── frontend/                 # Next.js 14 dashboard
│   ├── app/                  # App Router pages & components
│   ├── package.json
│   └── Dockerfile
├── services/
│   ├── ai-service/           # LLM proxy (Ollama / Llama 3)
│   ├── api-gateway/          # Central API router
│   ├── customer-service/     # Customer CRUD + AI persona generation
│   ├── product-service/      # Product catalog + AI descriptions
│   ├── order-service/        # Order processing
│   └── simulator-service/    # AI-driven simulation engine
├── shared/                   # Shared utilities across services
└── data-pipeline/            # Go ETL: API → Snowflake
    ├── main.go
    └── .env.template          # Snowflake credentials template
```

---

## 🔧 Configuration

All configuration is in the root **`.env`** file:

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_DB` | `ai_store` | Database name |
| `POSTGRES_USER` | `ai_store_user` | Database user |
| `POSTGRES_PASSWORD` | *(set in `.env`)* | Database password |
| `REDIS_HOST` | `redis` | Redis hostname (Docker service name) |
| `OLLAMA_URL` | `http://host.docker.internal:11434` | Ollama API endpoint |
| `OLLAMA_MODEL` | `llama3` | LLM model to use |

---

## 📊 Data Pipeline (Optional)

A **Go-based ETL pipeline** extracts data from the running API, transforms it to NDJSON, and loads it into **Snowflake** for analytics.

### Setup

```bash
cd data-pipeline
cp .env.template .env
# Fill in your Snowflake credentials in .env
```

### Run

```bash
go run main.go
```

> **Note:** The API services must be running (`docker-compose up`) before executing the pipeline.

---

## 🛑 Stopping the System

```bash
# Stop all containers (keeps data volumes)
docker-compose down

# Stop and remove all data
docker-compose down -v
```

---

## 📝 API Quick Reference

All APIs are accessible through the gateway at `http://localhost/api/`.

| Endpoint | Method | Description |
|---|---|---|
| `/api/customers` | GET | List all customers |
| `/api/customers` | POST | Create a customer |
| `/api/products` | GET | List all products |
| `/api/products` | POST | Create a product |
| `/api/orders` | GET | List all orders |
| `/api/orders` | POST | Place an order |
| `/api/simulator/start` | POST | Start an AI simulation run |
| `/api/simulator/status` | GET | Check simulation status |
| `/health` | GET | Gateway health check |

---

## 🧰 Troubleshooting

| Problem | Solution |
|---|---|
| Ollama connection refused | Ensure `ollama serve` is running on the host and port 11434 is accessible |
| Database tables missing | The `init.sql` runs only on the **first** start. To re-initialise: `docker-compose down -v && docker-compose up --build` |
| Port conflict | Check that ports 80, 3000–3006, 5432, and 6379 are free |
| Services restarting | Run `docker-compose logs <service-name>` to inspect errors |

---

## 📄 License

This project is for educational and portfolio purposes.
