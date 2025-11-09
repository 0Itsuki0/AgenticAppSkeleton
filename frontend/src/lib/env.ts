"use server"

import { EnvironmentVariables } from "./types"


// Not using next_public becasue they cannot be configured at runtime.
export async function loadEnv(): Promise<EnvironmentVariables> {
    return {
        cognitoClientId: process.env.COGNITO_CLIENT_ID ?? "",
        cognitoDomainName: process.env.COGNITO_DOMAIN_NAME ?? "",
        cognitoCallbackPath: process.env.COGNITO_CALLBACK_PATH ?? "",
        cognitoLogoutPath: process.env.COGNITO_LOGOUT_PATH ?? "",
        cognitoUserPoolId: process.env.COGNITO_USER_POOL_ID ?? "",
        awsRegion: process.env.AWS_REGION ?? "",
        agentArn: process.env.AGENTCORE_RUNTIME_ARN ?? "",
        managementAPIURL: process.env.MANAGEMENT_API_URL ?? ""
    }
}