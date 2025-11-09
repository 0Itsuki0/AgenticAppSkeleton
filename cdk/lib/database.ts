import { RemovalPolicy, Stack, StackProps } from "aws-cdk-lib"
import { Construct } from "constructs"
import { BlockPublicAccess, Bucket } from "aws-cdk-lib/aws-s3"
import { CustomContext } from "./context"


export class AgentAppS3DatabaseStack extends Stack {
    bucket: Bucket

    private contextKey = this.node.tryGetContext("context") ?? "develop"
    private context: CustomContext = this.node.tryGetContext(this.contextKey)
    private bucketName = this.context.BUCKET_NAME ?? "agent-app-session-database"

    constructor(scope: Construct, id: string, props?: StackProps) {
        super(scope, id, props)

        this.bucket = new Bucket(this, "S3SssionDatabase", {
            blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
            removalPolicy: RemovalPolicy.RETAIN,
            bucketName: this.bucketName
        })
    }
}