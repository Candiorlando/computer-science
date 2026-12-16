// Additive tables for invite-only demos. Creating these does not alter
// the existing User/Tenant models. The same statements are applied at
// runtime when the production database is reachable.

export const DEMO_INVITE_DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS "DemoTenant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tenantType" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DemoTenant_pkey" PRIMARY KEY ("id")
  )`,
  `CREATE TABLE IF NOT EXISTS "DemoInvite" (
    "id" TEXT NOT NULL,
    "organizationName" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "tenantType" TEXT NOT NULL,
    "accessRole" TEXT NOT NULL,
    "accessDays" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "inviteExpiresAt" TIMESTAMP(3) NOT NULL,
    "claimedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "nonceHash" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    CONSTRAINT "DemoInvite_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DemoInvite_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "DemoTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "DemoAccount" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "contactName" TEXT NOT NULL,
    "organizationName" TEXT NOT NULL,
    "tenantType" TEXT NOT NULL,
    "accessRole" TEXT NOT NULL,
    "passwordSaltHex" TEXT NOT NULL,
    "passwordHashHex" TEXT NOT NULL,
    "accessExpiresAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL,
    "inviteId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DemoAccount_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DemoAccount_email_key" UNIQUE ("email"),
    CONSTRAINT "DemoAccount_inviteId_key" UNIQUE ("inviteId"),
    CONSTRAINT "DemoAccount_inviteId_fkey" FOREIGN KEY ("inviteId") REFERENCES "DemoInvite"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS "DemoSampleCase" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL,
    "caseNumber" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    CONSTRAINT "DemoSampleCase_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "DemoSampleCase_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "DemoTenant"("id") ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  `CREATE INDEX IF NOT EXISTS "DemoInvite_email_idx" ON "DemoInvite"("email")`,
  `CREATE INDEX IF NOT EXISTS "DemoInvite_status_idx" ON "DemoInvite"("status")`,
  `CREATE INDEX IF NOT EXISTS "DemoAccount_tenantId_idx" ON "DemoAccount"("tenantId")`,
  `CREATE INDEX IF NOT EXISTS "DemoSampleCase_tenantId_idx" ON "DemoSampleCase"("tenantId")`,
];
