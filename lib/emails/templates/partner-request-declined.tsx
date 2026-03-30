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
  declinerName: string;
  appUrl: string;
}

export function PartnerRequestDeclinedEmail({ declinerName, appUrl }: Props) {
  return (
    <Html>
      <Head />
      <Preview>Your partner request on PairWaddle was not accepted</Preview>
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
            {declinerName} isn't available as a partner right now. Keep looking
            — there are plenty of great partners waiting!
          </Text>
          <Button href={`${appUrl}/matches/discover`}>Find Partners</Button>
        </Container>
      </Body>
    </Html>
  );
}
