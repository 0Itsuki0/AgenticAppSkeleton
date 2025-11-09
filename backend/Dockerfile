# Use uv's ARM64 Python base image
FROM --platform=linux/arm64 ghcr.io/astral-sh/uv:python3.13-bookworm-slim

COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:0.9.1 /lambda-adapter /opt/extensions/lambda-adapter
WORKDIR /var/task

# Copy uv files
COPY pyproject.toml uv.lock ./

# Install dependencies
RUN uv sync --frozen --no-cache

# Copy soure files
COPY app/ ./app

# Expose port
EXPOSE 8080
# ENV AWS_LWA_PORT="8080"
# ENV AWS_LWA_READINESS_CHECK_PATH = "/ping"

# Run application
CMD ["uv", "run", "uvicorn", "app.agent_app:app", "--host", "0.0.0.0", "--port", "8080"]
