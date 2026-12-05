"""Defense-in-depth HTTP security headers, body size caps, and sliding-window rate limiting."""

import threading
import time
from collections import defaultdict, deque
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware


class InMemoryRateLimiter:
    """Thread-safe sliding-window per-IP rate limiter (zero external DB needed)."""

    def __init__(self) -> None:
        self._hits: dict[tuple[str, str], deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def is_allowed(self, client_ip: str, bucket: str, max_requests: int, window_seconds: int = 60) -> tuple[bool, int]:
        now = time.monotonic()
        cutoff = now - window_seconds
        key = (client_ip, bucket)
        with self._lock:
            dq = self._hits[key]
            while dq and dq[0] < cutoff:
                dq.popleft()
            if len(dq) >= max_requests:
                retry_after = max(1, int(window_seconds - (now - dq[0])))
                return False, retry_after
            dq.append(now)
            # Evict stale empty keys occasionally to keep memory bounded
            if len(self._hits) > 2000:
                stale = [k for k, v in self._hits.items() if not v or v[-1] < cutoff]
                for k in stale:
                    del self._hits[k]
            return True, 0

    def clear(self) -> None:
        with self._lock:
            self._hits.clear()


rate_limiter = InMemoryRateLimiter()


class SecurityMiddleware(BaseHTTPMiddleware):
    """Enforces security headers, max request sizes, and per-endpoint rate limits."""

    def __init__(
        self,
        app,
        analyze_rpm: int = 60,
        document_rpm: int = 10,
        max_json_bytes: int = 32_768,
        max_doc_bytes: int = 8_500_000,
    ) -> None:
        super().__init__(app)
        self.analyze_rpm = analyze_rpm
        self.document_rpm = document_rpm
        self.max_json_bytes = max_json_bytes
        self.max_doc_bytes = max_doc_bytes

    async def dispatch(self, request: Request, call_next):
        path = request.url.path
        forwarded_for = request.headers.get("x-forwarded-for", "")
        if forwarded_for:
            client_ip = forwarded_for.split(",")[0].strip() or "unknown"
        else:
            client_ip = request.client.host if request.client else "unknown"

        # 1. Enforce strict Content-Length caps before reading large payloads
        content_len_hdr = request.headers.get("content-length")
        if content_len_hdr is not None:
            try:
                content_len = int(content_len_hdr)
            except ValueError:
                return JSONResponse({"detail": "Invalid Content-Length header."}, status_code=400)
            limit = self.max_doc_bytes if path == "/api/analyze-document" else self.max_json_bytes
            if content_len > limit:
                return JSONResponse({"detail": "Request payload too large."}, status_code=413)

        # 2. Enforce per-IP sliding-window rate limits on AI/detection endpoints
        if request.method == "POST" and path in ("/api/analyze", "/api/analyze-sms"):
            bucket = "analyze" if path == "/api/analyze" else "analyze_sms"
            allowed, retry = rate_limiter.is_allowed(client_ip, bucket, self.analyze_rpm, 60)
            if not allowed:
                return JSONResponse(
                    {"detail": "Too many requests. Please wait a moment."},
                    status_code=429,
                    headers={"Retry-After": str(retry)},
                )
        elif request.method == "POST" and path == "/api/analyze-document":
            allowed, retry = rate_limiter.is_allowed(client_ip, "document", self.document_rpm, 60)
            if not allowed:
                return JSONResponse(
                    {"detail": "Too many document scans. Please wait a moment."},
                    status_code=429,
                    headers={"Retry-After": str(retry)},
                )

        response = await call_next(request)

        # 3. Attach defense-in-depth HTTP security headers
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers["Permissions-Policy"] = "camera=(), geolocation=(), microphone=(self)"
        if path.startswith("/api/") or path == "/health":
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
            response.headers["Cache-Control"] = "no-store"
        else:
            response.headers["Content-Security-Policy"] = (
                "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
                "img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'"
            )

        return response
