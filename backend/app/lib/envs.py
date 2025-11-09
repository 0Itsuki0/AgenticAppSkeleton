import os
from typing import TypedDict

class EnvironmentVariable(TypedDict):
    """
    Environment variables.

    Attributes:
        MODEL_ID: model id for agent invocation.
        REGION_NAME: region name of the AWS resources.
        S3_BUCKET_NAME: s3 bucket name for preserving session.
        AGENT_ID: agent id to use when preserving session. Optional.
    """
    MODEL_ID = os.getenv("MODEL_ID", "jp.anthropic.claude-haiku-4-5-20251001-v1:0")
    REGION_NAME = os.getenv("REGION_NAME", "ap-northeast-1")
    S3_BUCKET_NAME = os.getenv("S3_BUCKET_NAME", "agent-app-session-database")
    AGENT_ID = os.getenv("AGENT_ID", "default")