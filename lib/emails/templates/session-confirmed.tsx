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
  confirmerName: string;
  sessionType: string;
  xpEarned: number;
  appUrl: string;
}

export function SessionConfirmedEmail({
  confirmerName,
  sessionType,
  xpEarned,
  appUrl,
}: Props) {
  return (
    <Html>
      <Head />
      <Preview>{`${confirmerName} confirmed your session — you earned ${xpEarned} XP!`}</Preview>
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
            {confirmerName} confirmed your{' '}
            {sessionType.toLowerCase().replace(/_/g, ' ')} session. You earned{' '}
            {String(xpEarned)} XP!
          </Text>
          <Button href={`${appUrl}/sessions`}>View Sessions</Button>
        </Container>
      </Body>
    </Html>
  );
}
