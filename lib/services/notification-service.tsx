import type { SessionType } from '@prisma/client';

import { appUrl } from '@/lib/emails/config';
import { sendEmail } from '@/lib/emails/send-email';
import { PartnerRequestAcceptedEmail } from '@/lib/emails/templates/partner-request-accepted';
import { PartnerRequestDeclinedEmail } from '@/lib/emails/templates/partner-request-declined';
import { PartnerRequestReceivedEmail } from '@/lib/emails/templates/partner-request-received';
import { SessionConfirmationRequestEmail } from '@/lib/emails/templates/session-confirmation-request';
import { SessionConfirmedEmail } from '@/lib/emails/templates/session-confirmed';
import { SessionRejectedEmail } from '@/lib/emails/templates/session-rejected';

export const NotificationService = {
  async onSessionLogged(data: {
    partnerId: string;
    actorName: string;
    type: SessionType;
    durationMins: number;
  }): Promise<void> {
    try {
      await sendEmail({
        recipientId: data.partnerId,
        subject: `${data.actorName} logged a session — please confirm on PairWaddle`,
        template: (
          <SessionConfirmationRequestEmail
            loggerName={data.actorName}
            sessionType={data.type}
            durationMins={data.durationMins}
            appUrl={appUrl}
          />
        ),
      });
    } catch (e) {
      console.error('[email] session-confirmation-request:', e);
    }
  },

  async onSessionConfirmed(data: {
    loggerId: string;
    confirmerName: string;
    type: SessionType;
    xpEarned: number;
  }): Promise<void> {
    try {
      await sendEmail({
        recipientId: data.loggerId,
        subject: `Your session was confirmed — +${data.xpEarned} XP on PairWaddle`,
        template: (
          <SessionConfirmedEmail
            confirmerName={data.confirmerName}
            sessionType={data.type}
            xpEarned={data.xpEarned}
            appUrl={appUrl}
          />
        ),
      });
    } catch (e) {
      console.error('[email] session-confirmed:', e);
    }
  },

  async onSessionRejected(data: {
    loggerId: string;
    type: SessionType;
  }): Promise<void> {
    try {
      await sendEmail({
        recipientId: data.loggerId,
        subject: 'Your session log was not confirmed on PairWaddle',
        template: (
          <SessionRejectedEmail sessionType={data.type} appUrl={appUrl} />
        ),
      });
    } catch (e) {
      console.error('[email] session-rejected:', e);
    }
  },

  async onPartnerRequestSent(data: {
    receiverId: string;
    senderName: string;
  }): Promise<void> {
    try {
      await sendEmail({
        recipientId: data.receiverId,
        subject: `${data.senderName} sent you a partner request on PairWaddle`,
        template: (
          <PartnerRequestReceivedEmail
            senderName={data.senderName}
            appUrl={appUrl}
          />
        ),
      });
    } catch (e) {
      console.error('[email] partner-request-received:', e);
    }
  },

  async onAutoMatched(data: {
    senderId: string;
    receiverId: string;
    senderName: string;
    receiverName: string;
  }): Promise<void> {
    await Promise.allSettled([
      sendEmail({
        recipientId: data.senderId,
        subject: `${data.receiverName} is now your partner on PairWaddle!`,
        template: (
          <PartnerRequestAcceptedEmail
            acceptorName={data.receiverName}
            appUrl={appUrl}
          />
        ),
      }),
      sendEmail({
        recipientId: data.receiverId,
        subject: `${data.senderName} is now your partner on PairWaddle!`,
        template: (
          <PartnerRequestAcceptedEmail
            acceptorName={data.senderName}
            appUrl={appUrl}
          />
        ),
      }),
    ]);
  },

  async onPartnerRequestAccepted(data: {
    senderId: string;
    acceptorName: string;
  }): Promise<void> {
    try {
      await sendEmail({
        recipientId: data.senderId,
        subject: `${data.acceptorName} accepted your partner request on PairWaddle`,
        template: (
          <PartnerRequestAcceptedEmail
            acceptorName={data.acceptorName}
            appUrl={appUrl}
          />
        ),
      });
    } catch (e) {
      console.error('[email] partner-request-accepted:', e);
    }
  },

  async onPartnerRequestDeclined(data: {
    senderId: string;
    declinerName: string;
  }): Promise<void> {
    try {
      await sendEmail({
        recipientId: data.senderId,
        subject: 'Your partner request on PairWaddle was not accepted',
        template: (
          <PartnerRequestDeclinedEmail
            declinerName={data.declinerName}
            appUrl={appUrl}
          />
        ),
      });
    } catch (e) {
      console.error('[email] partner-request-declined:', e);
    }
  },
};
