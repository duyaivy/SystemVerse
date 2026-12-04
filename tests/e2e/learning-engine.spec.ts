import { expect, test, type Page } from "@playwright/test";

function attachErrorCollectors(page: Page): {
  pageErrors: string[];
  hydrationErrors: string[];
} {
  const pageErrors: string[] = [];
  const hydrationErrors: string[] = [];

  page.on("pageerror", (error) => {
    pageErrors.push(error.message);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (/hydration|did not match|server rendered html/i.test(text)) {
        hydrationErrors.push(text);
      }
    }
  });

  return { pageErrors, hydrationErrors };
}

test.describe("Phase 04–06 Learning Engine (96 Interactive Labs, Vietnamese Default)", () => {
  test("displays 96 systems labs across 12 tracks on /learn and filters by track, visualization mode, and query", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/learn");
    expect(res?.status()).toBe(200);

    await expect(
      page.getByText(/96 Phòng Lab Kỹ thuật Hệ thống · Tiến độ Khách cục bộ/i),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: "Internet và Mạng máy tính", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Mở rộng hệ thống và Cân bằng tải", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Caching (Bộ nhớ đệm)", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Nền tảng Cơ sở dữ liệu", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Hàng đợi thông điệp và Event Streaming", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Dữ liệu phân tán", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Kiến trúc Microservices", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Độ tin cậy và Khả năng phục hồi", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Thuật toán phân tán và Nội tại lưu trữ", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Bảo mật và Xác thực", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Quan sát hệ thống (Observability) và Hạ tầng", exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Kiến trúc quy mô lớn", exact: true })).toBeVisible();

    const searchInput = page.getByPlaceholder(/Tìm trong 96 bài lab tương tác/i);
    await searchInput.fill("Consistent Hashing");
    await expect(page.getByRole("link", { name: /Consistent Hashing/i })).toBeVisible();

    await searchInput.fill("Saga Pattern");
    await expect(page.getByRole("link", { name: /Saga Pattern/i })).toBeVisible();

    await searchInput.fill("");
    await page.getByRole("button", { name: "Khám phá từng bước" }).click();
    await expect(page.getByText(/Phân giải tên miền DNS/i).first()).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("executes interactive ProtocolTimelineVisualizer & persists Quiz + Challenge progress on DNS Resolution", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/learn/internet-and-networking/dns-resolution");
    expect(res?.status()).toBe(200);

    // Toggle Cache đệ quy HIT -> satisfies challenge immediately at step 1
    await page.getByRole("button", { name: /Cache đệ quy: MISS/i }).click();
    await expect(page.getByText("Kiểm chứng tương tác đã đạt")).toBeVisible();

    // Open Guided Steps tab & mark step 1 done
    await page.getByRole("tab", { name: /Các bước hướng dẫn & Thí nghiệm/i }).click();
    await page.getByRole("button", { name: "Đánh dấu hoàn thành" }).first().click();

    // Open Challenge & Quiz tab, answer all 5 questions and submit
    await page.getByRole("tab", { name: /Thử thách & Trắc nghiệm/i }).click();
    await expect(page.getByText("Kiểm tra kiến thức (5 câu hỏi)")).toBeVisible();

    const radioGroups = page.getByRole("radiogroup");
    const count = await radioGroups.count();
    expect(count).toBe(5);
    for (let i = 0; i < count; i += 1) {
      await radioGroups.nth(i).getByRole("radio").first().click();
    }
    await page.getByRole("button", { name: "Kiểm tra tất cả đáp án" }).click();
    await expect(page.getByText(/Điểm cao nhất: \d+ \/ 5/)).toBeVisible();

    // Reload and confirm challenge status persists from localStorage without hydration errors
    await page.reload();
    await expect(page.getByText("Kiểm chứng tương tác đã đạt")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("executes Consistent Hashing ring visualizer challenge in Track 02", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);
    const res = await page.goto("/learn/scaling-and-load-balancing/consistent-hashing");
    expect(res?.status()).toBe(200);

    await page.getByRole("button", { name: /Thêm Shard/i }).click();
    await page.getByRole("button", { name: "16", exact: true }).click();
    await expect(page.getByText("Đã vượt qua thử thách cân bằng lại vòng Hash")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("executes live DES Cache Stampede lesson simulation and storage/transaction visualizers", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    // Live DES Cache Stampede lesson
    const cacheRes = await page.goto("/learn/caching/cache-stampede-and-penetration");
    expect(cacheRes?.status()).toBe(200);

    await page.getByRole("button", { name: /Singleflight: TẮT/i }).click();
    await expect(page.getByRole("button", { name: /Singleflight: BẬT/i })).toBeVisible();
    await page.getByRole("button", { name: "Chạy mô phỏng" }).click();
    await expect(page.getByTitle("Thời gian ảo mô phỏng")).not.toContainText("(0ms)");
    await page.getByRole("button", { name: "Tạm dừng mô phỏng" }).click();

    // Track 04 B-Tree vs Hash interactive challenge
    const btreeRes = await page.goto("/learn/database-fundamentals/btree-vs-hash-index");
    expect(btreeRes?.status()).toBe(200);
    await expect(page.getByText(/KHÔNG \(Dự phòng quét tuần tự\)/i)).toBeVisible();
    await page.getByRole("button", { name: "B-Tree", exact: true }).click();
    await expect(page.getByText("Đã vượt qua thử thách chọn Index")).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });

  test("executes Track 05-08 & Track 12 interactive visualizers & live DES resilience controls", async ({
    page,
  }) => {
    const { pageErrors, hydrationErrors } = attachErrorCollectors(page);

    // Track 05: Kafka Partitions interactive partition scaling
    const kafkaRes = await page.goto("/learn/messaging-and-event-streaming/kafka-partitions");
    expect(kafkaRes?.status()).toBe(200);
    await expect(page.getByText("Kafka Partitions & Thứ tự thông điệp").first()).toBeVisible();
    await page.getByRole("button", { name: "3", exact: true }).click();
    await page.getByRole("button", { name: /Gửi Batch/i }).click();
    await expect(page.getByText(/Đã vượt qua thử thách thứ tự phân vùng/i)).toBeVisible();

    // Track 06: CAP Theorem interactive partition disconnect
    const capRes = await page.goto("/learn/distributed-data/cap-theorem");
    expect(capRes?.status()).toBe(200);
    await page.getByRole("button", { name: /Ngắt kết nối vùng mạng/i }).click();
    await page.getByRole("button", { name: /AP —/i }).click();
    await page.getByRole("button", { name: /CP —/i }).click();
    await expect(
      page.getByText(/Đã vượt qua thử thách đánh đổi CAP khi phân vùng/i),
    ).toBeVisible();

    // Track 07: Saga Pattern compensation & compensation failure
    const sagaRes = await page.goto("/learn/microservices/saga-pattern");
    expect(sagaRes?.status()).toBe(200);
    await page.getByRole("button", { name: /Làm lỗi Bước 3/i }).click();
    await page.getByRole("button", { name: "ON", exact: true }).click();
    await expect(page.getByText(/COMPENSATION_FAILED/i).first()).toBeVisible();
    await expect(page.getByText(/Đã vượt qua thử thách bù trừ Saga/i)).toBeVisible();

    // Track 08: Circuit Breaker live DES worker toggle & playback
    const cbRes = await page.goto("/learn/reliability-and-resilience/circuit-breaker");
    expect(cbRes?.status()).toBe(200);
    await page.getByRole("button", { name: /Circuit Breaker: TẮT/i }).click();
    await expect(page.getByRole("button", { name: /Circuit Breaker: BẬT/i })).toBeVisible();
    await page.getByRole("button", { name: "Chạy mô phỏng" }).click();
    await expect(page.getByTitle("Thời gian ảo mô phỏng")).not.toContainText("(0ms)");
    await page.getByRole("button", { name: "Tạm dừng mô phỏng" }).click();

    // Track 12 (Phase 06): Multi-tenancy & Tenant Isolation interactive BOLA + noisy-neighbor challenge
    const mtRes = await page.goto(
      "/learn/large-scale-architecture/multi-tenancy-and-tenant-isolation",
    );
    expect(mtRes?.status()).toBe(200);
    await expect(page.getByText("Multi-tenancy và Cô lập Tenant").first()).toBeVisible();
    await page.getByRole("button", { name: /Kiểm tra đọc chéo Tenant \(BOLA\)/i }).click();
    await page.getByRole("button", { name: /Tenant A: 250 RPS/i }).click();
    await page.getByRole("button", { name: /Bảo mật cấp dòng DB \(RLS\)/i }).click();
    await page.getByRole("button", { name: /Quota theo Tenant \+ Bulkhead/i }).click();
    await expect(
      page.getByText(
        /Hoàn thành thử thách: Đã xác minh phân quyền chéo Tenant & cô lập Noisy-Neighbor/i,
      ),
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(hydrationErrors).toEqual([]);
  });
});
