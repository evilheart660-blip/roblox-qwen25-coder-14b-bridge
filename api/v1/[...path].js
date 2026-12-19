const BACKEND_STATUS_URL = "https://api.github.com/repos/evilheart660-blip/roblox-qwen25-coder-14b-bridge/contents/backend.json";

export const config = { runtime: "nodejs" };

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: { message: "Method not allowed" } });
  }

  try {
    const statusResponse = await fetch(`${BACKEND_STATUS_URL}?ref=main&nocache=${Date.now()}`, {
      cache: "no-store",
      headers: {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Cache-Control": "no-cache",
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!statusResponse.ok) {
      return res.status(503).json({ error: { message: "Could not read the active Qwen backend registry from GitHub" } });
    }

    const githubFile = await statusResponse.json();
    if (typeof githubFile.content !== "string" || githubFile.encoding !== "base64") {
      return res.status(503).json({ error: { message: "GitHub returned an invalid backend registry" } });
    }

    const registryText = Buffer.from(githubFile.content.replace(/\\n/g, ""), "base64").toString("utf8");
    const status = JSON.parse(registryText);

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

    // Derive the route from the actual request URL. This works even when
    // the platform does not populate req.query.path for the catch-all route.
    const incoming = new URL(req.url, "https://vercel.invalid");
    const prefix = "/api/v1/";
    if (!incoming.pathname.startsWith(prefix)) {
      return res.status(404).json({ error: { message: "Unknown API route" } });
    }
    const routePath = incoming.pathname.slice(prefix.length);
    const target = new URL(`/v1/${routePath}`, backend);
    target.search = incoming.search;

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
