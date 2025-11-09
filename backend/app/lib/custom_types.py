# typing
from enum import Enum
from pydantic import BaseModel
from typing import Dict, Any, List, Literal, TypeAlias, TypedDict
from strands.types.tools import ToolResult, ToolUse

#################################
######### Input Types ###########
#################################
class FileSource(TypedDict):
    """
    Contains the content of a document.

    Attributes:
        bytes: The binary content of the document as base 64 encoded string
    """

    base64_enocded_bytes: str

class InputDocumentContent(TypedDict):
    """
    A document to include in a message.

    Attributes:
        format: The format of the document (e.g., "pdf", "txt").
        name: The name of the document.
        source: The source containing the document's content.
    """

    format: Literal["pdf", "csv", "doc", "docx", "xls", "xlsx", "html", "txt", "md"]
    name: str
    source: FileSource

class InputImageContent(TypedDict):
    """
    An image to include in a message.

    Attributes:
        format: The format of the image (e.g., "png", "jpeg").
        source: The source containing the image's binary content.
    """
    format: Literal["png", "jpeg", "gif", "webp"]
    source: FileSource

class InputContentBlock(TypedDict, total=False):
    """
    A block of content for a message that you pass to, or receive from, a model.

    Attributes:
        document: A document to include in the message.
        image: Image to include in the message.
        text: Text to include in the message.
    """
    document: InputDocumentContent
    image: InputImageContent
    text: str
    toolResult: ToolResult
    toolUse: ToolUse



class InvocationRequest(BaseModel):
    """
    Invocation Request input schema.

    Attributes:
        inputs: A list of input content block.
        stream: whether to stream message or not.
        session_id: id representing a chat session.
        user_id: id of the user.
    """
    inputs: List[InputContentBlock]
    stream: bool
    session_id: str
    user_id: str


#################################
########## Meta Types ###########
#################################

class SessionMetadata(TypedDict):
    """
    Sessoin (chat) metadata.

    Attributes:
        name: Name of the chat
        updated_at: ISO format timestamp for when the chat messages was last updated
    """
    name: str
    updated_at: str


SessionDict: TypeAlias = Dict[str, SessionMetadata]


#################################
####### Straming Types ##########
#################################

class EventType(str, Enum):
    """
    Event types for AI SDK Stream Protocol: https://ai-sdk.dev/docs/ai-sdk-ui/stream-protocol#data-stream-protocol
    """

    MESSAGE_START = "start"
    TEXT_START = "text-start"
    TEXT_DELTA = "text-delta"
    TEXT_END = "text-end"
    TOOL_INPUT_START = "tool-input-start"
    TOOL_INPUT_DELTA = "tool-input-delta"
    TOOL_INPUT_AVAILABLE = "tool-input-available"
    TOOL_OUTPUT_AVAILABLE = "tool-output-available"
    MESSAGE_FINISH = "finish"
    TERMINATION = "DONE"


class MessageStartPart(TypedDict):
    """
    Indicates the beginning of a new message with metadata.

    Ex: data: {"type":"start","messageId":"..."}
    """
    type: EventType.MESSAGE_START
    messageId: str


class TextStartPart(TypedDict):
    """
    Indicates the beginning of a text block.

    Ex: data: {"type":"text-start","id":"msg_68679a454370819ca74c8eb3d04379630dd1afb72306ca5d"}
    """
    type: EventType.TEXT_START
    id: str


class TextDeltaPart(TypedDict):
    """
    Contains incremental text content for the text block.

    Ex: data: {"type":"text-delta","id":"msg_68679a454370819ca74c8eb3d04379630dd1afb72306ca5d","delta":"Hello"}
    """
    type: EventType.TEXT_DELTA
    id: str
    delta: str


class TextEndPart(TypedDict):
    """
    Indicates the completion of a text block.

    Ex: data: {"type":"text-end","id":"msg_68679a454370819ca74c8eb3d04379630dd1afb72306ca5d"}
    """
    type: EventType.TEXT_END
    id: str



class ToolInputStartPart(TypedDict):
    """Indicates the beginning of tool input streaming.

    Ex: data: {"type":"tool-input-start","toolCallId":"call_fJdQDqnXeGxTmr4E3YPSR7Ar","toolName":"getWeatherInformation"}
    """
    type: EventType.TOOL_INPUT_START
    toolCallId: str
    toolName: str


class ToolInputDeltaPart(TypedDict):
    """Incremental chunks of tool input as it's being generated.

    Ex: data: {"type":"tool-input-delta","toolCallId":"call_fJdQDqnXeGxTmr4E3YPSR7Ar","inputTextDelta":"San Francisco"}
    """
    type: EventType.TOOL_INPUT_DELTA
    toolCallId: str
    inputTextDelta: str

class ToolInputAvailablePart(TypedDict):
    """Indicates that tool input is complete and ready for execution.

    Ex: data: {"type":"tool-input-available","toolCallId":"call_fJdQDqnXeGxTmr4E3YPSR7Ar","toolName":"getWeatherInformation","input":{"city":"San Francisco"}}
    """
    type: EventType.TOOL_INPUT_AVAILABLE
    toolCallId: str
    toolName: str
    input: str | Dict[str, Any] | None


class ToolOutputAvailablePart(TypedDict):
    """Contains the result of tool execution.

    Ex: data: {"type":"tool-output-available","toolCallId":"call_fJdQDqnXeGxTmr4E3YPSR7Ar","output":{"city":"San Francisco","weather":"sunny"}}
    """
    type: EventType.TOOL_OUTPUT_AVAILABLE
    toolCallId: str
    output: Any


class MessageFinishPart(TypedDict):
    """
    A part indicating the completion of a message.

    Ex: data: {"type":"finish"}
    """
    type: EventType.MESSAGE_FINISH


class TerminationPart(TypedDict):
    """
    The stream ends with a special [DONE] marker.

    Ex: data: [DONE]
    """
    type: EventType.TERMINATION


StreamEventData: TypeAlias = MessageStartPart | TextStartPart | TextDeltaPart | TextEndPart | ToolInputStartPart | ToolInputDeltaPart | ToolInputAvailablePart | ToolOutputAvailablePart | MessageFinishPart | TerminationPart
