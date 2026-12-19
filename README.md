# Qwen2.5-Coder 14B Bridge

An authenticated OpenAI-compatible API for `qwen2.5-coder:14b`. Ollama runs on a temporary GitHub Actions runner; a Vercel Function provides a stable gateway URL.

## One-time setup

1. In the GitHub repository, keep the existing `BRIDGE_TOKEN` Actions secret.
2. Import this repository into your personal Vercel Hobby account and deploy it.
3. The Vercel gateway URL is `https://YOUR-PROJECT.vercel.app/api/v1`.
4. Start **Actions → Start Qwen2.5-Coder 14B Bridge → Run workflow**.
5. The workflow publishes the current temporary Cloudflare tunnel URL to `backend.json`. The Vercel gateway reads that registry and forwards authenticated requests to the active backend.

## OpenAI-compatible API

- Base URL: `https://YOUR-PROJECT.vercel.app/api/v1`
- Model: `qwen2.5-coder:14b`
- Chat: `POST /chat/completions`
- Models: `GET /models`
- API key: the same value stored in the GitHub `BRIDGE_TOKEN` secret.

Example:
```bash
curl "https://YOUR-PROJECT.vercel.app/api/v1/chat/completions" \
  -H "Authorization: Bearer $BRIDGE_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"model":"qwen2.5-coder:14b","messages":[{"role":"user","content":"Write a Python hello-world program"}]}'
```

## Limitations

- Vercel provides the stable gateway hostname; it does not host the Qwen model.
- GitHub-hosted runners stop after six hours. Starting a new workflow downloads the model again and publishes a new backend URL.
- During runner restarts, the stable Vercel URL remains the same but Qwen may be unavailable.
- The registry contains only the public tunnel URL, never the API token.
- Vercel Hobby Functions have a maximum duration of five minutes. Very long generations can time out.
