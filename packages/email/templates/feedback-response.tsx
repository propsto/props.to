import * as React from "react";
import {
  Html,
  Head,
  Body,
  Container,
  Section,
  Heading,
  Text,
  Button,
  Hr,
  Preview,
  Img,
  Row,
  Column,
} from "@react-email/components";

export type FeedbackResponseKind = "THANKS" | "TELL_ME_MORE" | "ACTING_ON_IT";

// The subject and the email's one sentence: the recipient's answer to the giver
export function feedbackResponseSubject(
  recipientName: string,
  response: FeedbackResponseKind,
): string {
  switch (response) {
    case "THANKS":
      return `${recipientName} thanked you for your props`;
    case "TELL_ME_MORE":
      return `${recipientName} would like to hear more`;
    case "ACTING_ON_IT":
      return `${recipientName} is acting on what you wrote`;
  }
}

interface FeedbackResponseEmailProps {
  recipientName: string; // The person the props were for, who answered
  response: FeedbackResponseKind;
  feedbackUrl: string;
}

// To the giver, the first time the recipient answers their props
export function FeedbackResponseEmail({
  recipientName = "Someone",
  response = "THANKS",
  feedbackUrl = "https://app.props.to/feedback",
}: FeedbackResponseEmailProps): React.ReactElement {
  const subject = feedbackResponseSubject(recipientName, response);

  return (
    <Html>
      <Head />
      <Preview>{subject}</Preview>
      <Body style={styles.body}>
        <Container style={styles.container}>
          <Section style={styles.header}>
            <Row>
              <Column style={styles.logoColumn}>
                <Img
                  src="https://props.to/logo-color-rounded.png"
                  alt="Props.to"
                  width={32}
                  height={32}
                  style={styles.logoImg}
                />
              </Column>
              <Column>
                <Heading as="h1" style={styles.logo}>
                  Props.to
                </Heading>
              </Column>
            </Row>
          </Section>

          <Section style={styles.content}>
            <Text style={styles.text}>{subject}.</Text>

            <Button href={feedbackUrl} style={styles.button}>
              See what you sent
            </Button>
          </Section>

          <Hr style={styles.hr} />

          <Section style={styles.footer}>
            <Text style={styles.footerText}>
              You received this email because you sent props on props.to and the
              person you sent them to responded.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

const styles = {
  body: {
    backgroundColor: "#f6f9fc",
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Ubuntu, sans-serif',
  },
  container: {
    backgroundColor: "#ffffff",
    margin: "0 auto",
    padding: "20px 0 48px",
    marginBottom: "64px",
    maxWidth: "600px",
  },
  header: {
    padding: "32px 48px 0",
  },
  logoColumn: {
    width: "40px",
    verticalAlign: "middle",
  },
  logoImg: {
    borderRadius: "6px",
  },
  logo: {
    color: "#000",
    fontSize: "24px",
    fontWeight: "bold" as const,
    margin: "0",
    letterSpacing: "0.025em",
    verticalAlign: "middle",
  },
  content: {
    padding: "0 48px",
  },
  text: {
    color: "#4b5563",
    fontSize: "16px",
    lineHeight: "1.6",
    margin: "16px 0",
  },
  button: {
    backgroundColor: "#000",
    borderRadius: "6px",
    color: "#fff",
    display: "inline-block",
    fontSize: "16px",
    fontWeight: "600" as const,
    padding: "12px 24px",
    textDecoration: "none",
    textAlign: "center" as const,
    margin: "24px 0",
  },
  hr: {
    borderColor: "#e5e7eb",
    margin: "32px 48px",
  },
  footer: {
    padding: "0 48px",
  },
  footerText: {
    color: "#9ca3af",
    fontSize: "12px",
    lineHeight: "1.5",
  },
};

export default FeedbackResponseEmail;
