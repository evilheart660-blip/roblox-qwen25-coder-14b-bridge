const BACKEND_STATUS_URL = "https://raw.githubusercontent.com/evilheart660-blip/roblox-qwen25-coder-14b-bridge/main/backend.json";

export const config = { runtime: "nodejs" };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: { message: "Method not allowed" } });
  }

  try {
    const statusResponse = await fetch(`${BACKEND_STATUS_URL}?_=${Date.now()}`, {
      cache: "no-store",
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(10000),
    });

    if (!statusResponse.ok) {
      return res.status(503).json({ error: { message: "Qwen backend is not registered yet" } });
    }

    const status = await statusResponse.json();
    if (typeof status.url !== "string" || !status.url) {
      return res.status(503).json({ error: { message: "Qwen backend is not active; start the GitHub Actions workflow" } });
    }
    const backend = new URL(status.url);

    if (
      backend.protocol !== "https:" ||
      !backend.hostname.endsWith(".trycloudflare.com") ||
      backend.username ||
      backend.password
    ) {
      return res.status(503).json({ error: { message: "No valid active Qwen backend is registered" } });
    }

    const routeParts = Array.isArray(req.query.path)
      ? req.query.path
      : [req.query.path || ""];
    const route = routeParts.map((part) => encodeURIComponent(String(part))).join("/");
    const target = new URL(`/v1/${route}`, backend);
    target.search = new URL(req.url, "https://vercel.invalid").search;

    const headers = new Headers();
    if (req.headers.authorization) headers.set("authorization", req.headers.authorization);
    if (req.headers["content-type"]) headers.set("content-type", req.headers["content-type"]);
    if (req.headers.accept) headers.set("accept", req.headers.accept);

    const options = {
      method: req.method,
      headers,
      signal: AbortSignal.timeout(285000),
      cache: "no-store",
    };

    if (req.method === "POST") {
      if (req.body !== undefined) {
        options.body = Buffer.isBuffer(req.body) || typeof req.body === "string"
          ? req.body
          : JSON.stringify(req.body);
      } else {
        const chunks = [];
        for await (const chunk of req) chunks.push(Buffer.from(chunk));
        options.body = Buffer.concat(chunks);
      }
    }

    const upstream = await fetch(target, options);
    res.statusCode = upstream.status;

    for (const name of ["content-type", "cache-control", "x-request-id"]) {
      const value = upstream.headers.get(name);
      if (value) res.setHeader(name, value);
    }
    res.setHeader("Cache-Control", "no-store");

    if (!upstream.body) return res.end();

    for await (const chunk of upstream.body) {
      if (!res.write(Buffer.from(chunk))) {
        await new Promise((resolve) => res.once("drain", resolve));
      }
    }
    return res.end();
  } catch (error) {
    const message = error?.name === "TimeoutError"
      ? "Gateway timed out while waiting for Qwen"
      : "Qwen backend is currently unreachable";
    if (!res.headersSent) {
      return res.status(502).json({ error: { message } });
    }
    return res.end();
  }
}
