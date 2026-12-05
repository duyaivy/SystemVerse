"use client";

import * as React from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FlaskConical,
  GitBranch,
  Layers,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { LocaleToggle } from "@/components/layout/LocaleToggle";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getLabs, getTracks } from "@/content/fixtures/curriculumVi";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";

export function LandingPageClient(): React.JSX.Element {
  const locale = useLocale();
  const tracks = getTracks(locale);
  const labs = getLabs(locale);

  const features = [
    {
      icon: Cpu,
      title: tBi(
        locale,
        "Engine Sự kiện Rời rạc Tất định",
        "Deterministic Discrete-Event Engine",
      ),
      description: tBi(
        locale,
        "Mọi topology, thay đổi tham số và lịch trình lỗi đều chạy với PRNG theo seed và đồng hồ ảo trong Web Worker — tái lập chính xác đến từng mili-giây.",
        "Every topology, parameter change, and fault schedule runs with a seeded PRNG and virtual clock inside a Web Worker—reproducible to the millisecond.",
      ),
      tag: "DES Engine",
    },
    {
      icon: Layers,
      title: tBi(
        locale,
        "Trực quan hóa Kiến trúc 3D",
        "3D Architecture Visualization",
      ),
      description: tBi(
        locale,
        "Quan sát luồng request trực tiếp, tích tụ hàng đợi, bão hòa node và phân mảnh split-brain bằng Three.js / React Three Fiber mà lớp dựng hình không tự quyết định trạng thái.",
        "Inspect live request flows, queue buildup, node saturation, and split-brain partitions in Three.js / React Three Fiber with zero renderer-owned truth.",
      ),
      tag: "R3F / Three.js",
    },
    {
      icon: ShieldAlert,
      title: tBi(
        locale,
        "Tiêm lỗi & Diễn tập Chaos",
        "Fault Injection & Chaos Drills",
      ),
      description: tBi(
        locale,
        "Chủ động phá vỡ hệ thống bằng đột biến độ trễ, xóa trắng cache, sập node và phân mảnh mạng bất đối xứng — rồi kiểm chứng giải pháp khắc phục.",
        "Break systems deliberately with latency spikes, cache flushes, node crashes, and asymmetric network partitions—then verify your mitigations.",
      ),
      tag: "Chaos Lab",
    },
    {
      icon: Activity,
      title: tBi(
        locale,
        "Telemetry & Giới hạn Minh bạch",
        "Honest Telemetry & Limitations",
      ),
      description: tBi(
        locale,
        "Theo dõi độ trễ p50/p95/p99, thông lượng và tỉ lệ lỗi đi kèm tài liệu rõ ràng về mọi giả định và ranh giới của từng mô hình mô phỏng.",
        "Observe p50/p95/p99 latency, throughput, and error rates alongside explicit documentation of every simulation model's assumptions and boundaries.",
      ),
      tag: "p50 / p95 / p99",
    },
  ] as const;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-accent focus:px-3 focus:py-1.5 focus:text-xs focus:font-semibold focus:text-accent-foreground"
      >
        {tBi(locale, "Chuyển đến nội dung chính", "Skip to main content")}
      </a>

      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex h-6 w-6 items-center justify-center rounded border border-accent/40 bg-accent-muted text-accent">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-sm">SystemVerse</span>
            <Badge variant="accent" className="hidden sm:inline-flex">
              v1.0.0 · 96 Labs
            </Badge>
          </Link>

          <nav
            aria-label={tBi(locale, "Điều hướng chính", "Primary")}
            className="hidden items-center gap-5 text-xs text-muted-foreground md:flex"
          >
            <Link href="/learn" className="transition-colors hover:text-foreground">
              {tBi(locale, "Chương trình học", "Curriculum")}
            </Link>
            <Link href="/labs" className="transition-colors hover:text-foreground">
              {tBi(locale, "Phòng Lab", "Labs")}
            </Link>
            <Link href="/playground" className="transition-colors hover:text-foreground">
              Playground
            </Link>
            <Link href="/chaos" className="transition-colors hover:text-foreground">
              Chaos Lab
            </Link>
            <Link href="/interview" className="transition-colors hover:text-foreground">
              {tBi(locale, "Phỏng vấn", "Interview")}
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <LocaleToggle />
            <ThemeToggle />
            <Link
              href="/dashboard"
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-accent px-3 text-xs font-medium text-accent-foreground transition-opacity hover:opacity-90"
            >
              {tBi(locale, "Mở nền tảng", "Open Platform")}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {/* Hero Section */}
        <section className="border-b border-border bg-tech-grid">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <div className="mb-4 flex flex-wrap items-center gap-2">
                  <Badge variant="accent">
                    {tBi(locale, "Giáo dục Hệ thống Tất định", "Deterministic Systems Education")}
                  </Badge>
                  <span className="font-mono-tabular text-[11px] text-muted-foreground">
                    {tBi(
                      locale,
                      "96 Phòng Lab Tương tác · 12 Case Study Thực tế",
                      "96 Interactive Labs · 12 Real-World Case Studies",
                    )}
                  </span>
                </div>

                <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
                  {locale === "vi" ? (
                    <>
                      Học Hệ Thống.
                      <br />
                      Xây Hệ Thống.
                      <br />
                      <span className="text-accent">Phá Hệ Thống.</span>
                    </>
                  ) : (
                    <>
                      Learn Systems.
                      <br />
                      Build Systems.
                      <br />
                      <span className="text-accent">Break Systems.</span>
                    </>
                  )}
                </h1>

                <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  {tBi(
                    locale,
                    "SystemVerse là nền tảng kỹ thuật 3D tương tác giúp làm chủ Kiến trúc Backend, System Design và Hệ thống Phân tán thông qua mô phỏng sự kiện rời rạc tất định, tiêm lỗi (fault injection) và các bài lab thực hành.",
                    "SystemVerse is an interactive 3D engineering platform for mastering Backend Architecture, System Design, and Distributed Systems through deterministic discrete-event simulations, fault injection, and hands-on architecture labs.",
                  )}
                </p>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href="/labs/load-balancer-tail-latency"
                    className="inline-flex h-9 items-center gap-2 rounded-md bg-accent px-4 text-xs font-semibold text-accent-foreground transition-opacity hover:opacity-90"
                  >
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    {tBi(locale, "Mở Lab Tương tác", "Launch Lab Preview")}
                  </Link>
                  <Link
                    href="/learn"
                    className="inline-flex h-9 items-center gap-2 rounded-md border border-border bg-surface px-4 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
                  >
                    {tBi(locale, "Khám phá 12 Track", "Explore 12 Tracks")}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    {tBi(locale, "Không tạo lưu lượng mạng thật", "Zero real network traffic")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    {tBi(locale, "Seed tái lập 100% tất định", "100% reproducible seeds")}
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
                    {tBi(locale, "Minh bạch giới hạn mô hình", "Explicit model limitations")}
                  </span>
                </div>
              </div>

              {/* Crisp Technical Telemetry Preview Card */}
              <div className="lg:col-span-5">
                <Card className="overflow-hidden border-border-strong bg-surface">
                  <div className="flex items-center justify-between border-b border-border bg-surface-elevated px-3.5 py-2">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-success" />
                      <span className="font-mono-tabular text-[11px] font-medium text-foreground">
                        lab://load-balancer-tail-latency
                      </span>
                    </div>
                    <Badge variant="muted">
                      {tBi(locale, "Mô phỏng mẫu", "Telemetry Preview")}
                    </Badge>
                  </div>
                  <CardContent className="space-y-3 p-4">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded border border-border bg-background p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {tBi(locale, "Thông lượng", "Throughput")}
                        </div>
                        <div className="font-mono-tabular mt-1 text-base font-semibold text-foreground">
                          1,200 <span className="text-[10px] font-normal text-muted-foreground">RPS</span>
                        </div>
                      </div>
                      <div className="rounded border border-border bg-background p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {tBi(locale, "Độ trễ p95", "p95 Latency")}
                        </div>
                        <div className="font-mono-tabular mt-1 text-base font-semibold text-warning">
                          214 <span className="text-[10px] font-normal text-muted-foreground">ms</span>
                        </div>
                      </div>
                      <div className="rounded border border-border bg-background p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                          {tBi(locale, "Tỉ lệ lỗi", "Error Rate")}
                        </div>
                        <div className="font-mono-tabular mt-1 text-base font-semibold text-success">
                          0.20%
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5 rounded border border-border bg-background p-3 font-mono-tabular text-[11px]">
                      <div className="flex items-center justify-between text-muted-foreground">
                        <span>seed=4201</span>
                        <span>algo=round-robin</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-foreground">api-node-a</span>
                        <span className="text-success">healthy · 28ms · q=2</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-foreground">api-node-b</span>
                        <span className="text-warning">degraded · 214ms · q=48</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-foreground">api-node-c</span>
                        <span className="text-success">healthy · 31ms · q=3</span>
                      </div>
                    </div>

                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      {tBi(
                        locale,
                        "Ảnh chụp telemetry minh họa cho bài lab Load Balancer. Mô phỏng DES trên Web Worker và cảnh 3D Three.js chạy trực tiếp trong workspace.",
                        "Telemetry snapshot for the Load Balancer lab. Live Web Worker DES ticks and Three.js 3D visualization run directly inside the lab workspace.",
                      )}
                    </p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Product Vision */}
        <section className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mb-8 max-w-2xl">
              <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-accent">
                {tBi(locale, "Tầm nhìn Sản phẩm", "Product Vision")}
              </div>
              <h2 className="mt-1 text-xl font-semibold tracking-tight">
                {tBi(
                  locale,
                  "Ngừng học vẹt sơ đồ tĩnh. Tự tay kiểm chứng hành vi hệ thống sống.",
                  "Stop memorizing static diagrams. Interrogate live system behavior.",
                )}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {locale === "vi" ? (
                  <>
                    Mỗi bài lab trong SystemVerse tuân theo quy trình{" "}
                    <span className="font-medium text-foreground">
                      Học → Xây → Phá → Kiểm chứng
                    </span>{" "}
                    giúp kỹ sư xây dựng trực giác vững chắc về hàng đợi, backpressure, độ trễ đuôi
                    (p95/p99), caching, storage engine và đồng thuận phân tán.
                  </>
                ) : (
                  <>
                    Every lab in SystemVerse follows the{" "}
                    <span className="font-medium text-foreground">
                      Learn → Build → Break → Verify
                    </span>{" "}
                    workflow so engineers build durable intuition for queues, backpressure, tail
                    latency, caching, storage engines, and distributed consensus.
                  </>
                )}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => {
                const Icon = feature.icon;
                return (
                  <Card key={feature.tag} className="p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="flex h-7 w-7 items-center justify-center rounded border border-border bg-surface-elevated text-accent">
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      <span className="font-mono-tabular text-[10px] text-muted-foreground">
                        {feature.tag}
                      </span>
                    </div>
                    <h3 className="text-xs font-semibold text-foreground">{feature.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {feature.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Learning Roadmap (8 Master Tracks / 12 Fundamental Tracks · 96 Labs) */}
        <section className="border-b border-border bg-surface/40">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-accent">
                  {tBi(locale, "Kiến trúc Chương trình học", "Curriculum Architecture")}
                </div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">
                  {tBi(
                    locale,
                    "8 Lộ trình Chính · 12 Track Chuyên đề · 96 Phòng Lab",
                    "8 Master Tracks · 12 Fundamental Tracks · 96 Labs",
                  )}
                </h2>
              </div>
              <Link
                href="/learn"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                {tBi(locale, "Xem toàn bộ chương trình", "Browse full curriculum")}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {tracks.map((track) => (
                <Link
                  key={track.id}
                  href={`/learn/${track.slug}`}
                  className="group rounded-md border border-border bg-surface p-3.5 transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono-tabular text-xs font-semibold text-accent">
                      {track.code}
                    </span>
                    <DifficultyBadge difficulty={track.difficulty} />
                  </div>
                  <h3 className="text-xs font-semibold text-foreground group-hover:text-accent">
                    {track.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                    {track.description}
                  </p>
                  <div className="font-mono-tabular mt-3 flex items-center justify-between border-t border-border pt-2 text-[10px] text-muted-foreground">
                    <span>
                      {tBi(
                        locale,
                        `${track.targetLabCount} lab mục tiêu`,
                        `${track.targetLabCount} planned labs`,
                      )}
                    </span>
                    <span>
                      {tBi(
                        locale,
                        `${track.previewLessonsCount} bản xem trước`,
                        `${track.previewLessonsCount} preview`,
                      )}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Interactive Labs Preview */}
        <section className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <div className="font-mono-tabular text-[11px] uppercase tracking-wider text-accent">
                  {tBi(locale, "Phòng Lab Tương tác", "Interactive Labs Preview")}
                </div>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">
                  {tBi(
                    locale,
                    "Khảo sát topology, trạng thái node và bảng điều khiển thời gian thực",
                    "Inspect topologies, node health, and resizable lab controls",
                  )}
                </h2>
              </div>
              <Link
                href="/labs"
                className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline"
              >
                {tBi(locale, "Xem tất cả phòng lab", "View all preview labs")}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {labs.map((lab) => (
                <Link
                  key={lab.slug}
                  href={`/labs/${lab.slug}`}
                  className="group flex flex-col justify-between rounded-md border border-border bg-surface p-4 transition-colors hover:border-border-strong hover:bg-surface-hover"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular rounded border border-border bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium text-accent">
                          {lab.trackCode}
                        </span>
                        <DifficultyBadge difficulty={lab.difficulty} />
                      </div>
                      <span className="font-mono-tabular text-[11px] text-muted-foreground">
                        {tBi(
                          locale,
                          `${lab.nodes.length} node · Seed ${lab.defaultSeed}`,
                          `${lab.nodes.length} nodes · Seed ${lab.defaultSeed}`,
                        )}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-foreground group-hover:text-accent">
                      {lab.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                      {lab.summary}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-border pt-2.5 text-[11px]">
                    <span className="font-mono-tabular text-muted-foreground">
                      {tBi(
                        locale,
                        `~${lab.estimatedMinutes} phút · ${lab.objectives.length} mục tiêu`,
                        `~${lab.estimatedMinutes} min · ${lab.objectives.length} objectives`,
                      )}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-accent">
                      {tBi(locale, "Mở workspace", "Open workspace")}
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section>
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <Card className="flex flex-col items-start justify-between gap-6 border-border-strong bg-surface p-6 sm:flex-row sm:items-center">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-accent">
                  <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {tBi(
                      locale,
                      "Workspace Mở · Không cần đăng nhập",
                      "Open Workspace · No Sign-In Required",
                    )}
                  </span>
                </div>
                <h2 className="mt-1.5 text-lg font-semibold tracking-tight">
                  {tBi(
                    locale,
                    "Sẵn sàng trải nghiệm nền tảng mô phỏng SystemVerse?",
                    "Ready to inspect the SystemVerse platform?",
                  )}
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  {tBi(
                    locale,
                    "Khám phá bảng điều khiển, bảng lệnh nhanh (⌘K), trình kiểm tra lab 3D và 96 bài học tương tác.",
                    "Explore the dashboard, keyboard command palette (⌘K), 3D lab inspector, and 96 interactive labs.",
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/playground"
                  className="inline-flex h-9 items-center rounded-md border border-border bg-surface-elevated px-3.5 text-xs font-medium text-foreground hover:bg-surface-hover"
                >
                  {tBi(locale, "Mở Playground", "Open Playground")}
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-accent px-4 text-xs font-semibold text-accent-foreground hover:opacity-90"
                >
                  {tBi(locale, "Vào Dashboard", "Enter Dashboard")}
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 text-[11px] text-muted-foreground sm:flex-row sm:px-6">
          <span>
            {tBi(
              locale,
              "SystemVerse · Học Hệ Thống. Xây Hệ Thống. Phá Hệ Thống.",
              "SystemVerse · Learn Systems. Build Systems. Break Systems.",
            )}
          </span>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground transition-colors">
              {tBi(locale, "Quyền riêng tư & Dữ liệu", "Privacy & Data")}
            </Link>
            <span className="font-mono-tabular">
              {tBi(
                locale,
                "v1.0.0 · Song ngữ Tiếng Việt (mặc định) & English",
                "v1.0.0 · Bilingual Tiếng Việt (default) & English",
              )}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
