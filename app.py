import hmac
import os
from typing import Any

import httpx
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse

MODEL = "qwen2.5-coder:14b"
TOKEN = os.environ.get("BRIDGE_TOKEN", "")
OLLAMA_URL = os.environ.get("OLLAMA_URL", "http://127.0.0.1:11434")

app = FastAPI(title="Qwen2.5-Coder 14B Bridge", version="1.0.0")


def check_auth(authorization: str | None) -> None:
    if not TOKEN:
        raise HTTPException(status_code=503, detail="BRIDGE_TOKEN is not configured")
    expected = f"Bearer {TOKEN}"
    if not authorization or not hmac.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="Invalid bearer token")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "model": MODEL}


@app.get("/v1/models")
async def models(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    check_auth(authorization)
    return {
        "object": "list",
        "data": [{"id": MODEL, "object": "model", "owned_by": "local-ollama"}],
    }


@app.post("/v1/chat/completions")
async def chat_completions(
    request: Request,
    authorization: str | None = Header(default=None),
):
    check_auth(authorization)
    payload = await request.json()
    requested_model = payload.get("model", MODEL)
    if requested_model != MODEL:
        raise HTTPException(status_code=400, detail=f"Only {MODEL} is available")

    payload["model"] = MODEL
    stream = bool(payload.get("stream", False))
    client = httpx.AsyncClient(timeout=None)

    if stream:
        async def stream_body():
            try:
                async with client.stream(
                    "POST", f"{OLLAMA_URL}/v1/chat/completions", json=payload
                ) as response:
                    if response.status_code >= 400:
                        body = await response.aread()
                        yield body
                        return
                    async for chunk in response.aiter_raw():
                        if chunk:
                            yield chunk
            finally:
                await client.aclose()

        return StreamingResponse(stream_body(), media_type="text/event-stream")

    try:
        response = await client.post(
            f"{OLLAMA_URL}/v1/chat/completions", json=payload
        )
        return JSONResponse(
            status_code=response.status_code,
            content=response.json() if response.content else {},
        )
    finally:
        await client.aclose()
