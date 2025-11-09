"use server"

import { FileUIPart, TextUIPart, ToolUIPart, UIMessage, UIMessagePart, UITools } from "ai"
import { SessionInfo } from "./types"
import { v4 as uuidv4 } from 'uuid'
import { loadEnv } from "./env"


async function getManagementAPIURL(): Promise<string> {
    const envs = await loadEnv()
    return envs.managementAPIURL
}

export async function getSessions(
    accessToken: string,
    userId: string,
    retry: boolean = true
): Promise<SessionInfo[]> {
    const managementAPIURL = await getManagementAPIURL()

    const url = new URL(`${managementAPIURL}${userId}`)
    const options = {
        method: 'GET',
        headers: {
            'Authorization': accessToken,
        }
    }

    const response = await fetch(url, options)
    if (!response.ok) {
        if (response.status === 500 && retry) {
            await getSessions(accessToken, userId, false)
        } else {
            throw Error("Error getting chats.")
        }
    }

    const responseJson = await response.json()

    return responseJson.sessions as SessionInfo[]
}



export async function createNewSession(
    accessToken: string,
    userId: string,
    sessionId: string,
    name: string
): Promise<SessionInfo> {
    const managementAPIURL = await getManagementAPIURL()

    const url = new URL(`${managementAPIURL}${userId}/${sessionId}?name=${encodeURIComponent(name)}`)
    const options = {
        method: 'POST',
        headers: {
            'Authorization': accessToken,
        }
    }

    const response = await fetch(url, options)
    if (!response.ok) {
        console.error(response)
        throw Error("Error creating chat.")
    }
    const responseJson = await response.json()

    return responseJson.session as SessionInfo
}



export async function updateSessionName(
    accessToken: string,
    userId: string,
    sessionId: string,
    name: string
): Promise<SessionInfo> {
    const managementAPIURL = await getManagementAPIURL()

    const url = new URL(`${managementAPIURL}${userId}/${sessionId}?name=${encodeURIComponent(name)}`)
    const options = {
        method: 'PUT',
        headers: {
            'Authorization': accessToken,
        }
    }

    const response = await fetch(url, options)
    if (!response.ok) {
        console.error(response)
        throw Error("Error updating chat name.")
    }
    const responseJson = await response.json()


    return responseJson.session as SessionInfo
}



export async function deleteSession(
    accessToken: string,
    userId: string,
    sessionId: string,
): Promise<void> {
    const managementAPIURL = await getManagementAPIURL()

    const url = new URL(`${managementAPIURL}${userId}/${sessionId}`)
    const options = {
        method: 'DELETE',
        headers: {
            'Authorization': accessToken,
        }
    }

    const response = await fetch(url, options)

    if (!response.ok) {
        console.error(response)
        throw Error("Error deleting session.")
    }

    return
}


export async function getSessionMessages(
    accessToken: string,
    userId: string,
    sessionId: string
): Promise<UIMessage[]> {
    const managementAPIURL = await getManagementAPIURL()

    const url = new URL(`${managementAPIURL}${userId}/${sessionId}/messages`)
    const options = {
        method: 'GET',
        headers: {
            'Authorization': accessToken,
        }
    }

    const response = await fetch(url, options)
    if (!response.ok) {
        console.error(response)
        throw Error("Error getting chat messages.")
    }

    const responseJson = await response.json()

    // server response example:
    //
    // 	"messages": [
    // 	{
    // 		"message": {
    // 			"role": "user",
    // 			"content": [{ "text": "hey" }]
    // 		},
    // 		"redact_message": null,
    // 		"id": 0,
    // 		"created_at": "2025-11-07T02:47:35.557677+00:00",
    // 		"updated_at": "2025-11-07T02:47:35.557681+00:00"
    // 	},
    // ...
    // ],
    const messages = (responseJson.messages as Array<object>).filter((m) => "message" in m)
    const uiMessgaes: UIMessage[] = messages.map((obj) => {
        const m = obj.message as object
        const role: "user" | "system" | "assistant" = ("role" in m) ? m.role as unknown as "user" | "system" | "assistant" : "user"
        let parts: Array<TextUIPart | ToolUIPart<UITools> | FileUIPart> = []
        if ("content" in m) {
            const contents = m.content as Array<object>
            for (const content of contents) {
                if ("text" in content) {
                    parts.push({
                        type: "text",
                        text: content.text as string
                    })
                }

                if ("toolUse" in content && role === "assistant") {
                    const toolUse = content.toolUse as object
                    if ("name" in toolUse && "input" in toolUse && "toolUseId" in toolUse) {
                        parts.push({
                            type: `tool-${toolUse.name}`,
                            toolCallId: toolUse.toolUseId as string,
                            input: toolUse.input,
                            state: "input-available",
                        })
                    }
                }

                // tool result is shown as user's message for strands
                // not displaying any UI for that so skipping it here.
                // if ("toolResult" in content) {
                // }

                if ("image" in content || "document" in content) {
                    const file = ("image" in content ? content.image : content.document) as object
                    const format = "format" in file ? `.${file.format}` : ""
                    parts.push({
                        type: "file",
                        mediaType: "*/*",
                        url: "",
                        filename: `file${format}`
                    })
                }

            }
        }

        return {
            role: role,
            parts: parts,
            id: uuidv4()
        }
    })

    return uiMessgaes.filter((m) => m.parts.length > 0)
}
