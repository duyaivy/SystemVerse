import { PrismaClient } from "@prisma/client";
import { ACHIEVEMENT_CATALOG } from "../src/server/achievements/catalog";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL must be set before running prisma/seed.ts.");
  }

  for (const item of ACHIEVEMENT_CATALOG) {
    await prisma.achievement.upsert({
      where: { code: item.code },
      update: {
        titleVi: item.titleVi,
        titleEn: item.titleEn,
        descriptionVi: item.descriptionVi,
        descriptionEn: item.descriptionEn,
        category: item.category,
        points: item.points,
        schemaVersion: item.schemaVersion,
      },
      create: {
        code: item.code,
        titleVi: item.titleVi,
        titleEn: item.titleEn,
        descriptionVi: item.descriptionVi,
        descriptionEn: item.descriptionEn,
        category: item.category,
        points: item.points,
        schemaVersion: item.schemaVersion,
      },
    });
  }

  console.log(`Seeded ${ACHIEVEMENT_CATALOG.length} canonical SystemVerse achievements.`);
}

main()
  .catch((error: unknown) => {
    console.error("Failed to seed database:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
