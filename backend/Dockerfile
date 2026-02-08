FROM python:3.11-slim-bookworm as builder

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update && \
    apt-get install -y --no-install-recommends gcc libpq-dev && \
    rm -rf /var/lib/apt/lists/*

COPY pyproject.toml .
# Create a dummy file to allow installation of dependencies only
RUN touch README.md

# We construct requirements from pyproject.toml or just install .
# Since we don't have a lock file yet, we trust pyproject.toml
# Installing build tools
RUN pip install --upgrade pip

# Install dependencies into a virtual environment or system (since it's a container)
# We'll install directly to system for simplicity in this stage, or use a venv.
# Let's use a venv for clean multi-stage copy.
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

# Install dependencies
# We can use a trick to install dependencies without source code first for caching:
# But since we only have pyproject.toml, `pip install .` might need the source layout.
# If we had requirements.txt it would be easier.
# Let's try to just install the runtime dependencies manually or via `pip install .`
# copying the whole app might break cache invalidation.
# For now, let's copy everything and install, optimization can come later if build is slow.

COPY app ./app
# Copy other files if needed
COPY alembic.ini .
COPY alembic ./alembic

# Install the package in editable mode or just dependencies?
# Let's just install dependencies specified in pyproject.toml
# We can use `pip install .`
RUN pip install .

FROM python:3.11-slim-bookworm

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH"

# Install runtime libs for postgres (libpq)
RUN apt-get update && \
    apt-get install -y --no-install-recommends libpq5 && \
    rm -rf /var/lib/apt/lists/*

# Copy venv from builder
COPY --from=builder /opt/venv /opt/venv

# Copy application code
COPY . .

# Create a non-root user
RUN adduser --disabled-password --gecos '' appuser && \
    chown -R appuser:appuser /app
# USER appuser # Commented out to allow file permissions fix if needed, but best practice is use it.
# Let's stick to root for simplicity in initial deployment debugging? 
# No, let's use appuser but ensure permissions are right.
USER appuser

# Expose port
EXPOSE 8000

# Command to run: apply migrations, then start server
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
