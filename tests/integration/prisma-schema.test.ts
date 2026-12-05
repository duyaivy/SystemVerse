import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";

const SCHEMA_PATH = path.resolve(process.cwd(), "prisma/schema.prisma");
const MIGRATION_DIR = path.resolve(process.cwd(), "prisma/migrations");
const MIGRATION_SQL_PATH = path.resolve(
  MIGRATION_DIR,
  "20261204000000_init_phase07_backend/migration.sql",
);

describe("Prisma schema & initial PostgreSQL migration structure", () => {
  const schema = fs.readFileSync(SCHEMA_PATH, "utf8");

  const requiredModels = [
    "User",
    "Account",
    "Session",
    "VerificationToken",
    "UserPreferences",
    "LessonProgress",
    "QuizAttempt",
    "SavedArchitecture",
    "ArchitectureVersion",
    "ChallengeAttempt",
    "Achievement",
    "UserAchievement",
    "SharedArchitecture",
  ];

  for (const modelName of requiredModels) {
    it(`defines model ${modelName}`, () => {
      expect(schema).toMatch(new RegExp(`model\\s+${modelName}\\s+\\{`));
    });
  }

  it("uses postgresql datasource provider with directUrl and enforces unique/cascade constraints", () => {
    expect(schema).toContain('provider  = "postgresql"');
    expect(schema).toContain('url       = env("DATABASE_URL")');
    expect(schema).toContain('directUrl = env("DIRECT_URL")');
    expect(schema).toContain("@@unique([userId, lessonId])");
    expect(schema).toContain("@@unique([userId, slug])");
    expect(schema).toContain("@@unique([architectureId, versionNumber])");
    expect(schema).toContain("@@unique([userId, achievementId])");
    expect(schema).toContain("onDelete: Cascade");
  });

  it("includes checked-in SQL migration and migration_lock.toml", () => {
    expect(fs.existsSync(path.resolve(MIGRATION_DIR, "migration_lock.toml"))).toBe(
      true,
    );
    expect(fs.existsSync(MIGRATION_SQL_PATH)).toBe(true);
    const sql = fs.readFileSync(MIGRATION_SQL_PATH, "utf8");
    expect(sql).toContain('CREATE TABLE "User"');
    expect(sql).toContain('CREATE TABLE "SavedArchitecture"');
    expect(sql).toContain('CREATE TABLE "ChallengeAttempt"');
    expect(sql).toContain("ON DELETE CASCADE");
  });
});
