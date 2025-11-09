import { Construct } from "constructs"
import { DockerImageAsset, Platform } from "aws-cdk-lib/aws-ecr-assets"
import path from "node:path"
import { Duration, Size, Stack, StackProps } from "aws-cdk-lib"
import { Bucket } from "aws-cdk-lib/aws-s3"
import { Architecture, DockerImageCode, DockerImageFunction } from "aws-cdk-lib/aws-lambda"
import { AuthorizationType, CognitoUserPoolsAuthorizer, EndpointType, IdentitySource, LambdaRestApi } from "aws-cdk-lib/aws-apigateway"
import { UserPool } from "aws-cdk-lib/aws-cognito"
import { OATUH_SCOPES } from "./auth"
import { CustomContext } from "./context"
import { CfnRuntime } from "aws-cdk-lib/aws-bedrockagentcore"
import { Effect, PolicyStatement, Role, ServicePrincipal } from "aws-cdk-lib/aws-iam"

export interface BackendStackProps extends StackProps {
    bucket: Bucket
    cognitoClientId: string
    cognitoPool: UserPool
}

export class AgentAppBackendStack extends Stack {
    agentcoreRuntime: CfnRuntime
    apiGatewayAPI: LambdaRestApi

    private contextKey = this.node.tryGetContext("context") ?? "develop"
    private context: CustomContext = this.node.tryGetContext(this.contextKey)
    private modelId = this.context.MODEL_ID ?? "jp.anthropic.claude-haiku-4-5-20251001-v1:0"

    constructor(scope: Construct, id: string, props: BackendStackProps) {
        super(scope, id, props)

        // agentcore runtime
        const dockerImageAsset = new DockerImageAsset(this, "BackendAppAsset", {
            // The directory where the Dockerfile is stored
            directory: path.join(__dirname, "..", "..", "backend"),
            platform: Platform.LINUX_ARM64,
            file: "Dockerfile",
        })

        const agentCoreRole = new Role(this, "AgentCoreRole", {
            assumedBy: new ServicePrincipal("bedrock-agentcore.amazonaws.com"),
            description: "IAM role for Bedrock AgentCore Runtime",
        })

        const region = this.region
        const accountId = this.account

        // ECR
        agentCoreRole.addToPolicy(new PolicyStatement({
            sid: "ECRTokenAccess",
            effect: Effect.ALLOW,
            actions: [
                "ecr:GetAuthorizationToken"
            ],
            resources: ["*"]
        }))


        agentCoreRole.addToPolicy(new PolicyStatement({
            sid: "ECRImageAccess",
            effect: Effect.ALLOW,
            actions: [
                "ecr:BatchGetImage",
                "ecr:GetDownloadUrlForLayer"
            ],
            resources: [
                `arn:aws:ecr:${region}:${accountId}:repository/*`
            ]
        }))


        // Logging
        agentCoreRole.addToPolicy(new PolicyStatement({
            effect: Effect.ALLOW,
            actions: [
                "logs:DescribeLogGroups"
            ],
            resources: [
                `arn:aws:logs:${region}:${accountId}:log-group:*`
            ]
        }))

        agentCoreRole.addToPolicy(new PolicyStatement({
            effect: Effect.ALLOW,
            actions: [
                "logs:DescribeLogStreams",
                "logs:CreateLogGroup"
            ],
            resources: [
                `arn:aws:logs:${region}:${accountId}:log-group:/aws/bedrock-agentcore/runtimes/*`
            ]
        }))

        agentCoreRole.addToPolicy(new PolicyStatement({
            effect: Effect.ALLOW,
            actions: [
                "logs:CreateLogStream",
                "logs:PutLogEvents"
            ],
            resources: [
                `arn:aws:logs:${region}:${accountId}:log-group:/aws/bedrock-agentcore/runtimes/*:log-stream:*`
            ]
        }))


        agentCoreRole.addToPolicy(new PolicyStatement({
            effect: Effect.ALLOW,
            actions: ["cloudwatch:PutMetricData"],
            resources: ["*"],
            conditions: {
                StringEquals: {
                    "cloudwatch:namespace": "bedrock-agentcore"
                }
            }
        }))


        agentCoreRole.addToPolicy(new PolicyStatement({
            effect: Effect.ALLOW,
            actions: [
                "xray:PutTraceSegments",
                "xray:PutTelemetryRecords",
                "xray:GetSamplingRules",
                "xray:GetSamplingTargets"
            ],
            resources: ["*"]
        }))


        // Bedrock
        agentCoreRole.addToPolicy(new PolicyStatement({
            sid: "BedrockModelInvocation",
            effect: Effect.ALLOW,
            actions: [
                "bedrock:InvokeModel",
                "bedrock:InvokeModelWithResponseStream"
            ],
            resources: [
                "arn:aws:bedrock:*::foundation-model/*",
                `arn:aws:bedrock:${region}:${accountId}:*`
            ]
        }))

        // S3
        agentCoreRole.addToPolicy(new PolicyStatement({
            sid: "S3List",
            effect: Effect.ALLOW,
            actions: [
                "s3:ListBucket"
            ],
            resources: [props.bucket.bucketArn]
        }))

        agentCoreRole.addToPolicy(new PolicyStatement({
            sid: "S3ReadWrite",
            effect: Effect.ALLOW,
            actions: [
                "s3:PutObject",
                "s3:GetObject",
                "s3:DeleteObject"
            ],
            resources: [`${props.bucket.bucketArn}/*`]
        }))

        const runtime = new CfnRuntime(this, "AgentCoreRuntime", {
            agentRuntimeName: "Itsuki_AgentCoreRuntime",
            agentRuntimeArtifact: {
                containerConfiguration: {
                    containerUri: dockerImageAsset.imageUri,
                }
            },
            networkConfiguration: {
                networkMode: "PUBLIC",
            },
            roleArn: agentCoreRole.roleArn,
            protocolConfiguration: "HTTP",
            environmentVariables: {
                MODEL_ID: this.modelId,
                REGION_NAME: region,
                S3_BUCKET_NAME: props.bucket.bucketName
            },
            authorizerConfiguration: {
                customJwtAuthorizer: {
                    // client Id: user pool client id
                    allowedClients: [props.cognitoClientId],
                    discoveryUrl: `https://cognito-idp.${region}.amazonaws.com/${props.cognitoPool.userPoolId}/.well-known/openid-configuration`
                }
            }
        })
        runtime.node.addDependency(agentCoreRole)
        this.agentcoreRuntime = runtime

        // api gateway
        const managementLambda = new DockerImageFunction(this, "MangementLambda", {
            code: DockerImageCode.fromEcr(dockerImageAsset.repository, {
                cmd: ["uv", "run", "uvicorn", "app.management_app:app", "--host", "0.0.0.0", "--port", "8080"],
                tagOrDigest: dockerImageAsset.imageTag
            }),
            architecture: Architecture.ARM_64,
            environment: {
                "UV_CACHE_DIR": "/tmp/uv_cache"
            },
            timeout: Duration.minutes(3),
            // default 128 is not enough for uv to cache
            memorySize: 10240,
            ephemeralStorageSize: Size.mebibytes(10240)
        })

        managementLambda.node.addDependency(dockerImageAsset)

        props.bucket.grantReadWrite(managementLambda)

        const cognitoAuthorizer = new CognitoUserPoolsAuthorizer(this, 'ApigatewayAuthorizer', {
            cognitoUserPools: [props.cognitoPool],
            identitySource: IdentitySource.header("Authorization")
        });

        const restApi = new LambdaRestApi(this, 'APIGatewayRestAPI', {
            handler: managementLambda,
            endpointTypes: [EndpointType.REGIONAL],
            defaultMethodOptions: {
                authorizationType: AuthorizationType.COGNITO,
                authorizer: cognitoAuthorizer,
                // to use access token instead of id token for authorization
                authorizationScopes: OATUH_SCOPES.map((v) => v.scopeName)
            },
        });
        cognitoAuthorizer._attachToApi(restApi)

        this.apiGatewayAPI = restApi

    }
}
