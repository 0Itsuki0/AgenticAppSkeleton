'use client'

import { ReactNode, useEffect, useMemo, useState } from "react"
import { HeroUIProvider } from "@heroui/react"
import { AuthProvider, AuthProviderProps } from "react-oidc-context"
import { fullHostUrl } from "../lib/utils"
import { sessionIdParamKey, } from "../lib/constants"
import { User, WebStorageStateStore } from "oidc-client-ts"
import { loadEnv } from "@/lib/env"
import { EnvironmentVariables } from "@/lib/types"
import { EnvContext } from "@/lib/envContext"


export function Providers({ children }: { children: ReactNode }) {
    const [hasMounted, setHasMounted] = useState(false)

    const [envs, setEnvs] = useState<EnvironmentVariables | null>(null)

    useEffect(() => {
        setHasMounted(true)
    }, [])

    useEffect(() => {
        const initializeEnvs = async () => {
            const envs = await loadEnv()
            setEnvs(envs)
        }

        initializeEnvs()
    }, [])


    const cognitoAuthConfig: AuthProviderProps | null = useMemo(() => {
        if (envs === null) {
            return null
        }
        const cognitoAuthorityBaseUrl: string = `https://cognito-idp.${envs.awsRegion}.amazonaws.com`
        const baseURL = fullHostUrl()
        let config: AuthProviderProps = {
            authority: `${cognitoAuthorityBaseUrl}/${envs.cognitoUserPoolId}`,
            client_id: envs.cognitoClientId,
            redirect_uri: `${baseURL}/${envs.cognitoCallbackPath}`,
            post_logout_redirect_uri: `${baseURL}/${envs.cognitoLogoutPath}`,
            response_type: "code",
            scope: "openid email",
            automaticSilentRenew: true,

            onSigninCallback: (user: User | undefined) => {
                if (!user) {
                    return
                }

                let newUrl = `${window.location.pathname}`

                if (user.state !== undefined) {
                    const state = user.state as any as { [sessionIdParamKey]: string }
                    newUrl = newUrl + `?${sessionIdParamKey}=${state[sessionIdParamKey]}`
                }

                window.history.replaceState(
                    {},
                    "",
                    newUrl
                )
            }
        }

        if (hasMounted) {
            config.userStore = new WebStorageStateStore({ store: window.localStorage })
        }

        return config
    }, [hasMounted, envs])


    if (!hasMounted || !cognitoAuthConfig) {
        return null
    }

    return (
        <AuthProvider {...cognitoAuthConfig}>
            <EnvContext value={envs}>
                <HeroUIProvider>
                    {children}
                </HeroUIProvider>
            </EnvContext>
        </AuthProvider>
    )
}
