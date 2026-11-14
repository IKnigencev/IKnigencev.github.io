import { preview } from "astro";
import type { PreviewServer } from "astro";

const PORT = 4322;
export const BASE_URL = `http://localhost:${PORT}`;

let server: PreviewServer | undefined;

async function responds(): Promise<boolean> {
  try {
    const response = await fetch(`${BASE_URL}/`);
    return response.ok;
  } catch {
    return false;
  }
}

async function waitUntilResponds(timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await responds()) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`astro preview не ответил на ${BASE_URL} за ${timeoutMs} мс`);
}

async function stopServer(): Promise<void> {
  const running = server;
  server = undefined;
  await running?.stop();
}

export async function setup(): Promise<void> {
  if (await responds()) {
    throw new Error(`Порт ${PORT} уже занят: ${BASE_URL} отвечает до запуска astro preview`);
  }
  server = await preview({ server: { port: PORT } });
  try {
    await waitUntilResponds(30000);
  } catch (error) {
    await stopServer();
    throw error;
  }
}

export async function teardown(): Promise<void> {
  await stopServer();
}
