import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from '@react-email/components';

interface Props {
  loggerName: string;
  sessionType: string;
  durationMins: number;
  appUrl: string;
}

export function SessionConfirmationRequestEmail({
  loggerName,
  sessionType,
  durationMins,
  appUrl,
}: Props) {
  return (
    <Html>
      <Head />
      <Preview>
        {loggerName} logged a session and needs your confirmation
      </Preview>
      <Body>
        <Container>
          <Section style={{ textAlign: 'center' }}>
            <Img
              src={`${appUrl}/icon.png`}
              alt="PairWaddle"
              width={40}
              height={40}
              style={{ margin: '0 auto' }}
            />
          </Section>
          <Text>
            {loggerName} logged a {sessionType.toLowerCase().replace(/_/g, ' ')}{' '}
            session ({durationMins} min) and is waiting for your confirmation.
          </Text>
          <Button href={`${appUrl}/sessions`}>Confirm or Reject</Button>
        </Container>
      </Body>
    </Html>
  );
}
