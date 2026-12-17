# Qwen2.5-Coder 14B Bridge

A single-model, authenticated OpenAI-compatible API bridge for `qwen2.5-coder:14b` running with Ollama on a GitHub Actions runner.

## Setup

1. Open **Settings → Secrets and variables → Actions** in this repository.
2. Add a repository secret named `BRIDGE_TOKEN` with a long random value. Do not commit the token.
3. Open **Actions → Start Qwen2.5-Coder 14B Bridge → Run workflow**.
4. Wait for the workflow log line containing the temporary `https://....trycloudflare.com` URL.
5. Use that URL as the OpenAI-compatible base URL, with `/v1` appended. Use the exact same value you saved as `BRIDGE_TOKEN` as the API key.

## API

- Base URL: `https://YOUR-TEMPORARY-TUNNEL.trycloudflare.com/v1`
- Model: `qwen2.5-coder:14b`
- Chat: `POST /v1/chat/completions`
- Models: `GET /v1/models`
- Health: `GET /health`

Example request:

```bash
curl "$BRIDGE_BASE_URL/chat/completions" \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model":"qwen2.5-coder:14b","messages":[{"role":"user","content":"Write a Python hello-world program"}]}'
```

## Important

- This repository runs only `qwen2.5-coder:14b`; it does not add other models.
- The tunnel URL is temporary and changes on a new workflow run.
- The bridge requires the bearer token. Keep the repository secret private and never paste it into public issues or logs.
- Stop the workflow from the Actions run page when finished. GitHub-hosted runners are temporary; this is not a permanent server.
- The model is downloaded by the workflow onto the runner. It is not stored in this Git repository.
