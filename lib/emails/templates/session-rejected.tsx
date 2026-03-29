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
  sessionType: string;
  appUrl: string;
}

export function SessionRejectedEmail({ sessionType, appUrl }: Props) {
  return (
    <Html>
      <Head />
      <Preview>Your session log was not confirmed on PairWaddle</Preview>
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
            Your {sessionType.toLowerCase().replace(/_/g, ' ')} session was not
            confirmed by your partner. No XP has been awarded.
          </Text>
          <Button href={`${appUrl}/sessions`}>View Sessions</Button>
        </Container>
      </Body>
    </Html>
  );
}
