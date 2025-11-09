import boto3

import json
from typing import cast
from datetime import datetime, timezone

from fastapi import HTTPException

from .envs import EnvironmentVariable

from .custom_types import SessionDict, SessionMetadata

s3_client = boto3.client('s3', region_name=EnvironmentVariable.REGION_NAME)

SESSIONS_META_FILENAME = "sessions.json"

def get_sessions_info(user_id: str) -> SessionDict:
    """
    Get Sessions Metadata.

    Returns:
        session_dict: A dictionary of session id and metadata
    """
    try:
        response = s3_client.get_object(Bucket=EnvironmentVariable.S3_BUCKET_NAME, Key=metadata_file_key(user_id=user_id))
        content = response["Body"].read().decode("utf-8")
        return cast(SessionDict, json.loads(content))
    except s3_client.exceptions.NoSuchKey as e:
        return dict()
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to read sessions metadata: {e}"
        )


def create_or_update_session(user_id: str, session_id: str, name: str | None, updated_at: datetime | None) -> SessionMetadata:
    """
    Add a sessoin to the sessions metadata.
    """
    sessions = get_sessions_info(user_id=user_id)

    if sessions.get(session_id) is not None:
        session_meta = sessions[session_id]
        if name is not None:
            session_meta["name"] = name
        if updated_at is not None:
            session_meta["updated_at"] = updated_at.isoformat()

    else:
        name = name if name is not None else session_id
        updated_at = updated_at if updated_at is not None else datetime.now(timezone.utc)
        session_meta = SessionMetadata(name=name, updated_at=updated_at.isoformat())

    sessions[session_id] = session_meta
    write_sessions_info(user_id=user_id, sessions_info=sessions)
    return session_meta


def delete_session(user_id: str, session_id: str):
    """
    Delete a sessoin from the sessions metadata.
    """
    sessions = get_sessions_info(user_id=user_id)
    if session_id in sessions:
        del sessions[session_id]
    write_sessions_info(user_id=user_id, sessions_info=sessions)


def write_sessions_info(user_id: str, sessions_info: SessionDict):
    """
    Write session info to S3.
    """
    try:
        content = json.dumps(sessions_info, indent=2, ensure_ascii=False)
        s3_client.put_object(
            Bucket=EnvironmentVariable.S3_BUCKET_NAME, Key=metadata_file_key(user_id=user_id), Body=content.encode("utf-8"), ContentType="application/json"
        )
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to write sessions metadata: {e}"
        )



def metadata_file_key(user_id: str) -> str:
    """
    Create object key for sessions metadata.
    """
    return f"{user_id}/{SESSIONS_META_FILENAME}"