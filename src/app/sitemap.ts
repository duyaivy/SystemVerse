import type { MetadataRoute } from "next";
import { CASE_STUDY_NAV_INDEX } from "@/content/caseStudies/navIndex";
import { CHAOS_SCENARIO_NAV_INDEX } from "@/content/chaos/navIndex";
import { LABS } from "@/content/fixtures/curriculum";
import { INTERVIEW_EXERCISE_NAV_INDEX } from "@/content/interview/navIndex";
import { FUNDAMENTAL_LESSON_NAV_INDEX } from "@/content/learning/navIndex";
import { FUNDAMENTAL_TRACKS } from "@/content/learning/tracks";
import { getSiteUrlOrigin } from "@/lib/siteConfig";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrlOrigin();

  const staticRoutes = [
    "",
    "/learn",
    "/labs",
    "/playground",
    "/case-studies",
    "/chaos",
    "/interview",
    "/challenges",
    "/privacy",
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((path) => ({
    url: `${baseUrl}${path}`,
    changeFrequency: path === "" ? "weekly" : "monthly",
    priority: path === "" ? 1 : 0.8,
  }));

  for (const track of FUNDAMENTAL_TRACKS) {
    entries.push({
      url: `${baseUrl}/learn/${track.slug}`,
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }

  const seenLabSlugs = new Set<string>();
  for (const lab of LABS) {
    seenLabSlugs.add(lab.slug);
    entries.push({
      url: `${baseUrl}/labs/${lab.slug}`,
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }

  for (const lesson of FUNDAMENTAL_LESSON_NAV_INDEX) {
    entries.push({
      url: `${baseUrl}/learn/${lesson.trackSlug}/${lesson.slug}`,
      changeFrequency: "monthly",
      priority: 0.75,
    });
    if (!seenLabSlugs.has(lesson.slug)) {
      seenLabSlugs.add(lesson.slug);
      entries.push({
        url: `${baseUrl}/labs/${lesson.slug}`,
        changeFrequency: "monthly",
        priority: 0.65,
      });
    }
  }

  for (const cs of CASE_STUDY_NAV_INDEX) {
    entries.push({
      url: `${baseUrl}/case-studies/${cs.slug}`,
      changeFrequency: "monthly",
      priority: 0.75,
    });
  }

  for (const scenario of CHAOS_SCENARIO_NAV_INDEX) {
    entries.push({
      url: `${baseUrl}/chaos/${scenario.slug}`,
      changeFrequency: "monthly",
      priority: 0.75,
    });
  }

  for (const ex of INTERVIEW_EXERCISE_NAV_INDEX) {
    entries.push({
      url: `${baseUrl}/interview/${ex.slug}`,
      changeFrequency: "monthly",
      priority: 0.75,
    });
  }

  return entries;
}
