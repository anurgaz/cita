from fastapi import FastAPI
from app.core.config import settings
from app.api.v1.api import api_router

app = FastAPI(
    title=settings.PROJECT_NAME, 
    openapi_url=f"{settings.API_V1_STR}/openapi.json"
)

from fastapi.middleware.cors import CORSMiddleware

# Set all CORS enabled origins
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    # Default for dev if not set
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://localhost:3000"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

app.include_router(api_router, prefix=settings.API_V1_STR)

# Serve React Frontend (Static Files)
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import os

# Mount static assets (JS, CSS, images)
# We expect the frontend build to be at /app/static
static_dir = "/app/static"

if os.path.exists(static_dir):
    # Mount /assets specifically if your Vite build acts that way, 
    # but usually `dist` has `assets` folder inside.
    # If we mount /app/static to /, it might capture everything.
    # Better: Mount /assets to /assets, and catch-all for index.html
    
    # Check if 'assets' dir exists
    if os.path.exists(os.path.join(static_dir, "assets")):
        app.mount("/assets", StaticFiles(directory=os.path.join(static_dir, "assets")), name="assets")

    # Serve other static files (favicon, etc) if needed, or just catch-all?
    # A catch-all for "everything else" to return index.html is tricky with StaticFiles mounted at root.
    # Common pattern: 
    # 1. API routes (already included)
    # 2. Specific static mounts (/assets)
    # 3. Catch-all -> index.html
    
    @app.get("/{full_path:path}")
    async def serve_spa(full_path: str):
        # Allow internal files if they exist in static root (failsafe)
        # But mostly we just want index.html for unknown routes
        
        # Check if file exists in static_dir
        file_path = os.path.join(static_dir, full_path)
        if os.path.isfile(file_path):
             return FileResponse(file_path)
             
        # Otherwise return index.html
        index_path = os.path.join(static_dir, "index.html")
        if os.path.exists(index_path):
            return FileResponse(index_path)
        
        return {"error": "Frontend not found"}
else:
    @app.get("/")
    async def root():
        return {"message": "Cita Backend V2 (Frontend not mounted)", "docs": "/docs"}

@app.get("/health")
async def health_check():
    return {"status": "ok", "db": "not_checked_yet"}
