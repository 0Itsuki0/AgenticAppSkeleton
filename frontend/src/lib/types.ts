export type SessionInfo = {
    session_id: string,
    name: string,
    updated_at: string
}


export type EnvironmentVariables = {
    cognitoClientId: string
    cognitoDomainName: string
    cognitoCallbackPath: string
    cognitoLogoutPath: string
    cognitoUserPoolId: string
    awsRegion: string
    agentArn: string
    managementAPIURL: string
}
