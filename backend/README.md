# Set Up Virtual Environment

```bash
uv venv
source .venv/bin/activate
```

# Install dependencies

```bash
uv sync
```


# Test locally

Run the application:

```bash
uv run uvicorn app.agent_app:app --host 0.0.0.0 --port 8080
uv run uvicorn app.management_app.index:app --host 0.0.0.0 --port 8081
```

# Test With Docker

## Build the image
```basj
docker buildx create --use
docker buildx build --platform linux/arm64 -t backend-agent:arm64 --load .
```

## run docker
```bash
docker run --platform linux/arm64 -p 8080:8080 \
  -e AWS_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID" \
  -e AWS_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY" \
  -e AWS_SESSION_TOKEN="$AWS_SESSION_TOKEN" \
  -e AWS_REGION="$AWS_REGION" \
  backend-agent:arm64

docker run --platform linux/arm64 -p 8081:8081 \
  -e AWS_ACCESS_KEY_ID="$AWS_ACCESS_KEY_ID" \
  -e AWS_SECRET_ACCESS_KEY="$AWS_SECRET_ACCESS_KEY" \
  -e AWS_SESSION_TOKEN="$AWS_SESSION_TOKEN" \
  -e AWS_REGION="$AWS_REGION" \
  backend-agent:arm64 uv run uvicorn app.management_app:app --host 0.0.0.0 --port 8081
```