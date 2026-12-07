"""FastAPI application entrypoint for InsightHub."""

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.customer_analysis import router as customer_analysis_router
from app.api.dashboard import router as dashboard_router
from app.api.demo import router as demo_router
from app.api.forecast import router as forecast_router
from app.api.health import router as health_router
from app.api.insights import router as insights_router
from app.api.records import router as records_router
from app.api.sales_analysis import router as sales_analysis_router
from app.api.upload import router as upload_router
from app.core.config import settings


def create_app() -> FastAPI:
    """Create and configure the FastAPI application instance."""
    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.VERSION,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health_router, prefix=settings.API_PREFIX)
    application.include_router(upload_router, prefix=settings.API_PREFIX)
    application.include_router(demo_router, prefix=settings.API_PREFIX)
    application.include_router(dashboard_router, prefix=settings.API_PREFIX)
    application.include_router(sales_analysis_router, prefix=settings.API_PREFIX)
    application.include_router(customer_analysis_router, prefix=settings.API_PREFIX)
    application.include_router(forecast_router, prefix=settings.API_PREFIX)
    application.include_router(insights_router, prefix=settings.API_PREFIX)
    application.include_router(records_router, prefix=settings.API_PREFIX)

    @application.get("/")
    async def root() -> dict[str, str]:
        """Root endpoint."""
        return {
            "application": settings.APP_NAME,
            "version": settings.VERSION,
        }

    return application


app = create_app()


if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=settings.RELOAD,
    )
