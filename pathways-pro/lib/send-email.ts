export async function sendEmail(input: { to: string; subject: string; text: string }) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    return { sent: false as const, reason: "Set RESEND_API_KEY and EMAIL_FROM. EMAIL_FROM must be an address on a domain verified in Resend, such as noreply@pathwayspro.app." };
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: input.to, subject: input.subject, text: input.text }),
  });
  if (!response.ok) return { sent: false as const, reason: "Resend did not accept the message." };
  return { sent: true as const };
}
