// `npm run local`: run against a Postgres you already have (DATABASE_URL in .env).
// Applies migrations, seeds demo data the first time, then starts the dev server.
import { execSync } from "node:child_process";
import { existsSync, copyFileSync } from "node:fs";

if (!existsSync(".env")) {
  copyFileSync(".env.example", ".env");
  console.log("Created .env from .env.example");
}
const run = (cmd) => execSync(cmd, { stdio: "inherit" });
run("npx prisma migrate deploy");
run("npx prisma generate");
run("npx tsx prisma/seed.ts --if-empty");
run("npx next dev -H 0.0.0.0");
