"""APEX LIVE FastAPI application entrypoint."""

from __future__ import annotations

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes.telemetry import router as telemetry_router
from app.core.config import get_settings
from app.models.telemetry import ApiErrorDetail, ApiErrorResponse
from app.providers.openf1 import UpstreamError


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="APEX LIVE API",
        description="Historical Formula 1 telemetry & replay backend powered by OpenF1.",
        version="0.1.0",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.frontend_origin, "http://127.0.0.1:3000"],
        allow_credentials=False,
        allow_methods=["GET"],
        allow_headers=["*"],
    )

    @app.exception_handler(UpstreamError)
    async def upstream_error_handler(_request: Request, exc: UpstreamError) -> JSONResponse:
        payload = ApiErrorResponse(
            error=ApiErrorDetail(
                code=exc.code,
                message=exc.message,
                retryable=exc.retryable,
            )
        )
        return JSONResponse(status_code=exc.status_code, content=payload.model_dump())

    @app.exception_handler(Exception)
    async def generic_error_handler(_request: Request, _exc: Exception) -> JSONResponse:
        payload = ApiErrorResponse(
            error=ApiErrorDetail(
                code="INTERNAL_ERROR",
                message="An unexpected internal server error occurred.",
                retryable=False,
            )
        )
        return JSONResponse(status_code=500, content=payload.model_dump())

    app.include_router(telemetry_router)
    return app


app = create_app()
