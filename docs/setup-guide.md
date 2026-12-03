# DealDrop: Setup Guide

One repository with npm workspaces.
```
dealdrop/
  apps/
    web/             React frontend
    api/             Express API
    worker/          BullMQ jobs
    payment-mock/    fake payment service (own store)
  packages/
    db/              Prisma schema, migrations, client, stock transactions
    shared/          types, validation schemas, error codes
  scripts/           seed, load
  docs/
```
Commands are for a bash terminal (on Windows, use Git Bash). Run them from the `dealdrop/` root.

## Step 1: Install tools
Node.js 22 LTS (22.12 or newer), Git, Docker Desktop (running), VS Code.
```bash
node -v && git --version && docker compose version
```

## Step 2: Repository and workspaces
```bash
mkdir dealdrop && cd dealdrop
git init -b main
mkdir -p apps/{api,worker,payment-mock}/src packages/{db,shared}/src packages/db/prisma scripts docs
mkdir -p apps/api/src/{modules,policies,middleware} apps/worker/src/jobs
```
`package.json`
```json
{
  "name": "dealdrop",
  "private": true,
  "type": "module",
  "workspaces": ["apps/*", "packages/*"]
}
```
`.gitignore`
```
node_modules/
dist/
.env
*.log
```
`.env.example` (then run `cp .env.example .env`)
```
POSTGRES_USER=dealdrop
POSTGRES_PASSWORD=change_me_locally
POSTGRES_DB=dealdrop
DATABASE_URL=postgresql://dealdrop:change_me_locally@localhost:5432/dealdrop
REDIS_URL=redis://localhost:6379
PORT=3000
```
`tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["apps/api", "apps/worker", "apps/payment-mock", "packages", "scripts"]
}
```
Put your documents in `docs/` and create `docs/ai-usage.md`.

## Step 3: Package files
`packages/shared/package.json`
```json
{ "name": "@dealdrop/shared", "version": "1.0.0", "type": "module", "exports": "./src/index.ts" }
```
`packages/shared/src/index.ts`
```ts
export const QUEUE_NAME = 'maintenance';
```
`packages/db/package.json`
```json
{
  "name": "@dealdrop/db",
  "version": "1.0.0",
  "type": "module",
  "exports": "./src/index.ts",
  "scripts": { "generate": "prisma generate" }
}
```
`apps/api/package.json`
```json
{
  "name": "@dealdrop/api",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx watch --env-file-if-exists=../../.env src/index.ts",
    "start": "tsx src/index.ts"
  },
  "dependencies": { "@dealdrop/db": "*", "@dealdrop/shared": "*" }
}
```
`apps/worker/package.json`: the same as the API, with `"name": "@dealdrop/worker"`.

`apps/payment-mock/package.json`: the same scripts, with `"name": "@dealdrop/payment-mock"` and **no** `dependencies` block. It must not use your database package.

## Step 4: Install dependencies
```bash
npm install
npm i -D typescript vitest supertest @types/node @types/supertest
npm i tsx
npm i express bcrypt cookie-parser zod ioredis pino -w @dealdrop/api
npm i -D @types/express @types/bcrypt @types/cookie-parser
npm i bullmq pino -w @dealdrop/worker
npm i express -w @dealdrop/payment-mock
npm i @prisma/client@7 @prisma/adapter-pg@7 dotenv -w @dealdrop/db
npm i -D prisma@7 -w @dealdrop/db
npm i zod -w @dealdrop/shared
```

## Step 5: Start PostgreSQL and Redis
`docker-compose.yml`
```yaml
services:
  postgres:
    image: postgres:17-alpine
    environment:
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
      POSTGRES_DB: ${POSTGRES_DB}
    ports: ["5432:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB}"]
      interval: 5s
      retries: 10
  redis:
    image: redis:7-alpine
    ports: ["6379:6379"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      retries: 10
volumes:
  pgdata:
```
```bash
docker compose up -d
docker compose ps      # both should become "healthy"
```
If port 5432 is busy, use `"5433:5432"` and change the port in `DATABASE_URL`.

## Step 6: Database package
Copy `schema.prisma` into `packages/db/prisma/`.

`packages/db/prisma.config.ts`
```ts
import { config } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'prisma/config';

config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: {
    // fallback lets "prisma generate" run during the Docker build
    url: process.env.DATABASE_URL ?? 'postgresql://x:x@localhost:5432/x',
  },
});
```
`packages/db/src/index.ts`
```ts
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
export const prisma = new PrismaClient({ adapter });
```
```bash
cd packages/db
npx prisma migrate dev --create-only --name init
```
Paste the contents of `constraints.sql` at the **end** of `prisma/migrations/<timestamp>_init/migration.sql`, then:
```bash
npx prisma migrate dev
npx prisma generate
cd ../..
docker compose exec postgres psql -U dealdrop -d dealdrop -c "\d deals"
```
The last command should list the check constraints.

## Step 7: API, worker and payment mock
`apps/api/src/index.ts`
```ts
import express from 'express';
import { Redis } from 'ioredis';
import { prisma } from '@dealdrop/db';

const app = express();
const redis = new Redis(process.env.REDIS_URL!);
app.use(express.json());

app.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    await redis.ping();
    res.json({ status: 'ok' });
  } catch {
    res.status(503).json({ status: 'unavailable' });
  }
});

app.listen(Number(process.env.PORT ?? 3000), () => console.log('API started'));
```
`apps/worker/src/index.ts`
```ts
import { Queue, Worker } from 'bullmq';
import { QUEUE_NAME } from '@dealdrop/shared';

const connection = { url: process.env.REDIS_URL! };
const queue = new Queue(QUEUE_NAME, { connection });

await queue.upsertJobScheduler('heartbeat', { every: 10000 }, { name: 'heartbeat' });

new Worker(QUEUE_NAME, async (job) => console.log('ran', job.name), { connection });
```
`apps/payment-mock/src/index.ts`
```ts
import express from 'express';

const app = express();
app.use(express.json());
app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.listen(4000, () => console.log('Payment mock on 4000'));
```
Run each in its own terminal, then test:
```bash
npm run dev -w @dealdrop/api
npm run dev -w @dealdrop/worker
npm run dev -w @dealdrop/payment-mock
curl http://localhost:3000/health
```

## Step 8: Frontend
```bash
npm create vite@latest apps/web -- --template react-ts
```
If asked to install and start now, answer No.
```bash
npm pkg set name=@dealdrop/web -w apps/web
npm install
npm i react-router-dom -w @dealdrop/web
```
`apps/web/vite.config.ts`
```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: process.env.API_URL ?? 'http://localhost:3000',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
```

## Step 9: Run everything in Docker
All Node services share one image and differ only by command.

`.dockerignore`
```
**/node_modules
**/dist
.env
.git
```
`Dockerfile` (root)
```dockerfile
FROM node:22-alpine
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run generate -w @dealdrop/db
```
Add under `services:` in `docker-compose.yml`:
```yaml
  migrate:
    build: .
    image: dealdrop-app
    working_dir: /app/packages/db
    command: npx prisma migrate deploy
    environment: &app_env
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      REDIS_URL: redis://redis:6379
    depends_on:
      postgres: { condition: service_healthy }
  api:
    image: dealdrop-app
    pull_policy: never
    command: npm run start -w @dealdrop/api
    environment: *app_env
    ports: ["3000:3000"]
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_healthy }
  worker:
    image: dealdrop-app
    pull_policy: never
    command: npm run start -w @dealdrop/worker
    environment: *app_env
    depends_on:
      migrate: { condition: service_completed_successfully }
      redis: { condition: service_healthy }
  payment-mock:
    image: dealdrop-app
    pull_policy: never
    command: npm run start -w @dealdrop/payment-mock
    ports: ["4000:4000"]
    depends_on:
      migrate: { condition: service_completed_successfully }
  web:
    image: dealdrop-app
    pull_policy: never
    command: npm run dev -w @dealdrop/web -- --host
    environment:
      API_URL: http://api:3000
    ports: ["5173:5173"]
    depends_on: [api]
```
Stop the local processes first (ports clash), then:
```bash
docker compose build migrate
docker compose up
curl http://localhost:3000/health
curl http://localhost:5173/api/health
```
For a fresh clone, put the same two commands (build, then up) in your README, or check that `docker compose up` alone works on your machine.

## Step 10: Commit and push
Create an empty GitHub repository, then:
```bash
git add .
git status            # .env must not be listed
git commit -m "chore: project setup with workspaces, database and docker"
git remote add origin <your-repo-url>
git push -u origin main
```
Better: commit after each step above, so the history shows your progress.

## Done checklist
- [ ] All services start in Docker
- [ ] Both health URLs return ok
- [ ] Worker logs `ran heartbeat`
- [ ] Tables and constraints exist
- [ ] `.env` is not in Git

Still to add later: seed script, environment validation, structured logging, the mock's own store.
