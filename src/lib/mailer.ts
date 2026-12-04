import "server-only";

export interface OutgoingEmail {
  to: string;
  subject: string;
  text: string;
}

/**
 * The project has no email provider yet. Outside production the message goes to the server
 * log so the invitation flow can be run end to end; in production nothing leaves the server
 * and the link is never logged, because a logged verification link would let anyone with log
 * access verify the address.
 */
export async function sendEmail(email: OutgoingEmail): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    console.warn(`[mail] not sent (no email provider configured): "${email.subject}"`);
    return;
  }
  console.info(`[mail] to=${email.to} subject="${email.subject}"\n${email.text}`);
}
