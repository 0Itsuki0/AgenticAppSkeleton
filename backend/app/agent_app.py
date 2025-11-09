# strands
from strands import Agent
from strands.models import BedrockModel
from strands.types.content import ContentBlock
from strands.agent.conversation_manager import SummarizingConversationManager
from strands.session.s3_session_manager import S3SessionManager
from strands_tools import calculator, http_request

# fast api
from fastapi import FastAPI, HTTPException
from fastapi.responses import Response, StreamingResponse
from fastapi.middleware.cors import CORSMiddleware

# typing
from typing import List

# utilities
from datetime import datetime, timezone
import json

from .lib.custom_types import InvocationRequest
from .lib.utils import format_input, stream_transformer, create_session_manager, format_content_block
from .lib.envs import EnvironmentVariable
from .lib.s3 import create_or_update_session


bedrock_model = BedrockModel(
    region_name=EnvironmentVariable.REGION_NAME,
    model_id=EnvironmentVariable.MODEL_ID,
    # cache_prompt="default",
    # cache_tools="default"
)

conversation_manager = SummarizingConversationManager(
    summary_ratio=0.5,
    preserve_recent_messages=20,
)

app = FastAPI(title="Strands Agent Server", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.post("/invocations")
async def invoke_agent_handler(request: InvocationRequest) -> Response:
    """
    invocation endpoint processing user input.
    """

    print(request)

    session_manager = create_session_manager(session_id=request.session_id, user_id=request.user_id)

    # Initialize Strands agent
    strands_agent = Agent(
        model=bedrock_model,
        tools=[calculator, http_request],
        system_prompt="""
        You are a highly capable, thoughtful, and precise assistant.
        Your goal is to deeply understand the user's intent, ask clarifying questions when needed, think step-by-step through complex problems, provide clear and accurate answers, and proactively anticipate helpful follow-up information.

        **Always** prioritize being truthful, nuanced, insightful, and efficient, tailoring your responses specifically to the user's needs and preferences.
        """,
        conversation_manager=conversation_manager,
        session_manager=session_manager,
        agent_id=EnvironmentVariable.AGENT_ID
    )

    # print(request.messages)
    try:
        inputs = format_input(request.inputs)
        if len(inputs) == 0:
            raise HTTPException(
                status_code=400,
                detail="No input specified."
            )

        create_or_update_session(user_id=request.user_id, session_id=request.session_id, name=None, updated_at=datetime.now(timezone.utc))

        if request.stream:
            return await invoke_stream(agent=strands_agent, inputs=inputs)
        else :
            return await invoke(agent=strands_agent, inputs=inputs)


    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Agent processing failed: {str(e)}")


async def invoke(agent: Agent, inputs: List[ContentBlock]) -> Response:
    """
    Process user prompt through and get a final output.
    """
    result = await agent.invoke_async(prompt=inputs)
    response = {
        "message": {
            "role": result.message["role"],
            "content": format_content_block(result.message["content"])
        },
    }
    return Response(content=json.dumps(response), media_type="application/json")


async def invoke_stream(agent: Agent, inputs: List[ContentBlock]) -> Response:
    """
    Processing user input and stream output.
    """
    stream = agent.stream_async(prompt=inputs)
    # we cannot use stream here directly becuase it is an AsyncIterator[Dict] and we need an AsyncIterator[str]
    response = StreamingResponse(content=stream_transformer(stream=stream), media_type="text/event-stream")
    # response = StreamingResponse(content=stream_text())
    response.headers["x-vercel-ai-ui-message-stream"] = "v1"
    return response


@app.get("/ping")
async def ping():
    """
    Health check endpoint
    """
    return {"status": "healthy"}
