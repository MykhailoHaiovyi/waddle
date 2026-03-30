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
  senderName: string;
  appUrl: string;
}

export function PartnerRequestReceivedEmail({ senderName, appUrl }: Props) {
  return (
    <Html>
      <Head />
      <Preview>{senderName} sent you a partner request on PairWaddle</Preview>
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
            {senderName} wants to be your accountability partner on PairWaddle.
          </Text>
          <Button href={`${appUrl}/matches/requests`}>View Request</Button>
        </Container>
      </Body>
    </Html>
  );
}
