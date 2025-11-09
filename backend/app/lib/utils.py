# strands
from fastapi import HTTPException
from strands.types.content import ContentBlock
from strands.session.s3_session_manager import S3SessionManager

# typing
from typing import AsyncIterator, Dict, List

# utilities
import json
import base64
import uuid


# custom types
from .custom_types import InputContentBlock
from .custom_types import EventType, MessageStartPart, TextStartPart, TextDeltaPart, TextEndPart, ToolInputStartPart, ToolInputDeltaPart, ToolInputAvailablePart, ToolOutputAvailablePart, MessageFinishPart, TerminationPart, StreamEventData

# envs
from .envs import EnvironmentVariable


# format user input: convert base 64 encoded media to bytes
def format_input(inputs: List[InputContentBlock]) -> List[ContentBlock]:
    """
    Format input by converting base64 encoded bytes str to bytes.

    Returns:
        inputs: A list of ContentBlock to be used as the agent input.
    """
    new: List[ContentBlock] = []
    for input in inputs:
        if input.get("text") is not None:
            new.append(input)
            continue

        if input.get("image") is not None:
            source = input["image"]["source"]
            base64_encoded = source["base64_enocded_bytes"]
            binary = base64.b64decode(base64_encoded)
            input["image"]["source"]["bytes"] = binary
            new.append(input)
            continue

        if input.get("document") is not None:
            source = input["document"]["source"]
            base64_encoded = source["base64_enocded_bytes"]
            binary = base64.b64decode(base64_encoded)
            input["document"]["source"]["bytes"] = binary
            new.append(input)
            continue
    return new


def format_content_block(inputs: List[ContentBlock]) -> List[InputContentBlock]:
    """
    Format ContentBlock returned from S3SessionManager to Json serializable dict.

    Returns:
        inputs: A list of ContentBlock to be used as the get messages response.
    """
    new: List[InputContentBlock] = []

    for input in inputs:
        if input.get("text") is not None:
            new.append(input)
            continue

        if input.get("image") is not None:
            # avoid overloading response with base64 str
            input["image"]["source"]["base64_enocded_bytes"] = ""
            new.append({
                "image":{
                    "format": input["image"]["format"],
                    "source": {
                        "base64_enocded_bytes": ""
                    }
                }
            })
            continue

        if input.get("document") is not None:
            # avoid overloading response with base64 str
            # input["document"]["source"]["base64_enocded_bytes"] = ""
            new.append({
                "document":{
                    "format": input["document"]["format"],
                    "name": input["document"]["name"],
                    "source": {
                        "base64_enocded_bytes": ""
                    }
                }
            })
            continue

        if input.get("toolUse") is not None:
            new.append(input)

        if input.get("toolResult") is not None:
            input["toolResult"]["content"] = [c for c in input["toolResult"]["content"] if c["text"] is not None or c["json"] is not None]
            new.append(input)

    return new



async def stream_transformer(stream: AsyncIterator[Dict]) -> AsyncIterator[str]:
    """
    Transform strands agent stream event to AI SDK Stream Protocol parts.

    Returns:
        stream: AsyncIterator of str to be used with StreamResponse.
    """

    message_id = str(uuid.uuid4())
    previousEvent: StreamEventData = MessageStartPart(type=EventType.MESSAGE_START, messageId=message_id)
    yield convert_to_sse(previousEvent)


    # previousEvent = MessageStartPart(type=EventType.MESSAGE_START, messageId=message_id)
    yield convert_to_sse(previousEvent)


    async for event in stream:

        # tool use input available & tool output
        if "message" in event:
            role = event["message"]["role"]
            contents: List[Dict] = event["message"]["content"]

            # tool use input available
            if role == "assistant" and "type" in previousEvent and ( previousEvent["type"] == EventType.TOOL_INPUT_START or previousEvent["type"] == EventType.TOOL_INPUT_DELTA):
                for content in contents:
                    tool_use = content.get("toolUse")
                    if tool_use is None:
                        continue
                    id = previousEvent["toolCallId"]
                    previousEvent = ToolInputAvailablePart(type=EventType.TOOL_INPUT_AVAILABLE, toolCallId=id, toolName=tool_use["name"], input=tool_use["input"])
                    yield convert_to_sse(previousEvent)
                    continue

                continue

            # tool output
            if role == "user" and "type" in previousEvent and previousEvent["type"] == EventType.TOOL_INPUT_AVAILABLE:
                for content in contents:
                    tool_result = content.get("toolResult")
                    if tool_result is None:
                        continue
                    id = previousEvent["toolCallId"]
                    previousEvent = ToolOutputAvailablePart(type=EventType.TOOL_OUTPUT_AVAILABLE, toolCallId=id, output=tool_result["content"])
                    yield convert_to_sse(previousEvent)
                    continue

                continue

            continue


        event = event.get("event")

        if event is None:
            continue

        # Do NOT send MessageStartPart start here
        # adding multiple message start and finish within one turn will cause unwanted behavior on the frontend side
        # for example, rendering the same message twice
        # We are only setting the message_id to a new one for better organization. NOT REQUIRED.
        if "messageStart" in event:
            message_id = str(uuid.uuid4())
            continue

        if "contentBlockStart" in event:
            if "toolUse" in event["contentBlockStart"]["start"]:
                block_index = event["contentBlockStart"]["contentBlockIndex"]
                tool_use = event["contentBlockStart"]["start"]["toolUse"]
                id = f"call_{message_id}-{block_index}"
                previousEvent = ToolInputStartPart(type=EventType.TOOL_INPUT_START, toolCallId=id, toolName=tool_use["name"])
                yield convert_to_sse(previousEvent)

            continue

        if "contentBlockDelta" in event:
            delta = event["contentBlockDelta"]["delta"]
            block_index = event["contentBlockDelta"]["contentBlockIndex"]

            if "text" in delta:
                id = f"msg_{message_id}-{block_index}"
                if "type" in previousEvent and previousEvent["type"] != EventType.TEXT_START and previousEvent["type"] != EventType.TEXT_DELTA:
                    previousEvent = TextStartPart(type=EventType.TEXT_START, id=id)
                    yield convert_to_sse(previousEvent)

                text = delta["text"]
                previousEvent = TextDeltaPart(type=EventType.TEXT_DELTA, id=id, delta=text)
                yield convert_to_sse(previousEvent)


            if "toolUse" in delta:
                input_delta = delta["toolUse"]["input"]
                id = f"call_{message_id}-{block_index}"
                previousEvent = ToolInputDeltaPart(type=EventType.TOOL_INPUT_DELTA, toolCallId=id, inputTextDelta=input_delta)
                yield convert_to_sse(previousEvent)


        if "contentBlockStop" in event:
            if "type" in previousEvent and (previousEvent["type"] == EventType.TEXT_DELTA or previousEvent["type"] == EventType.TEXT_START):
                # text end id has to be the same as that for previous delta or start
                id = previousEvent["id"]
                previousEvent = TextEndPart(type=EventType.TEXT_END, id=id)
                yield convert_to_sse(previousEvent)


    previousEvent = MessageFinishPart(type=EventType.MESSAGE_FINISH)
    yield convert_to_sse(previousEvent)

    previousEvent = TerminationPart(type=EventType.TERMINATION)
    yield convert_to_sse(previousEvent)


def convert_to_sse(data: StreamEventData) -> bytes:
    """
    Convert object to Server-Sent Events format.

    Returns:
        bytes: SSE-formatted data ready for streaming
    """

    if data.get("type") == EventType.TERMINATION:
        json_string = "[DONE]"
    else:
        json_string = json.dumps(data, ensure_ascii=False)
    sse_data = f"data: {json_string}\n\n"
    print(str(sse_data))
    return sse_data.encode("utf-8")



def create_session_manager(session_id: str, user_id: str) -> S3SessionManager:
    """
    Create S3 Session manager.
    """

    session_manager = S3SessionManager(
        session_id=session_id,
        prefix=user_id,
        bucket=EnvironmentVariable.S3_BUCKET_NAME,
        region_name=EnvironmentVariable.REGION_NAME
    )

    return session_manager
