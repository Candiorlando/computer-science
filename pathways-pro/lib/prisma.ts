import { PrismaClient } from "@prisma/client";

// Prisma reads DATABASE_URL. The Vercel/Neon integration also exposes
// POSTGRES_PRISMA_URL and POSTGRES_URL. Use those only when DATABASE_URL
// is unset, and never log the connection string.
if (!process.env.DATABASE_URL) {
  const fallback = process.env.POSTGRES_PRISMA_URL || process.env.POSTGRES_URL;
  if (fallback) process.env.DATABASE_URL = fallback;
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query"] : [],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
