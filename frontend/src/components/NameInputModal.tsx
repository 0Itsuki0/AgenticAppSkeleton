"use client"

import { Button } from "@heroui/button"
import { Input } from "@heroui/input"
import { useState } from "react"
import {
    Modal,
    ModalContent,
    ModalHeader,
    ModalBody,
    ModalFooter
} from "@heroui/modal"

import { alertError } from "@/lib/utils"


export function NameInputModal({ isOpen, onClose, onSubmit, initialName }: {
    isOpen: boolean
    onClose: () => void
    onSubmit: (name: string) => Promise<void>
    initialName: string | null
}) {
    const [nameInput, setNameInput] = useState<string>(initialName ?? "")
    const [isLoading, setIsLoading] = useState<boolean>(false)

    return <Modal isOpen={isOpen} size="xs" onClose={onClose} isDismissable={false} placement="center">
        <ModalContent>
            {(onClose) => (
                <>
                    <ModalHeader className="flex flex-col gap-1">Chat Name</ModalHeader>
                    <ModalBody>
                        <Input label="" placeholder="" type="text" variant="bordered" value={nameInput} onValueChange={setNameInput} />
                    </ModalBody>
                    <ModalFooter>
                        <Button color="danger" variant="light" onPress={onClose} disabled={isLoading}>
                            Cancel
                        </Button>
                        <Button color="primary" onPress={async () => {
                            if (nameInput.trim().length === 0) {
                                return
                            }
                            // rename
                            setIsLoading(true)
                            try {
                                await onSubmit(nameInput)
                                onClose()
                            } catch (error) {
                                alertError(error, initialName === null ? "Fail to create chat." : "Fail to rename chat.")
                            } finally {
                                setIsLoading(false)
                            }
                        }} disabled={isLoading || nameInput.trim().length === 0}>
                            Confirm
                        </Button>
                    </ModalFooter>
                </>
            )}
        </ModalContent>
    </Modal >

}
