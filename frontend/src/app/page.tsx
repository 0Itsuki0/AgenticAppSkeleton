'use client'

import { Button } from "@heroui/react"
import { useCallback, useContext, useMemo } from "react"
import { useSearchParams } from 'next/navigation'
import { useRouter } from 'next/navigation'
import { useAuth } from "react-oidc-context"
import { PressEvent } from "@react-types/shared"
import { User } from "oidc-client-ts"

import { fullHostUrl } from "@/lib/utils"
import { sessionIdParamKey } from "@/lib/constants"
import Chat from "../components/Chat"
import { EnvContext } from "@/lib/envContext"

export default function Home() {
    const auth = useAuth()
    const user: User | null = useMemo(() => {
        return auth.user ?? null
    }, [auth])

    const envs = useContext(EnvContext)

    const router = useRouter()
    const searchParams = useSearchParams()
    const sessionId = searchParams.get(sessionIdParamKey) ?? ""

    const signOutRedirect = useCallback(() => {
        if (!envs) {
            return
        }
        const logoutUri = `${fullHostUrl()}/${envs.cognitoLogoutPath}`
        const cognitoDomain = `https://${envs.cognitoDomainName}.auth.${envs.awsRegion}.amazoncognito.com`
        auth.removeUser()
        router.replace(`${cognitoDomain}/logout?client_id=${envs.cognitoClientId}&logout_uri=${encodeURIComponent(logoutUri)}`)
    }, [envs])

    return (
        <div className="w-screen h-screen bg-black flex items-center">
            <div className="flex flex-col gap-0 w-[80vw] h-[80vh] max-w-3xl min-w-md items-center justify-between m-auto bg-gray-900 rounded-2xl relative">
                {
                    (auth.isAuthenticated && user !== null) ?
                        <Chat key={user.access_token} user={user} logout={signOutRedirect} />
                        :
                        <main className="h-[80vh] ">
                            <div className='flex flex-col gap-8 text-center items-center w-full h-full justify-center'>
                                <h1 className='text-2xl sm:text-4xl font-bold text-white/80 '>
                                    ⭐ Little Chat App ⭐
                                </h1>
                                <div className="flex flex-col gap-2 items-center">
                                    <Button
                                        variant="light"
                                        isDisabled={auth.isLoading}
                                        className="px-1! m-0! pt-0.5 w-min h-min bg-transparent! min-w-0 min-h-0 underline text-base text-blue-500"
                                        onPress={async (_e: PressEvent) => {
                                            auth.signinRedirect({
                                                state: { [sessionIdParamKey]: sessionId }
                                            })
                                        }}
                                    >
                                        Login to get started
                                    </Button>

                                    {
                                        auth.error === undefined ?
                                            null :
                                            <p className="text-sm text-red-500">Error Login: {auth.error.message}. Please try again.</p>
                                    }
                                </div>
                            </div>
                        </main >

                }
            </div>
        </div>
    )
}