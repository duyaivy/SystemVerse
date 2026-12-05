import type { Locale } from "@/lib/i18n";

export interface UiDictionary {
  readonly nav: {
    readonly groups: {
      readonly core: string;
      readonly practice: string;
      readonly system: string;
    };
    readonly items: {
      readonly dashboard: string;
      readonly learn: string;
      readonly labs: string;
      readonly caseStudies: string;
      readonly playground: string;
      readonly challenges: string;
      readonly chaos: string;
      readonly interview: string;
      readonly settings: string;
      readonly landing: string;
    };
  };
  readonly breadcrumbs: Readonly<Record<string, string>>;
  readonly difficulty: {
    readonly beginner: string;
    readonly intermediate: string;
    readonly advanced: string;
  };
  readonly appShell: {
    readonly openMobileMenu: string;
    readonly closeNavigation: string;
    readonly mainNavigation: string;
    readonly toggleSidebar: string;
    readonly searchButton: string;
    readonly openCommandPalette: string;
    readonly phaseBadge: string;
  };
}

const UI_VI: UiDictionary = {
  nav: {
    groups: {
      core: "Cốt lõi",
      practice: "Thực hành",
      system: "Hệ thống",
    },
    items: {
      dashboard: "Tổng quan",
      learn: "Học tập",
      labs: "Phòng Lab",
      caseStudies: "Case Studies",
      playground: "Playground",
      challenges: "Thử thách",
      chaos: "Chaos Lab",
      interview: "Phỏng vấn",
      settings: "Cài đặt",
      landing: "Trang chủ",
    },
  },
  breadcrumbs: {
    dashboard: "Tổng quan",
    learn: "Học tập",
    labs: "Phòng Lab",
    "case-studies": "Case Studies",
    playground: "Playground",
    challenges: "Thử thách",
    chaos: "Chaos Lab",
    interview: "Phỏng vấn",
    settings: "Cài đặt",
    signin: "Đăng nhập",
    shared: "Chia sẻ",
    privacy: "Quyền riêng tư",
  },
  difficulty: {
    beginner: "Cơ bản",
    intermediate: "Trung cấp",
    advanced: "Nâng cao",
  },
  appShell: {
    openMobileMenu: "Mở menu điều hướng",
    closeNavigation: "Đóng điều hướng",
    mainNavigation: "Điều hướng chính",
    toggleSidebar: "Thu gọn/mở rộng thanh bên",
    searchButton: "Tìm kiếm...",
    openCommandPalette: "Mở bảng lệnh",
    phaseBadge: "v1.0.0 · Sẵn sàng Phát hành",
  },
};

const UI_EN: UiDictionary = {
  nav: {
    groups: {
      core: "Core",
      practice: "Practice",
      system: "System",
    },
    items: {
      dashboard: "Dashboard",
      learn: "Learn",
      labs: "Labs",
      caseStudies: "Case Studies",
      playground: "Playground",
      challenges: "Challenges",
      chaos: "Chaos Lab",
      interview: "Interview",
      settings: "Settings",
      landing: "Landing",
    },
  },
  breadcrumbs: {
    dashboard: "Dashboard",
    learn: "Learn",
    labs: "Labs",
    "case-studies": "Case Studies",
    playground: "Playground",
    challenges: "Challenges",
    chaos: "Chaos Lab",
    interview: "Interview Prep",
    settings: "Settings",
    signin: "Sign In",
    shared: "Shared",
    privacy: "Privacy",
  },
  difficulty: {
    beginner: "Beginner",
    intermediate: "Intermediate",
    advanced: "Advanced",
  },
  appShell: {
    openMobileMenu: "Open mobile menu",
    closeNavigation: "Close navigation",
    mainNavigation: "Main Navigation",
    toggleSidebar: "Toggle sidebar",
    searchButton: "Search...",
    openCommandPalette: "Open command palette",
    phaseBadge: "v1.0.0 · Production Ready",
  },
};

export function getUiDictionary(locale: Locale): UiDictionary {
  return locale === "vi" ? UI_VI : UI_EN;
}
