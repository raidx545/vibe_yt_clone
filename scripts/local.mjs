import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { once } from "node:events";

const root = resolve(".streamtube");
const port = process.env.PORT || "3000";
const databasePort = Number(process.env.STREAMTUBE_DB_PORT || 55432);
const production = process.argv.includes("--production");
if (process.getuid?.() === 0) throw new Error("Run embedded PostgreSQL as a regular user, or use an external PostgreSQL instance.");

await mkdir(root, { recursive: true, mode: 0o700 });
const config = join(root, "local.json");
try {
  await writeFile(config, JSON.stringify({
    secret: randomBytes(48).toString("base64url"),
    password: randomBytes(32).toString("hex"),
  }), { flag: "wx", mode: 0o600 });
} catch (error) {
  if (error.code !== "EEXIST") throw error;
}
const { secret, password } = JSON.parse(await readFile(config, "utf8"));
const { default: EmbeddedPostgres } = await import("embedded-postgres");
const databaseDir = join(root, "postgres");
const pg = new EmbeddedPostgres({
  databaseDir, port: databasePort, user: "streamtube", password, persistent: true,
  authMethod: "scram-sha-256", initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: ["-c", "listen_addresses=127.0.0.1", "-c", "unix_socket_directories="],
  onLog: () => {},
});
const env = {
  ...process.env, DATABASE_URL: `postgresql://streamtube:${password}@127.0.0.1:${databasePort}/streamtube?schema=public`,
  AUTH_SECRET: secret, AUTH_URL: `http://localhost:${port}`, AUTH_TRUST_HOST: "true", MEDIA_STORAGE: "local",
};
let child;
let interrupted = false;

function launch(file, ...args) {
  child = spawn(process.execPath, [file, ...args], { env, stdio: ["ignore", "inherit", "inherit"] });
  return once(child, "exit").then(([code, signal]) => {
    child = undefined;
    if (!interrupted && code !== 0) throw new Error(file + " exited with " + (code ?? signal));
  });
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => { interrupted = true; child?.kill("SIGTERM"); });
}

try {
  if (!existsSync(join(databaseDir, "PG_VERSION"))) await pg.initialise();
  await pg.start();
  const client = pg.getPgClient();
  await client.connect();
  try {
    const result = await client.query("SELECT 1 FROM pg_database WHERE datname = 'streamtube'");
    if (!result.rowCount) await client.query('CREATE DATABASE "streamtube"');
  } finally { await client.end(); }
  if (!interrupted) await launch("node_modules/prisma/build/index.js", "migrate", "deploy");
  if (!interrupted) await launch("node_modules/tsx/dist/cli.mjs", "prisma/seed.ts");
  if (!interrupted) await launch("node_modules/next/dist/bin/next", production ? "start" : "dev", "--hostname", "localhost", "--port", port);
} finally {
  await pg.stop();
}
