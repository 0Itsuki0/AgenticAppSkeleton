import { join } from 'path';
import { RemovalPolicy, Stack, StackProps } from "aws-cdk-lib";
import { Construct } from "constructs";
import { Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { DockerImageAsset } from 'aws-cdk-lib/aws-ecr-assets';
import { CfnService } from 'aws-cdk-lib/aws-apprunner';
import { CustomContext } from './context';


export interface FrontendStackProps extends StackProps {
    cognitoClientId: string
    cognitoPoolId: string
    cognitoDomainName: string
    agentCoreRuntimeArn: string
    apiGatewayUrl: string
}

export class AgentAppFrontendStack extends Stack {
    appRunnerService: CfnService

    private contextKey: string = this.node.tryGetContext("context") ?? "develop";
    private context: CustomContext = this.node.tryGetContext(this.contextKey);

    private callbackUrlPath = this.context.CALLBACK_PATH ?? ""
    private logoutUrlPath = this.context.LOGOUT_PATH ?? ""

    constructor(scope: Construct, id: string, props: FrontendStackProps) {
        super(scope, id, props);

        // iam roles
        const instanceRole = new Role(this, 'AppRunnterInstanceRole', {
            assumedBy: new ServicePrincipal('tasks.apprunner.amazonaws.com'),
        })
        instanceRole.applyRemovalPolicy(RemovalPolicy.DESTROY)

        const accessRole = new Role(this, 'AppRunnerAccessRole', {
            assumedBy: new ServicePrincipal('build.apprunner.amazonaws.com'),
        })
        accessRole.applyRemovalPolicy(RemovalPolicy.DESTROY)


        // docker image asset
        const imageAsset = new DockerImageAsset(this, "FrontendAppAsset", {
            directory: join(__dirname, '..', '..', 'frontend'),
        })
        imageAsset.repository.grantPull(accessRole)

        // app runner
        const app = new CfnService(this, "FrontendApp", {
            sourceConfiguration: {
                imageRepository: {
                    imageIdentifier: imageAsset.imageUri,
                    imageRepositoryType: "ECR",
                    imageConfiguration: {
                        port: "8080",
                        runtimeEnvironmentVariables: [
                            { name: "COGNITO_CLIENT_ID", value: props.cognitoClientId },
                            { name: "COGNITO_CALLBACK_PATH", value: this.callbackUrlPath },
                            { name: "COGNITO_LOGOUT_PATH", value: this.logoutUrlPath },
                            { name: "COGNITO_DOMAIN_NAME", value: props.cognitoDomainName },
                            { name: "COGNITO_USER_POOL_ID", value: props.cognitoPoolId },
                            { name: "AWS_REGION", value: this.region },
                            { name: "AGENTCORE_RUNTIME_ARN", value: props.agentCoreRuntimeArn },
                            { name: "MANAGEMENT_API_URL", value: props.apiGatewayUrl },
                        ]
                    },
                },
                autoDeploymentsEnabled: true,
                authenticationConfiguration: {
                    accessRoleArn: accessRole.roleArn
                }
            },
            instanceConfiguration: {
                instanceRoleArn: instanceRole.roleArn
            },
        })

        app.applyRemovalPolicy(RemovalPolicy.DESTROY)
        this.appRunnerService = app
    }
}