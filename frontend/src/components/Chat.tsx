"use client"

import { v4 as uuidv4 } from "uuid"
import { useChat } from "@ai-sdk/react"
import { Avatar } from "@heroui/avatar"
import { Button } from "@heroui/button"
import { Input } from "@heroui/input"
import { DefaultChatTransport, FileUIPart, HttpChatTransportInitOptions, ToolUIPart, UIMessage } from "ai"
import { useRouter, useSearchParams } from "next/navigation"
import { User } from "oidc-client-ts"
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import {
    useDisclosure
} from "@heroui/modal"
import { Skeleton } from "@heroui/skeleton"
import { Dropdown, DropdownItem, DropdownMenu, DropdownTrigger } from "@heroui/dropdown"
import path from "path"

import { sessionIdParamKey, documentExtensions, imageExtensions } from "@/lib/constants"
import { alertError, isValidUuidV4 } from "@/lib/utils"
import { createNewSession, deleteSession, getSessionMessages, getSessions, updateSessionName } from "@/lib/sessionManagement"
import { EnvironmentVariables, SessionInfo } from "@/lib/types"
import { AllChatsModal } from "./AllChatsModal"
import { NameInputModal } from "./NameInputModal"
import { EnvContext } from "@/lib/envContext"





export default function Chat({ user, logout }: { user: User, logout: () => void }) {
    const [input, setInput] = useState("")
    const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null)

    const [updateNameSessionId, setUpdatingSessionId] = useState<string | null>(null)
    const searchParams = useSearchParams()
    const sessionId = searchParams.get(sessionIdParamKey)
    const [_sessions, setSessions] = useState<SessionInfo[]>([])
    const [isInitializing, setIsInitializing] = useState<boolean>(false)

    const allChatsModal = useDisclosure()

    const nameModal = useDisclosure()

    const scrollRef = useRef<HTMLDivElement>(null)

    const router = useRouter()

    const envs = useContext(EnvContext)


    // function buildApiUrl(): string {
    //     if (agentArn.length > 0) {
    //         const escapedArn = encodeURIComponent(agentArn)
    //         return `https://bedrock-agentcore.${awsRegion}.amazonaws.com/runtimes/${escapedArn}/invocations`
    //     } else {
    //         return "http://localhost:8080/invocations"
    //     }
    // }

    const buildApiUrl = useCallback((envs: EnvironmentVariables) => {
        // if (!envs) {
        //     return null
        // }
        if (envs.agentArn.length > 0) {
            const escapedArn = encodeURIComponent(envs.agentArn)
            return `https://bedrock-agentcore.${envs.awsRegion}.amazonaws.com/runtimes/${escapedArn}/invocations`
        } else {
            return "http://localhost:8080/invocations"
        }
    }, [envs])


    const transportOptions: HttpChatTransportInitOptions<UIMessage> | null = useMemo(() => {
        if (!envs) {
            return null
        }
        const transportOptions: HttpChatTransportInitOptions<UIMessage> = {
            api: buildApiUrl(envs),
            headers: {
                "Authorization": `Bearer ${user.access_token}`,
                "X-Amzn-Trace-Id": `trace-${Date.now()}`,
                "Content-Type": "application/json",
            },
            // remove messages array from the body
            // we are passing in the newest message by ourselves and we don"t need the past history as those will be managed by the session manager in the backend
            prepareSendMessagesRequest: (request) => {
                // ignoring request.messages because we don"t need the full chat history
                return {
                    body: (request.body ?? {}) as object,
                    headers: request.headers,
                    credentials: request.credentials,
                    api: request.api
                }
            }

        }
        return transportOptions
    }, [user, envs])

    const userId = useMemo(() => {
        return user.profile.email ?? user.access_token
    }, [user])

    const sessions = useMemo(() => {
        return _sessions.sort((a, b) => {
            return (new Date(b.updated_at)).getTime() - (new Date(a.updated_at)).getTime()
        })
    }, [_sessions])

    const session: SessionInfo | null = useMemo(() => {
        return sessions.find((v) => v.session_id == sessionId) ?? null
    }, [sessions, sessionId])

    const { messages, sendMessage, error, clearError, setMessages } = useChat({
        transport: transportOptions === null ? undefined : new DefaultChatTransport(transportOptions),
    })

    useLayoutEffect(() => {
        scrollRef?.current?.scrollIntoView({ behavior: 'smooth' })
    }, [messages]);


    useEffect(() => {
        const initialize = async (sessionId: string) => {
            setIsInitializing(true)
            try {
                let sessions = await getSessions(user.access_token, userId)

                if (sessions.find((v) => v.session_id == sessionId) === undefined) {
                    const session = await createNewSession(user.access_token, userId, sessionId, "New Chat")
                    sessions.push(session)
                    setMessages([])
                } else {
                    const messages = await getSessionMessages(user.access_token, userId, sessionId)
                    setMessages(messages)
                }

                setSessions(sessions)
            } catch (error) {
                alertError(error, "Error initializing chat.")
            }

            setIsInitializing(false)
        }

        if (sessionId !== null && sessionId.length !== 0 && isValidUuidV4(sessionId)) {
            initialize(sessionId)
        } else {
            const sessionId = uuidv4()
            router.replace(`?chatId=${sessionId}`)
        }
    }, [sessionId, user])


    const fileToBase64 = async (file: File) => new Promise<String>((resolve, reject) => {
        const reader = new FileReader()
        reader.readAsDataURL(file)
        reader.onload = () => {
            const base64String = reader.result as string
            // remove the "data:image/pngbase64," prefix if only the Base64 content is desired
            const pureBase64 = base64String.split(",")[1]
            resolve(pureBase64)

        }

        reader.onerror = reject
    })

    const handleSubmitMessage = async () => {
        if (input.trim().length === 0) {
            return
        }
        clearError()
        const message = input
        let uiMessageParts: FileUIPart[] = []
        let strandMessageInput: object[] = []
        if (selectedFiles) {
            for (let i = 0; i < selectedFiles.length; i++) {
                const file = selectedFiles[i]
                try {
                    const base64 = await fileToBase64(file)
                    const extension = path.extname(file.name).replace(".", "")
                    const name = path.basename(file.name, extension)
                    // Since we are not using the actual metadata to display UI nor sending the messages to the backend,
                    // just setting some random metadata here
                    uiMessageParts.push({
                        type: "file",
                        mediaType: "*/*",
                        filename: file.name,
                        url: file.name
                    })
                    if (imageExtensions.find((e) => e === extension) !== undefined) {
                        strandMessageInput.push({
                            "image": {
                                "format": extension,
                                "source": {
                                    "base64_enocded_bytes": base64,
                                },
                            }
                        })
                    } else {
                        strandMessageInput.push({
                            "document": {
                                "format": extension,
                                "name": name,
                                "source": {
                                    "base64_enocded_bytes": base64,
                                },
                            }
                        })
                    }

                } catch (error) {
                    alertError(error, "Fail to read file contents.")
                    return
                }
            }

        }

        sendMessage(
            {
                role: "user",
                parts: [{
                    type: "text",
                    text: message
                }, ...uiMessageParts]
            },
            {
                body: {
                    stream: true,
                    session_id: sessionId,
                    user_id: userId,
                    // to be retreive in the backend
                    // so that we don"t have to spend time converting between the AISDK message and strands message types
                    inputs: [
                        { "text": message },
                        ...strandMessageInput
                    ],
                },
            },
        )
        setInput("")
        setSelectedFiles(null)
    }

    const createMessageJsx = (message: UIMessage) => {
        const files = message.parts.filter((p) => p.type === "file")

        return (
            <>
                {
                    files.length === 0 ? null : <div className="text-gray-500 text-xs">{`${files.length}`} file(s) added.</div>
                }
                {
                    message.parts.filter((p) => p.type !== "file").map((part, i) => {
                        if (part.type === "text") {
                            return <div key={`${message.id}-${i}`}>{part.text}</div>
                        }
                        if (part.type.startsWith("tool-")) {
                            const toolPart = part as ToolUIPart
                            return <div key={`${message.id}-${i}`} className="text-gray-500 text-xs py-1">Using tool:{`${toolPart.type.replace("tool-", "")}...`}</div>
                        }
                        return null
                    })
                }
            </>
        )
    }

    return (
        <>
            {session === null ? null : <h1 className="text-medium font-bold w-full justify-start px-8 pt-8 pb-2">{session!.name === session!.session_id ? "New Chat" : session!.name}</h1>}

            <div className={`flex flex-col gap-6 w-full h-full items-start overflow-scroll px-8 ${session === null ? "py-8" : "py-4"}`}>
                {messages.length === 0 ? isInitializing ?
                    <div className="flex flex-col gap-4 w-full">
                        <Skeleton className="w-[10%] h-10 rounded-sm" />
                        <Skeleton className="w-full h-12 rounded-sm" />
                    </div> :
                    <div className="text-gray-400">Let"s chat!</div> : null}

                {messages.map((message, index) => (
                    <div className={`flex flex-row gap-4 w-full`} key={index}>
                        {message.role === "assistant" ? <Avatar name={"AI"} /> : null}
                        <div className={`w-full text-gray-300 flex-row gap-2 border-1 rounded-xl py-2 px-4 ${message.role === "user" ? "" : ""}`}>{
                            createMessageJsx(message)
                        } </div>
                        {message.role === "user" ? <Avatar name={user.profile.name ?? "User"} color="success" /> : null}
                    </div>
                ))}
                <div ref={scrollRef} />
            </div>

            <div className="flex flex-col gap-0 w-full px-8 py-4">
                {error === null ? null : <div className="text-red-500 px-1 py-1 text-sm">{error?.message}</div>}
                {selectedFiles === null ? null : <div className="text-gray-500 px-1 py-1 text-sm">{selectedFiles.length} file(s) selected.</div>}
                <div className="flex flex-row gap-4 w-full">
                    <Input onChange={(event) => {
                        if (event.target.files && event.target.files.length > 0) {
                            setSelectedFiles(event.target.files)
                        } else {
                            setSelectedFiles(null)
                        }
                    }} type="file" id="selectedFile" className="hidden" multiple={true} accept={[...documentExtensions, ...imageExtensions].map((v) => `.${v}`).join(",")} />
                    <Button isIconOnly color="primary" onPress={() => { document.getElementById("selectedFile")?.click() }}>📎</Button>
                    <Input label="" placeholder="Chat With AI" type="text" variant="bordered" value={input} onValueChange={setInput} />
                    <Button radius="md" color="primary" onPress={async () => { await handleSubmitMessage() }} disabled={input.trim().length === 0}>Send</Button>
                </div>
            </div>

            <Dropdown >
                <DropdownTrigger>
                    <Button variant="solid" color="primary" className="absolute z-50 top-4 right-4 flex flex-row gap-1 font-bold text-2xl" isIconOnly size="sm">⋮</Button>
                </DropdownTrigger>
                <DropdownMenu aria-label="Static Actions">
                    <DropdownItem key="new" onPress={nameModal.onOpen}>New Chat</DropdownItem>
                    <DropdownItem key="all" onPress={allChatsModal.onOpen}>All Chats</DropdownItem>
                    <DropdownItem key="logout" className="text-danger" color="danger" onPress={logout}>Log Out</DropdownItem>
                </DropdownMenu>
            </Dropdown>

            <AllChatsModal
                isOpen={allChatsModal.isOpen}
                onClose={() => {
                    allChatsModal.onClose()
                    if (sessions.find((s) => s.session_id === sessionId) === undefined) {
                        const newId = sessions.length === 0 ? uuidv4() : sessions[0].session_id
                        router.replace(`?chatId=${newId}`)
                    }
                }}
                sessions={sessions}
                onRename={(sessionId: string) => {
                    setUpdatingSessionId(sessionId)
                    nameModal.onOpen()
                }}

                onDelete={async (sessionId: string) => {
                    await deleteSession(user.access_token, userId, sessionId)
                    setSessions(sessions.filter((s) => s.session_id != sessionId))
                }} />


            <NameInputModal key={updateNameSessionId} isOpen={nameModal.isOpen} onClose={nameModal.onClose} onSubmit={async (name) => {
                if (updateNameSessionId === null) {
                    const sessionId = uuidv4()
                    const _ = await createNewSession(user.access_token, userId, sessionId, name)
                    router.push((`?chatId=${sessionId}`))
                } else {
                    const newInfo = await updateSessionName(user.access_token, userId, updateNameSessionId, name)
                    setSessions([newInfo, ...sessions.filter((s) => s.session_id != newInfo.session_id)])
                }
            }} initialName={updateNameSessionId === null ? null : sessions.find((s) => s.session_id === updateNameSessionId)?.name ?? null} />

        </>
    )
}
