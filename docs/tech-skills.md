# Tech Skills

Source of truth: `lib/constants/tech-skills.ts`

## Categories

### Languages
Bash, C#, C++, Dart, Elixir, Go, Java, JavaScript, Kotlin, PHP, Python, Ruby, Rust, Scala, Swift, TypeScript

### Frontend
Angular, Astro, Next.js, Nuxt.js, React, Remix, SolidJS, Svelte, Vue, Vite, Webpack

### Mobile
Expo, Flutter, React Native

### Backend
Django, Express, FastAPI, Laravel, NestJS, Node.js, Rails, Spring Boot

### Databases
Drizzle, DynamoDB, Elasticsearch, MongoDB, MySQL, PostgreSQL, Prisma, Redis, SQLite

### Cloud
AWS, Azure, Firebase, GCP, Supabase

### DevOps / Infra
Ansible, ArgoCD, Docker, Helm, Kubernetes, Linux, Pulumi, Terraform

### CI/CD
CircleCI, GitHub Actions, GitLab CI, Jenkins

### Observability
Datadog, Grafana, Prometheus

### Testing / QA
Cypress, Jest, k6, Playwright, Postman, Selenium, Vitest

### AI / ML
LangChain, PyTorch, TensorFlow

### API
GraphQL, tRPC

---

## Adding a new skill

1. Add the string to the correct category in `TECH_SKILLS_BY_CATEGORY` in `lib/constants/tech-skills.ts` (keep alphabetical order within the category array).
2. Update the relevant category above.
3. `TECH_SKILLS` is derived automatically via `Object.values(...).flat()` — no separate update needed.
4. No migration needed — skills are not stored in the DB, only referenced as string values on `User.skills`.

## Borderline decisions

| Skill | Category | Reason |
|---|---|---|
| Firebase / Supabase | Cloud | BaaS is cloud-hosted infra |
| Drizzle / Prisma | Databases | ORM but DB-adjacent; users searching "Postgres" expect to find ORM users |
| React Native | Mobile | Not Frontend — targets native runtimes |
| Vite / Webpack | Frontend | Build tooling is part of the frontend stack |
