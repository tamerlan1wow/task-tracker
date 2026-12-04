# Task Tracker

Task Tracker is a student planner for organizing courses, assignments, and deadlines. It includes a calendar, time tracking, notes, and reminders. The app uses Next.js, Prisma, and PostgreSQL.

## Run with Docker

Start Docker Desktop. In the project folder, create a file named `.env.docker.local` with the following settings. Replace both placeholders with different random values made up of letters and numbers.

```dotenv
DB_PASSWORD=replaceWithRandomDatabasePassword
AUTH_SECRET=replaceWithRandomSessionSecret
```

```powershell
docker compose --env-file .env.docker.local up -d --build
```

Open [http://localhost:3001](http://localhost:3001). Docker Compose starts the app and PostgreSQL and applies the database migrations.

## Run locally

Use Node.js 22 and a running PostgreSQL instance. Copy `.env.example` to `.env` and set `DATABASE_URL` and `AUTH_SECRET`.

```powershell
npm ci
npm run db:generate
npm run db:migrate
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
