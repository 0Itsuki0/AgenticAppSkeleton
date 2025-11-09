import { validate, version } from "uuid"
import { } from "./types"

export function windowUndefined(): boolean {
    return typeof window === "undefined"
}

export function fullHostUrl(): string {
    if (windowUndefined()) {
        return ""
    }
    return window.location.protocol + "//" + window.location.host
}


export function isValidUuidV4(uuid: string): boolean {
    return validate(uuid) && version(uuid) === 4
}


export function alertError(error: unknown, defaultMessage: string) {
    console.error(error)
    const message = (error instanceof Error) ? error.toString() : defaultMessage
    alert(message)
}
