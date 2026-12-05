import "server-only";
import { randomBytes } from "node:crypto";
import NextAuth, { type NextAuthConfig } from "next-auth";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { z } from "zod";
import { getServerEnv } from "@/server/env";
import { getOptionalPrismaClient, getPrismaClient } from "@/server/db";
import { UnauthorizedError } from "@/server/errors";
import type {
  AuthenticatedUserSummary,
  AuthStatusSummary,
} from "@/lib/backendContracts";

const devCredentialsInputSchema = z.object({
  email: z
    .string()
    .trim()
    .max(160)
    .transform((v) => v.normalize("NFC").toLowerCase())
    .pipe(z.string().email())
    .refine(
      (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && /^[\x21-\x7e]+$/.test(v),
      "Email must be a valid ASCII address.",
    ),
  name: z.string().trim().min(2).max(80).optional(),
});

export function getAuthStatus(): AuthStatusSummary {
  const env = getServerEnv();
  const databaseConfigured = Boolean(env.DATABASE_URL);
  const authSecretConfigured = Boolean(env.AUTH_SECRET);
  const github = Boolean(env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET);
  const google = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);
  const devCredentials =
    env.NODE_ENV !== "production" && env.AUTH_DEV_CREDENTIALS_ENABLED === "true";

  return {
    databaseConfigured,
    authSecretConfigured,
    authReady:
      databaseConfigured && authSecretConfigured && (github || google || devCredentials),
    providers: {
      github,
      google,
      devCredentials,
    },
  };
}

function createNextAuthInstance() {
  const env = getServerEnv();
  const prisma = getOptionalPrismaClient();
  const githubEnabled = Boolean(env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET);
  const googleEnabled = Boolean(env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET);
  const devCredentialsEnabled =
    env.NODE_ENV !== "production" && env.AUTH_DEV_CREDENTIALS_ENABLED === "true";

  const providers: NextAuthConfig["providers"] = [];

  if (githubEnabled && env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET) {
    providers.push(
      GitHub({
        clientId: env.AUTH_GITHUB_ID,
        clientSecret: env.AUTH_GITHUB_SECRET,
      }),
    );
  }

  if (googleEnabled && env.AUTH_GOOGLE_ID && env.AUTH_GOOGLE_SECRET) {
    providers.push(
      Google({
        clientId: env.AUTH_GOOGLE_ID,
        clientSecret: env.AUTH_GOOGLE_SECRET,
      }),
    );
  }

  if (devCredentialsEnabled) {
    providers.push(
      Credentials({
        id: "dev-credentials",
        name: "Local Development User",
        credentials: {
          email: { label: "Email", type: "email" },
          name: { label: "Display Name", type: "text" },
        },
        async authorize(rawCredentials) {
          const parsed = devCredentialsInputSchema.safeParse(rawCredentials);
          if (!parsed.success) {
            return null;
          }
          const db = getPrismaClient();
          const email = parsed.data.email.toLowerCase();
          const displayName =
            parsed.data.name ?? email.split("@")[0] ?? "SystemVerse Learner";

          const user = await db.user.upsert({
            where: { email },
            update: { name: displayName },
            create: {
              email,
              name: displayName,
              role: "LEARNER",
            },
          });

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            image: user.image,
          };
        },
      }),
    );
  }

  const ephemeralFallbackSecret = randomBytes(32).toString("hex");

  const config: NextAuthConfig = {
    ...(prisma ? { adapter: PrismaAdapter(prisma) } : {}),
    secret: env.AUTH_SECRET ?? ephemeralFallbackSecret,
    session: {
      strategy: devCredentialsEnabled || !prisma ? "jwt" : "database",
    },
    pages: {
      signIn: "/signin",
    },
    cookies: {
      sessionToken: {
        options: {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
          secure: env.NODE_ENV === "production",
        },
      },
    },
    providers,
    callbacks: {
      async session({ session, user, token }) {
        if (session.user) {
          const resolvedId = user?.id ?? (typeof token?.sub === "string" ? token.sub : undefined);
          if (resolvedId) {
            session.user.id = resolvedId;
          }
        }
        return session;
      },
      async jwt({ token, user }) {
        if (user?.id) {
          token.sub = user.id;
        }
        return token;
      },
    },
  };

  return NextAuth(config);
}

const nextAuth = createNextAuthInstance();

export const { handlers, auth, signIn, signOut } = nextAuth;

export async function getCurrentUser(): Promise<AuthenticatedUserSummary | null> {
  const status = getAuthStatus();
  if (!status.databaseConfigured || !status.authSecretConfigured) {
    return null;
  }

  try {
    const session = await auth();
    if (!session || typeof session !== "object" || "error" in session) {
      return null;
    }
    const sessionUserId = session.user?.id;
    if (typeof sessionUserId !== "string" || sessionUserId.length === 0) {
      return null;
    }

    const prisma = getOptionalPrismaClient();
    if (!prisma) {
      return null;
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUserId },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
      },
    });

    if (!dbUser) {
      return null;
    }

    return {
      id: dbUser.id,
      name: dbUser.name,
      email: dbUser.email,
      image: dbUser.image,
      role: dbUser.role,
    };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<AuthenticatedUserSummary> {
  const user = await getCurrentUser();
  if (!user) {
    throw new UnauthorizedError("Authentication required for this operation.");
  }
  return user;
}
