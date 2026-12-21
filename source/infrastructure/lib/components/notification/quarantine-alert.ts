// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: Apache-2.0

import { EventDetailTypes } from "@amzn/innovation-sandbox-commons/events/index.js";
import { CfnOutput } from "aws-cdk-lib";
import {
  EventField,
  IEventBus,
  Rule,
  RuleTargetInput,
} from "aws-cdk-lib/aws-events";
import { SnsTopic } from "aws-cdk-lib/aws-events-targets";
import { IKey } from "aws-cdk-lib/aws-kms";
import { Topic } from "aws-cdk-lib/aws-sns";
import { Construct } from "constructs";

export interface QuarantineAlertProps {
  isbEventBus: IEventBus;
  kmsKey: IKey;
  namespace: string;
  webAppUrl: string;
}

/**
 * Publishes a plain-text message whenever an account is quarantined, for any
 * reason. Subscriptions (for example a Slack channel's email address) are added
 * to the topic by hand, so addresses stay out of source control.
 */
export class QuarantineAlert extends Construct {
  constructor(scope: Construct, id: string, props: QuarantineAlertProps) {
    super(scope, id);

    const topic = new Topic(this, "Topic", {
      topicName: `ISB-${props.namespace}-QuarantineAlerts`,
      masterKey: props.kmsKey,
      enforceSSL: true,
    });

    const accountId = EventField.fromPath("$.detail.awsAccountId");
    new Rule(this, "Rule", {
      description: "Sends an alert when a sandbox account is quarantined",
      eventBus: props.isbEventBus,
      eventPattern: { detailType: [EventDetailTypes.AccountQuarantined] },
      targets: [
        new SnsTopic(topic, {
          message: RuleTargetInput.fromMultilineText(
            [
              `Sandbox account ${accountId} was quarantined.`,
              `Reason: ${EventField.fromPath("$.detail.reason")}`,
              `Time: ${EventField.time}`,
              `Details: ${props.webAppUrl}/accounts/${accountId}`,
            ].join("\n"),
          ),
        }),
      ],
    });

    new CfnOutput(scope, "QuarantineAlertsTopicArn", {
      value: topic.topicArn,
      description: "SNS topic that receives account quarantine alerts.",
    });
  }
}
