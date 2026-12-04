export interface AchievementDefinition {
  readonly code: string;
  readonly titleVi: string;
  readonly titleEn: string;
  readonly descriptionVi: string;
  readonly descriptionEn: string;
  readonly category: "learning" | "challenge" | "architecture" | "migration";
  readonly points: number;
  readonly schemaVersion: 1;
}

export const ACHIEVEMENT_CATALOG: ReadonlyArray<AchievementDefinition> = [
  {
    code: "first_lesson_visited",
    titleVi: "Khởi động Hệ thống",
    titleEn: "System Boot",
    descriptionVi: "Mở và khám phá bài học nền tảng đầu tiên trên SystemVerse.",
    descriptionEn: "Open and explore your first fundamental lesson on SystemVerse.",
    category: "learning",
    points: 10,
    schemaVersion: 1,
  },
  {
    code: "first_quiz_passed",
    titleVi: "Vượt qua Kiểm tra Đầu tiên",
    titleEn: "First Knowledge Check Passed",
    descriptionVi: "Đạt điểm chuẩn do máy chủ chấm cho một bài kiểm tra kiến thức.",
    descriptionEn: "Pass a server-graded lesson knowledge quiz.",
    category: "learning",
    points: 25,
    schemaVersion: 1,
  },
  {
    code: "five_quizzes_passed",
    titleVi: "Nền tảng Vững chắc",
    titleEn: "Solid Foundations",
    descriptionVi: "Đạt điểm chuẩn do máy chủ chấm ở ít nhất 5 bài học khác nhau.",
    descriptionEn: "Pass server-graded quizzes across at least 5 distinct lessons.",
    category: "learning",
    points: 75,
    schemaVersion: 1,
  },
  {
    code: "verified_challenge_solver",
    titleVi: "Kỹ sư Đạt chuẩn SLA",
    titleEn: "SLA Verified Engineer",
    descriptionVi:
      "Hoàn thành một thử thách DES được máy chủ tái lập tất định và xác minh đạt SLA.",
    descriptionEn:
      "Complete a DES challenge deterministically replayed and verified by the server.",
    category: "challenge",
    points: 50,
    schemaVersion: 1,
  },
  {
    code: "architect_creator",
    titleVi: "Kiến trúc sư Hệ thống",
    titleEn: "System Architect",
    descriptionVi: "Lưu thiết kế kiến trúc đầu tiên kèm lịch sử phiên bản trên máy chủ.",
    descriptionEn: "Save your first versioned architecture document on the server.",
    category: "architecture",
    points: 30,
    schemaVersion: 1,
  },
  {
    code: "architect_sharer",
    titleVi: "Chia sẻ Bản thiết kế",
    titleEn: "Blueprint Publisher",
    descriptionVi: "Tạo liên kết chia sẻ công khai hoặc không công khai cho một kiến trúc đã lưu.",
    descriptionEn: "Create a public or unlisted share link for a saved architecture.",
    category: "architecture",
    points: 30,
    schemaVersion: 1,
  },
  {
    code: "guest_migrator",
    titleVi: "Đồng bộ Tiến độ Khách",
    titleEn: "Cloud Progress Synced",
    descriptionVi: "Hợp nhất thành công tiến độ học tập cục bộ từ chế độ Khách vào tài khoản.",
    descriptionEn: "Merge local guest learning progress into an authenticated account.",
    category: "migration",
    points: 20,
    schemaVersion: 1,
  },
] as const;
