const LINK = "{{inviteLink}}";

export function defaultInviteBody(): string {
  return [
    "Hello {{name}},",
    "",
    "Your Pathways Pro demo for {{organization}} is ready. It ends on {{expires}}.",
    "Open the link below to choose your own password and sign in. The link works once and expires in 48 hours.",
    "",
    LINK,
  ].join("\n");
}

export function renderInvite(input: {
  body: string;
  name: string;
  organization: string;
  expiresAt: Date;
  inviteLink: string;
}): string {
  const source = input.body.includes(LINK) ? input.body : `${input.body.trim()}\n\n${LINK}`;
  return source
    .replaceAll("{{name}}", input.name)
    .replaceAll("{{organization}}", input.organization)
    .replaceAll("{{expires}}", input.expiresAt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }))
    .replaceAll(LINK, input.inviteLink);
}

export function inviteStatus(request: { status: string; expiresAt?: Date | null }): string {
  if (request.status === "revoked" || request.status === "accepted") return request.status;
  if (request.expiresAt && request.expiresAt < new Date() && request.status !== "pending") return "expired";
  return request.status;
}
