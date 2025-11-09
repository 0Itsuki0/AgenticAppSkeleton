import { Construct } from "constructs";
import {
    Duration,
    Stack,
    StackProps,
    aws_cognito as cognito,
    RemovalPolicy,
} from "aws-cdk-lib";
import { OAuthScope } from "aws-cdk-lib/aws-cognito";
import { CustomContext } from "./context";


export interface CognitoStackProps extends StackProps {
    // app runner
    // appService: apprunner.CfnService
}


export const OATUH_SCOPES: OAuthScope[] = [OAuthScope.OPENID, OAuthScope.EMAIL]

export class AgentAppCognitoAuthStack extends Stack {
    userPool: cognito.UserPool
    userPoolClient: cognito.UserPoolClient
    userPoolDomain: cognito.UserPoolDomain

    private contextKey: string = this.node.tryGetContext("context") ?? "develop";
    private context: CustomContext = this.node.tryGetContext(this.contextKey);

    private callbackUrlPath = this.context.CALLBACK_PATH ?? ""
    private logoutUrlPath = this.context.LOGOUT_PATH ?? ""
    private localhost = this.context.LOCAL_HOST ?? "http://localhost:3000"


    constructor(scope: Construct, id: string, props: CognitoStackProps) {
        super(scope, id, props);

        // const appService = props.appService
        const userPool = new cognito.UserPool(this, "AgentAppUserPool", {
            userPoolName: "agent-app-user-pool",
            selfSignUpEnabled: true,
            userVerification: {
                emailSubject: "Verify your email",
                emailBody: "Thanks for signing up! Your verification code is {####}",
                emailStyle: cognito.VerificationEmailStyle.CODE,
            },
            autoVerify: {
                email: true,
                phone: false
            },
            mfa: cognito.Mfa.OFF,
            signInAliases: {
                username: false,
                email: true,
                phone: false
            },
            // Choose the standard and custom attributes this app can read and write.
            // Required attributes are locked as writable.
            // We recommend that you set immutable custom attributes as writable to allow the app client to set initial values during sign-up.
            standardAttributes: {
                email: {
                    required: true,
                    mutable: true
                },
                fullname: {
                    required: true,
                    mutable: true
                }
            },
            keepOriginal: {
                email: true
            },
            accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
            removalPolicy: RemovalPolicy.DESTROY,
            // passwordPolicy
            // advancedSecurityMode
            // lambdaTriggers: {
            //     postConfirmation: handlerLambda
            // }
        })

        this.userPool = userPool

        const userPoolClient = userPool.addClient("AgentAppUserPoolClient", {
            userPoolClientName: "agent-app-user-pool-client",
            authFlows: {
                userSrp: true,
                custom: true
            },
            disableOAuth: false,
            oAuth: {
                callbackUrls: [
                    `${this.localhost}/${this.callbackUrlPath}`,
                    `https://*.${this.region}.awsapprunner.com/${this.callbackUrlPath}`
                ],
                logoutUrls: [
                    `${this.localhost}/${this.logoutUrlPath}`,
                    `https://*.${this.region}.awsapprunner.com/${this.logoutUrlPath}`
                    // `https://${appService.attrServiceUrl}/${this.logoutUrlPath}`
                ],
                flows: {
                    authorizationCodeGrant: true,
                },
                scopes: OATUH_SCOPES,
            },
            authSessionValidity: Duration.minutes(3),
            refreshTokenValidity: Duration.days(5),
            accessTokenValidity: Duration.minutes(60),
            idTokenValidity: Duration.minutes(60),
            enableTokenRevocation: true,
            preventUserExistenceErrors: true,
            supportedIdentityProviders: [cognito.UserPoolClientIdentityProvider.COGNITO]
        })

        this.userPoolClient = userPoolClient

        const userPoolDomain = userPool.addDomain("UserPoolDomain", {
            cognitoDomain: {
                domainPrefix: `agent-app`,
            },
            managedLoginVersion: cognito.ManagedLoginVersion.NEWER_MANAGED_LOGIN
        })

        this.userPoolDomain = userPoolDomain

        new cognito.CfnManagedLoginBranding(this, 'ManagedLoginBrandingStyle', {
            userPoolId: userPool.userPoolId,
            clientId: userPoolClient.userPoolClientId,
            // true: applies the default branding style options.
            useCognitoProvidedValues: false,
            settings: {
                "components": {
                    "secondaryButton": {
                        "lightMode": {
                            "hover": {
                                "backgroundColor": "f2f8fdff",
                                "borderColor": "033160ff",
                                "textColor": "033160ff"
                            },
                            "defaults": {
                                "backgroundColor": "ffffffff",
                                "borderColor": "0972d3ff",
                                "textColor": "0972d3ff"
                            },
                            "active": {
                                "backgroundColor": "d3e7f9ff",
                                "borderColor": "033160ff",
                                "textColor": "033160ff"
                            }
                        },
                        "darkMode": {
                            "hover": {
                                "backgroundColor": "192534ff",
                                "borderColor": "89bdeeff",
                                "textColor": "89bdeeff"
                            },
                            "defaults": {
                                "backgroundColor": "0f1b2aff",
                                "borderColor": "ffffffff",
                                "textColor": "ffffffff"
                            },
                            "active": {
                                "backgroundColor": "354150ff",
                                "borderColor": "89bdeeff",
                                "textColor": "89bdeeff"
                            }
                        }
                    },
                    "form": {
                        "lightMode": {
                            "backgroundColor": "ffffffff",
                            "borderColor": "c6c6cdff"
                        },
                        "borderRadius": 8.0,
                        "backgroundImage": {
                            "enabled": false
                        },
                        "logo": {
                            "location": "CENTER",
                            "position": "TOP",
                            "enabled": false,
                            "formInclusion": "OUT"
                        },
                        "darkMode": {
                            "backgroundColor": "232323cc",
                            "borderColor": "232323cc"
                        }
                    },
                    "alert": {
                        "lightMode": {
                            "error": {
                                "backgroundColor": "fff7f7ff",
                                "borderColor": "d91515ff"
                            }
                        },
                        "borderRadius": 12.0,
                        "darkMode": {
                            "error": {
                                "backgroundColor": "1a0000ff",
                                "borderColor": "eb6f6fff"
                            }
                        }
                    },
                    "favicon": {
                        "enabledTypes": [
                            "ICO",
                            "SVG"
                        ]
                    },
                    "pageBackground": {
                        "image": {
                            "enabled": false
                        },
                        "lightMode": {
                            "color": "ffffffff"
                        },
                        "darkMode": {
                            "color": "000000cc"
                        }
                    },
                    "pageText": {
                        "lightMode": {
                            "bodyColor": "414d5cff",
                            "headingColor": "000716ff",
                            "descriptionColor": "414d5cff"
                        },
                        "darkMode": {
                            "bodyColor": "b6bec9ff",
                            "headingColor": "d1d5dbff",
                            "descriptionColor": "b6bec9ff"
                        }
                    },
                    "phoneNumberSelector": {
                        "displayType": "TEXT"
                    },
                    "primaryButton": {
                        "lightMode": {
                            "hover": {
                                "backgroundColor": "033160ff",
                                "textColor": "ffffffff"
                            },
                            "defaults": {
                                "backgroundColor": "0972d3ff",
                                "textColor": "ffffffff"
                            },
                            "active": {
                                "backgroundColor": "033160ff",
                                "textColor": "ffffffff"
                            },
                            "disabled": {
                                "backgroundColor": "ffffffff",
                                "borderColor": "ffffffff"
                            }
                        },
                        "darkMode": {
                            "hover": {
                                "backgroundColor": "89bdeeff",
                                "textColor": "000716ff"
                            },
                            "defaults": {
                                "backgroundColor": "ffffffff",
                                "textColor": "000716ff"
                            },
                            "active": {
                                "backgroundColor": "539fe5ff",
                                "textColor": "000716ff"
                            },
                            "disabled": {
                                "backgroundColor": "ffffffff",
                                "borderColor": "ffffffff"
                            }
                        }
                    },
                    "pageFooter": {
                        "lightMode": {
                            "borderColor": "d5dbdbff",
                            "background": {
                                "color": "fafafaff"
                            }
                        },
                        "backgroundImage": {
                            "enabled": false
                        },
                        "logo": {
                            "location": "START",
                            "enabled": false
                        },
                        "darkMode": {
                            "borderColor": "424650ff",
                            "background": {
                                "color": "0f141aff"
                            }
                        }
                    },
                    "pageHeader": {
                        "lightMode": {
                            "borderColor": "d5dbdbff",
                            "background": {
                                "color": "fafafaff"
                            }
                        },
                        "backgroundImage": {
                            "enabled": false
                        },
                        "logo": {
                            "location": "START",
                            "enabled": true
                        },
                        "darkMode": {
                            "borderColor": "424650ff",
                            "background": {
                                "color": "0f141aff"
                            }
                        }
                    },
                    "idpButton": {
                        "standard": {
                            "lightMode": {
                                "hover": {
                                    "backgroundColor": "f2f8fdff",
                                    "borderColor": "033160ff",
                                    "textColor": "033160ff"
                                },
                                "defaults": {
                                    "backgroundColor": "ffffffff",
                                    "borderColor": "424650ff",
                                    "textColor": "424650ff"
                                },
                                "active": {
                                    "backgroundColor": "d3e7f9ff",
                                    "borderColor": "033160ff",
                                    "textColor": "033160ff"
                                }
                            },
                            "darkMode": {
                                "hover": {
                                    "backgroundColor": "192534ff",
                                    "borderColor": "89bdeeff",
                                    "textColor": "89bdeeff"
                                },
                                "defaults": {
                                    "backgroundColor": "0f1b2aff",
                                    "borderColor": "c6c6cdff",
                                    "textColor": "c6c6cdff"
                                },
                                "active": {
                                    "backgroundColor": "354150ff",
                                    "borderColor": "89bdeeff",
                                    "textColor": "89bdeeff"
                                }
                            }
                        },
                        "custom": {}
                    }
                },
                "componentClasses": {
                    "dropDown": {
                        "lightMode": {
                            "hover": {
                                "itemBackgroundColor": "f4f4f4ff",
                                "itemBorderColor": "7d8998ff",
                                "itemTextColor": "000716ff"
                            },
                            "defaults": {
                                "itemBackgroundColor": "ffffffff"
                            },
                            "match": {
                                "itemBackgroundColor": "414d5cff",
                                "itemTextColor": "0972d3ff"
                            }
                        },
                        "borderRadius": 8.0,
                        "darkMode": {
                            "hover": {
                                "itemBackgroundColor": "081120ff",
                                "itemBorderColor": "5f6b7aff",
                                "itemTextColor": "e9ebedff"
                            },
                            "defaults": {
                                "itemBackgroundColor": "192534ff"
                            },
                            "match": {
                                "itemBackgroundColor": "d1d5dbff",
                                "itemTextColor": "89bdeeff"
                            }
                        }
                    },
                    "input": {
                        "lightMode": {
                            "defaults": {
                                "backgroundColor": "ffffffff",
                                "borderColor": "7d8998ff"
                            },
                            "placeholderColor": "5f6b7aff"
                        },
                        "borderRadius": 8.0,
                        "darkMode": {
                            "defaults": {
                                "backgroundColor": "0f1b2aff",
                                "borderColor": "5f6b7aff"
                            },
                            "placeholderColor": "8d99a8ff"
                        }
                    },
                    "inputDescription": {
                        "lightMode": {
                            "textColor": "5f6b7aff"
                        },
                        "darkMode": {
                            "textColor": "8d99a8ff"
                        }
                    },
                    "buttons": {
                        "borderRadius": 8.0
                    },
                    "optionControls": {
                        "lightMode": {
                            "defaults": {
                                "backgroundColor": "ffffffff",
                                "borderColor": "7d8998ff"
                            },
                            "selected": {
                                "backgroundColor": "0972d3ff",
                                "foregroundColor": "ffffffff"
                            }
                        },
                        "darkMode": {
                            "defaults": {
                                "backgroundColor": "0f1b2aff",
                                "borderColor": "7d8998ff"
                            },
                            "selected": {
                                "backgroundColor": "539fe5ff",
                                "foregroundColor": "000716ff"
                            }
                        }
                    },
                    "statusIndicator": {
                        "lightMode": {
                            "success": {
                                "backgroundColor": "f2fcf3ff",
                                "borderColor": "037f0cff",
                                "indicatorColor": "037f0cff"
                            },
                            "pending": {
                                "indicatorColor": "AAAAAAAA"
                            },
                            "warning": {
                                "backgroundColor": "fffce9ff",
                                "borderColor": "8d6605ff",
                                "indicatorColor": "8d6605ff"
                            },
                            "error": {
                                "backgroundColor": "fff7f7ff",
                                "borderColor": "d91515ff",
                                "indicatorColor": "d91515ff"
                            }
                        },
                        "darkMode": {
                            "success": {
                                "backgroundColor": "001a02ff",
                                "borderColor": "29ad32ff",
                                "indicatorColor": "29ad32ff"
                            },
                            "pending": {
                                "indicatorColor": "AAAAAAAA"
                            },
                            "warning": {
                                "backgroundColor": "1d1906ff",
                                "borderColor": "e0ca57ff",
                                "indicatorColor": "e0ca57ff"
                            },
                            "error": {
                                "backgroundColor": "1a0000ff",
                                "borderColor": "eb6f6fff",
                                "indicatorColor": "eb6f6fff"
                            }
                        }
                    },
                    "divider": {
                        "lightMode": {
                            "borderColor": "ebebf0ff"
                        },
                        "darkMode": {
                            "borderColor": "232b37ff"
                        }
                    },
                    "idpButtons": {
                        "icons": {
                            "enabled": true
                        }
                    },
                    "focusState": {
                        "lightMode": {
                            "borderColor": "0972d3ff"
                        },
                        "darkMode": {
                            "borderColor": "539fe5ff"
                        }
                    },
                    "inputLabel": {
                        "lightMode": {
                            "textColor": "000716ff"
                        },
                        "darkMode": {
                            "textColor": "d1d5dbff"
                        }
                    },
                    "link": {
                        "lightMode": {
                            "hover": {
                                "textColor": "033160ff"
                            },
                            "defaults": {
                                "textColor": "0972d3ff"
                            }
                        },
                        "darkMode": {
                            "hover": {
                                "textColor": "89bdeeff"
                            },
                            "defaults": {
                                "textColor": "539fe5ff"
                            }
                        }
                    }
                },
                "categories": {
                    "form": {
                        "sessionTimerDisplay": "NONE",
                        "instructions": {
                            "enabled": false
                        },
                        "languageSelector": {
                            "enabled": false
                        },
                        "displayGraphics": true,
                        "location": {
                            "horizontal": "CENTER",
                            "vertical": "CENTER"
                        }
                    },
                    "auth": {
                        "federation": {
                            "interfaceStyle": "BUTTON_LIST",
                            "order": []
                        },
                        "authMethodOrder": [
                            [
                                {
                                    "display": "BUTTON",
                                    "type": "FEDERATED"
                                },
                                {
                                    "display": "INPUT",
                                    "type": "USERNAME_PASSWORD"
                                }
                            ]
                        ]
                    },
                    "global": {
                        "colorSchemeMode": "DARK",
                        "pageHeader": {
                            "enabled": false
                        },
                        "pageFooter": {
                            "enabled": false
                        },
                        "spacingDensity": "REGULAR"
                    },
                    "signUp": {
                        "acceptanceElements": [
                            {
                                "enforcement": "NONE",
                                "textKey": "en"
                            }
                        ]
                    }
                }
            },
            assets: []
        })

        // const cfnUserPoolDomain = new cognito.CfnUserPoolDomain(this, "AgentAppUserPoolDomain", {
        //     domain: `agent-app-${this.account}`,
        //     userPoolId: userPool.userPoolId,
        //     managedLoginVersion: 2
        // });

        // this.userPoolDomain = cfnUserPoolDomain


        // new cognito.CfnManagedLoginBranding(this, 'CognitoDemoManagedLoginBranding', {
        //     userPoolId: userPool.userPoolId,
        //     clientId: userPoolClient.userPoolClientId,
        //     // true: applies the default branding style options.
        //     useCognitoProvidedValues: true
        // })


        // new cognito.CfnUserPoolClient()
        // this.userPoolClient. as cognito.CfnUserPoolClient

        // const sourceConfig = appService.sourceConfiguration as apprunner.CfnService.SourceConfigurationProperty

        // const imageRepositoryProperty = sourceConfig.imageRepository as apprunner.CfnService.ImageRepositoryProperty
        // const imageConfiguration = imageRepositoryProperty.imageConfiguration as apprunner.CfnService.ImageConfigurationProperty
        // let envVariables = imageConfiguration.runtimeEnvironmentVariables as apprunner.CfnService.KeyValuePairProperty[]
        // envVariables.push({
        //     name: "NEXT_PUBLIC_COGNITO_CLIENT_ID",
        //     value: userPoolClient.userPoolClientId
        // })
        // appService.sourceConfiguration = {
        //     ...sourceConfig,
        //     imageRepository: {
        //         ...imageRepositoryProperty,
        //         imageConfiguration: {
        //             ...imageConfiguration,
        //             runtimeEnvironmentVariables: envVariables
        //         },
        //     },
        // }

    }
}