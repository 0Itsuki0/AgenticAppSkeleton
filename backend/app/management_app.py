# strands
from strands.session.s3_session_manager import S3SessionManager

# fast api
from fastapi import FastAPI
from fastapi.responses import Response
from fastapi.middleware.cors import CORSMiddleware

import json

from .lib.utils import format_content_block
from .lib.envs import EnvironmentVariable
from .lib.s3 import get_sessions_info, create_or_update_session, delete_session

app = FastAPI(title="Strands Agent Server", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/{user_id}/{session_id}/messages")
async def list_messages_handler(user_id: str, session_id: str) -> Response:
    """
    Endpoint for getting messages of an existing session.
    """

    session_manager = S3SessionManager(
        session_id=session_id,
        prefix=user_id,
        bucket=EnvironmentVariable.S3_BUCKET_NAME,
        region_name=EnvironmentVariable.REGION_NAME
    )

    messages = session_manager.list_messages(session_id=session_id, agent_id=EnvironmentVariable.AGENT_ID, limit=None, offset=0)
    messages = [{
        "message": {
            "role": m.message["role"],
            "content": format_content_block(m.message["content"])
        },
        "redact_message": m.redact_message,
        "id": m.message_id,
        "created_at": m.created_at,
        "updated_at": m.updated_at
    } for m in messages]

    return Response(
        content=json.dumps({
            "messages": messages,
            "session_id": session_id
        }),
        media_type="application/json"
    )


@app.get("/{user_id}")
async def get_sessions_handler(user_id: str) -> Response:
    """
    Get session metadata for all sessions.
    """
    sessions_dict = get_sessions_info(user_id=user_id)
    sessions = [{
        "session_id": k,
        "name": v["name"],
        "updated_at": v["updated_at"]
    } for k, v in sessions_dict.items()]
    return Response(
        content=json.dumps({
            "sessions": sessions,
        }),
        media_type="application/json"
    )


@app.delete("/{user_id}/{session_id}")
async def delete_session_handler(user_id: str, session_id: str) -> Response:
    """
    Delete a sessoin from the sessions metadata.
    """
    delete_session(user_id=user_id, session_id=session_id)
    return Response(
        content=json.dumps({
            "session_id": session_id,
        }),
        media_type="application/json"
    )


@app.post("/{user_id}/{session_id}")
async def new_session_handler(user_id: str, session_id: str, name: str) -> Response:
    """
    Create a new session.
    """
    session_meta = create_or_update_session(user_id=user_id, session_id=session_id, name=name, updated_at=None)
    return Response(
        content=json.dumps({
            "session": {
                "session_id": session_id,
                "name": session_meta["name"],
                "updated_at": session_meta["updated_at"]
            },
        }),
        media_type="application/json"
    )


@app.put("/{user_id}/{session_id}")
async def update_session_handler(user_id: str, session_id: str, name: str) -> Response:
    """
    Update name for an existing sessoin.
    """
    session_meta = create_or_update_session(user_id=user_id, session_id=session_id, name=name, updated_at=None)
    return Response(
        content=json.dumps({
            "session": {
                "session_id": session_id,
                "name": session_meta["name"],
                "updated_at": session_meta["updated_at"]
            },
        }),
        media_type="application/json"
    )


@app.get("/")
async def ping():
    """
    Health check endpoint
    """
    return {"status": "healthy"}
