import { execFileSync, spawn, type ChildProcess } from "node:child_process";

const PORT = 4322;
export const BASE_URL = `http://localhost:${PORT}`;

let server: ChildProcess | undefined;

async function waitUntilResponds(timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${BASE_URL}/`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`astro preview не ответил на ${BASE_URL} за ${timeoutMs} мс`);
}

export async function setup(): Promise<void> {
  server = spawn(
    process.execPath,
    ["node_modules/astro/bin/astro.mjs", "preview", "--port", String(PORT)],
    { stdio: "ignore", detached: true },
  );
  await waitUntilResponds(30000);
}

export async function teardown(): Promise<void> {
  const listeners = execFileSync("lsof", ["-t", `-iTCP:${PORT}`, "-sTCP:LISTEN"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean);
  for (const pid of listeners) process.kill(Number(pid), "SIGTERM");
  server?.unref();
}
