import { Construct } from "constructs"
import {
    Duration,
    Stack,
    StackProps,
    custom_resources as cr,
    CustomResource,
    RemovalPolicy,
    Size
} from "aws-cdk-lib"
import { Effect, PolicyStatement } from "aws-cdk-lib/aws-iam"
import { CustomContext } from "./context"


export interface UpdateCognitoProps extends StackProps {
    cognitoClientId: string
    cognitoPoolId: string
    appRunnerURL: string
}

// update cognito callback URLS with AppRunner URL
export class AgentAppUpdateCognitoStack extends Stack {
    private contextKey: string = this.node.tryGetContext("context") ?? "develop"
    private context: CustomContext = this.node.tryGetContext(this.contextKey)

    private callbackUrlPath = this.context.CALLBACK_PATH ?? ""
    private logoutUrlPath = this.context.LOGOUT_PATH ?? ""
    private localhost = this.context.LOCAL_HOST ?? "http://localhost:3000"

    constructor(scope: Construct, id: string, props: UpdateCognitoProps) {
        super(scope, id, props)


        const handlerLambda = new NodejsFunction(this, "UpdateCognitoHandler", {
            runtime: Runtime.NODEJS_LATEST,
            entry: __filename,
            handler: "handler",
            timeout: Duration.minutes(5),
            memorySize: 2048,
            ephemeralStorageSize: Size.mebibytes(2048),
            architecture: Architecture.ARM_64,
        })

        handlerLambda.applyRemovalPolicy(RemovalPolicy.DESTROY)
        handlerLambda.addToRolePolicy(new PolicyStatement({
            effect: Effect.ALLOW,
            actions: [
                "cognito-idp:DescribeUserPoolClient",
                "cognito-idp:UpdateUserPoolClient"
            ],
            resources: ["*"],
        }))

        const provider = new cr.Provider(this, "UpdateCognitoCustomResourceProvider", {
            onEventHandler: handlerLambda,
        })

        const _ = new CustomResource(this, "UpdateCognitoCustomResource", {
            serviceToken: provider.serviceToken,
            properties: {
                userPoolId: props.cognitoPoolId,
                clientId: props.cognitoClientId,
                callbackUrls: [
                    `${this.localhost}/${this.callbackUrlPath}`,
                    `https://${props.appRunnerURL}/${this.callbackUrlPath}`
                ],
                logoutUrls: [
                    `${this.localhost}/${this.logoutUrlPath}`,
                    `https://${props.appRunnerURL}/${this.logoutUrlPath}`
                ],
            }
        })
    }
}

interface ResourceProperties {
    userPoolId: string
    clientId: string
    callbackUrls: string[]
    logoutUrls: string[]
}


// handler for custom construct
import { CdkCustomResourceHandler, CloudFormationCustomResourceEvent } from 'aws-lambda'

import { CognitoIdentityProviderClient, DescribeUserPoolClientCommand, DescribeUserPoolCommand, UpdateUserPoolClientCommand } from "@aws-sdk/client-cognito-identity-provider"
import { NodejsFunction } from "aws-cdk-lib/aws-lambda-nodejs"
import { Architecture, Runtime } from "aws-cdk-lib/aws-lambda"

export const handler: CdkCustomResourceHandler = async (event: CloudFormationCustomResourceEvent) => {
    const properties: ResourceProperties = {
        userPoolId: event.ResourceProperties.userPoolId,
        clientId: event.ResourceProperties.clientId,
        callbackUrls: event.ResourceProperties.callbackUrls,
        logoutUrls: event.ResourceProperties.logoutUrls,
    }

    switch (event.RequestType) {
        case "Create":
            await updateUserPoolURLs(properties.userPoolId, properties.clientId, properties.callbackUrls, properties.logoutUrls)
            return {}
        case "Update":
            await updateUserPoolURLs(properties.userPoolId, properties.clientId, properties.callbackUrls, properties.logoutUrls)
            return {}
        case "Delete":
            return {}
        default:
            return {}
    }
}

async function updateUserPoolURLs(userPoolId: string, clientId: string, callbackURLs: string[], logoutUrls: string[]) {
    const client = new CognitoIdentityProviderClient()

    const describeCommand = new DescribeUserPoolClientCommand({
        UserPoolId: userPoolId,
        ClientId: clientId
    })
    const describeCommandResponse = await client.send(describeCommand)
    const clientConfig = describeCommandResponse.UserPoolClient
    if (!clientConfig) {
        return
    }

    const updateCommand = new UpdateUserPoolClientCommand({
        UserPoolId: userPoolId,
        ClientId: clientId,
        ClientName: clientConfig.ClientName,
        RefreshTokenValidity: clientConfig.RefreshTokenValidity,
        AccessTokenValidity: clientConfig.AccessTokenValidity,
        IdTokenValidity: clientConfig.IdTokenValidity,
        TokenValidityUnits: clientConfig.TokenValidityUnits,
        ReadAttributes: clientConfig.ReadAttributes,
        WriteAttributes: clientConfig.WriteAttributes,
        ExplicitAuthFlows: clientConfig.ExplicitAuthFlows,
        SupportedIdentityProviders: clientConfig.SupportedIdentityProviders,
        CallbackURLs: callbackURLs,
        LogoutURLs: logoutUrls,
        DefaultRedirectURI: clientConfig.DefaultRedirectURI,
        AllowedOAuthFlows: clientConfig.AllowedOAuthFlows,
        AllowedOAuthScopes: clientConfig.AllowedOAuthScopes,
        AllowedOAuthFlowsUserPoolClient: clientConfig.AllowedOAuthFlowsUserPoolClient,
        AnalyticsConfiguration: clientConfig.AnalyticsConfiguration,
        PreventUserExistenceErrors: clientConfig.PreventUserExistenceErrors,
        EnableTokenRevocation: clientConfig.EnableTokenRevocation,
        EnablePropagateAdditionalUserContextData: clientConfig.EnablePropagateAdditionalUserContextData,
        AuthSessionValidity: clientConfig.AuthSessionValidity,
        RefreshTokenRotation: clientConfig.RefreshTokenRotation
    })

    const _ = await client.send(updateCommand)
    return

}
