# JudgeMind

**Multi-Agent AI Debate & Consensus Engine**

JudgeMind is an open-source platform where six AI agent personas debate your proposals and deliver structured verdicts. Built for high-stakes decision making with live streaming, multi-LLM support, and production-grade security.

![JudgeMind](https://img.shields.io/badge/JudgeMind-v1.0.0-accent)
![License](https://img.shields.io/badge/license-MIT-blue)

## Features

- **Six AI Agents**: Investor, Engineer, Ethicist, End User, Skeptic, and Synthesizer
- **4-Round Debate**: Opening positions → Cross-challenges → Rebuttals → Synthesis
- **Live Streaming**: Watch agents argue in real-time via SSE
- **Multi-LLM Support**: Claude, GPT-4, Gemini, Mistral, or any OpenAI-compatible API
- **Structured Verdict**: Quantified scores across 5 dimensions with BUILD/REFINE/ABANDON recommendation
- **Production Security**: AES-256-GCM encryption, JWT auth, rate limiting, XSS protection

## Tech Stack

**Backend**: Node.js, Express, PostgreSQL, Redis, Zod, Winston  
**Frontend**: React 18, Vite, Tailwind CSS, Zustand, React Query, Framer Motion, Recharts  
**Security**: Helmet, CORS, express-rate-limit, DOMPurify, AES-256-GCM

## Quick Start

### Prerequisites

- Node.js 18+
- PostgreSQL 14+
- Redis 7+
- API keys for at least one LLM provider

### Local Development

1. **Clone and setup**:
```bash
git clone <repo-url>
cd judgmind
cp .env.example .env
# Edit .env with your configuration
```

2. **Install dependencies**:
```bash
# Backend
cd backend && npm install

# Frontend
cd ../frontend && npm install
```

3. **Start with Docker (recommended)**:
```bash
docker-compose up
```

Or manually:
```bash
# Start PostgreSQL and Redis
# Then:
cd backend && npm run dev
cd frontend && npm run dev
```

4. **Open**: http://localhost:5173

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `JWT_SECRET` | 64-char hex for JWT signing | Yes |
| `REFRESH_SECRET` | 64-char hex for refresh tokens | Yes |
| `ENCRYPTION_KEY` | 64-char hex (32 bytes) for AES-256-GCM | Yes |
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `REDIS_URL` | Redis connection string | Yes |

Generate secrets:
```bash
openssl rand -hex 64  # For JWT_SECRET and REFRESH_SECRET
openssl rand -hex 32  # For ENCRYPTION_KEY
```

## API Routes

| Method | Route | Auth | Description |
|--------|-------|------|-------------|
| POST | `/api/auth/register` | No | Create account |
| POST | `/api/auth/login` | No | Login |
| POST | `/api/auth/refresh` | No | Refresh token |
| POST | `/api/auth/logout` | Yes | Logout |
| POST | `/api/debate/start` | Yes | Start debate |
| GET | `/api/debate/:id/stream` | Yes | SSE stream |
| GET | `/api/debate/:id` | Yes | Get debate |
| GET | `/api/debates` | Yes | List debates |
| DELETE | `/api/debate/:id` | Yes | Delete debate |
| POST | `/api/debate/:id/share` | Yes | Generate share |
| GET | `/api/share/:token` | No | View shared debate |
| GET | `/api/providers` | Yes | List providers |
| POST | `/api/providers/validate` | Yes | Validate API key |
| GET | `/api/user/settings` | Yes | Get settings |
| PUT | `/api/user/settings` | Yes | Update settings |

## Project Structure

```
judgmind/
├── backend/
│   ├── src/
│   │   ├── agents/        # Orchestrator, personas, factory
│   │   ├── db/            # PostgreSQL & Redis clients
│   │   ├── llm/           # Multi-LLM adapter
│   │   ├── middleware/    # Auth, rate limiting, validation
│   │   ├── routes/        # API routes
│   │   └── utils/         # Encryption, logger, errors
│   └── server.js          # Entry point
├── frontend/
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── lib/           # API client, utils
│   │   ├── pages/         # Route pages
│   │   └── store/         # Zustand stores
│   └── package.json
├── infra/
│   ├── Dockerfile.backend
│   ├── Dockerfile.frontend
│   └── nginx.conf
├── docker-compose.yml
└── .env.example
```

## Security Features

- ✅ AES-256-GCM encryption for LLM keys at rest
- ✅ JWT access tokens (15min) + httpOnly refresh tokens (30d)
- ✅ Helmet security headers + CSP
- ✅ Rate limiting (100 req/15min global, 5 debates/hr per user)
- ✅ DOMPurify XSS sanitization
- ✅ Zod input validation
- ✅ Parameterized SQL queries
- ✅ CORS whitelist

## Deployment

**Frontend**: Vercel  
**Backend**: Railway / Render  
**Database**: Supabase PostgreSQL  
**Cache**: Upstash Redis

```bash
# Deploy backend
cd backend
railway login
railway up

# Deploy frontend
cd frontend
vercel --prod
```

## License

MIT License - see LICENSE file

## Credits

Built for the $20,000 Open Track Hackathon - Multi-Judge Meta-Agent category.
