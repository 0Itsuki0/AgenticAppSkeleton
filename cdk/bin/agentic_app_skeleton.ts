#!/usr/bin/env node
import * as cdk from "aws-cdk-lib"
import { AgentAppBackendStack } from "../lib/backend"
import { AgentAppCognitoAuthStack } from "../lib/auth"
import { AgentAppS3DatabaseStack } from "../lib/database"
import { AgentAppFrontendStack } from "../lib/frontend"
import { AgentAppUpdateCognitoStack } from "../lib/updateCognito"

const app = new cdk.App()
const authStack = new AgentAppCognitoAuthStack(app, "AgenticAppSkeletonCognitoAuthStack", {})
const databaseStack = new AgentAppS3DatabaseStack(app, "AgenticAppSkeletonDatabaseStack", {})
const backendStack = new AgentAppBackendStack(app, "AgenticAppSkeletonBackendStack", {
    bucket: databaseStack.bucket,
    cognitoClientId: authStack.userPoolClient.userPoolClientId,
    cognitoPool: authStack.userPool
})

const frontendStack = new AgentAppFrontendStack(app, "AgentAppSkeletonFrontendStack", {
    cognitoClientId: authStack.userPoolClient.userPoolClientId,
    cognitoPoolId: authStack.userPool.userPoolId,
    cognitoDomainName: authStack.userPoolDomain.domainName,
    agentCoreRuntimeArn: backendStack.agentcoreRuntime.attrAgentRuntimeArn,
    apiGatewayUrl: backendStack.apiGatewayAPI.url
})

const updateCognitoStack = new AgentAppUpdateCognitoStack(app, "AgentAppSkeletonUpdateCognitoStack", {
    cognitoClientId: authStack.userPoolClient.userPoolClientId,
    cognitoPoolId: authStack.userPool.userPoolId,
    appRunnerURL: frontendStack.appRunnerService.attrServiceUrl
})

updateCognitoStack.addDependency(authStack)