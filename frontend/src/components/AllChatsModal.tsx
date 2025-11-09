"use client"

import { Button } from "@heroui/button"
import { useRouter } from "next/navigation"
import { useState } from "react"
import {
    Modal,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter
} from "@heroui/modal"
import { Skeleton } from "@heroui/skeleton"

import { alertError } from "@/lib/utils"
import { SessionInfo } from "@/lib/types"


export function AllChatsModal({ isOpen, onClose, sessions, onRename, onDelete }: {
    isOpen: boolean
    onClose: () => void
    sessions: SessionInfo[]
    onRename: (sessionId: string) => void
    onDelete: (sessionId: string) => Promise<void>
}) {
    const [isLoading, setIsLoading] = useState<boolean>(false)
    const router = useRouter()

    return <Modal isOpen={isOpen} onClose={() => {
        onClose()
    }} scrollBehavior={"inside"} className="w-[80vw] h-[80vh] max-w-3xl min-w-md" placement="center">
        <ModalContent>
            {(onClose) => (
                <>
                    <ModalHeader className="flex flex-row gap-1 justify-between">
                        All Chats
                    </ModalHeader>
                    <ModalBody>
                        <div className="flex flex-col gap-1.5">
                            {
                                sessions.length === 0 ? <div className="flex flex-row justify-start text-gray-400">{isLoading ? <Skeleton className="w-full h-12 rounded-sm" /> : "No Chats Available."}</div> :
                                    sessions.map((session) => {
                                        return <div className="flex flex-row gap-4 justify-between rounded-sm" key={session.session_id}>
                                            <Button
                                                className="w-full justify-start flex flex-col items-start gap-1 h-fit py-2"
                                                radius="sm"
                                                color="default"
                                                variant="light"
                                                onPress={async () => {
                                                    onClose()
                                                    router.push((`?chatId=${session.session_id}`))
                                                }}>
                                                <span >{session.name.length === 0 ? " " : session.name}</span>
                                                <span className="text-xs text-gray-500">{new Date(session.updated_at).toLocaleString()}</span>

                                            </Button>

                                            <div className="w-fit flex flex-row gap-2">
                                                <Button
                                                    className="w-fit px-2"
                                                    isIconOnly
                                                    radius="sm"
                                                    color="default"
                                                    variant="faded"
                                                    onPress={() => {
                                                        onRename(session.session_id)
                                                    }}>
                                                    Rename
                                                </Button>
                                                <Button
                                                    className="w-fit px-2"
                                                    isIconOnly
                                                    radius="sm"
                                                    color="danger"
                                                    variant="flat"
                                                    onPress={async () => {
                                                        setIsLoading(true)
                                                        try {
                                                            onDelete(session.session_id)
                                                        } catch (e) {
                                                            alertError(e, "Error deleting chat.")
                                                        }
                                                        setIsLoading(false)

                                                    }}>
                                                    Delete
                                                </Button>

                                            </div>
                                        </div>
                                    })
                            }
                        </div>
                    </ModalBody>
                    <ModalFooter></ModalFooter>
                </>
            )}
        </ModalContent>
    </Modal>
}
