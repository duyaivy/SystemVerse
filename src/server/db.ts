import "server-only";
import { PrismaClient } from "@prisma/client";
import { getServerEnv } from "@/server/env";
import { ServiceUnavailableError } from "@/server/errors";

const globalForPrisma = globalThis as unknown as {
  systemversePrisma?: PrismaClient;
};

export function isDatabaseConfigured(): boolean {
  try {
    return Boolean(getServerEnv().DATABASE_URL);
  } catch {
    return false;
  }
}

export function getOptionalPrismaClient(): PrismaClient | null {
  if (!isDatabaseConfigured()) {
    return null;
  }

  if (!globalForPrisma.systemversePrisma) {
    globalForPrisma.systemversePrisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
    });
  }

  return globalForPrisma.systemversePrisma;
}

export function getPrismaClient(): PrismaClient {
  const client = getOptionalPrismaClient();
  if (!client) {
    throw new ServiceUnavailableError(
      "PostgreSQL DATABASE_URL is not configured in this environment.",
    );
  }
  return client;
}
