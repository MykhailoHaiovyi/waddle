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
  acceptorName: string;
  appUrl: string;
}

export function PartnerRequestAcceptedEmail({ acceptorName, appUrl }: Props) {
  return (
    <Html>
      <Head />
      <Preview>
        {acceptorName} accepted your partner request on PairWaddle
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
            {acceptorName} accepted your partner request. You're now
            accountability partners on PairWaddle!
          </Text>
          <Button href={`${appUrl}/partner`}>Meet Your Partner</Button>
        </Container>
      </Body>
    </Html>
  );
}
