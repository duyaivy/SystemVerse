import * as React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, act } from "@testing-library/react";
import { DifficultyBadge } from "@/components/shared/DifficultyBadge";
import { MetricsCard } from "@/components/shared/MetricsCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { SimulationToolbar } from "@/components/lab/SimulationToolbar";
import { NodeInspectorPanel } from "@/components/lab/NodeInspectorPanel";
import { SearchInterface } from "@/components/layout/SearchInterface";
import type { TopologyNodeFixture } from "@/content/fixtures/curriculum";
import { useLocaleStore } from "@/stores/localeStore";

beforeEach(() => {
  useLocaleStore.getState().setLocale("vi");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  useLocaleStore.getState().setLocale("vi");
});

const SAMPLE_NODE: TopologyNodeFixture = {
  id: "api-2",
  label: "API Node B (GC Pause)",
  kind: "service",
  status: "degraded",
  x: 68,
  y: 50,
  metrics: {
    rps: 300,
    p95LatencyMs: 214,
    cpuPct: 91,
    queueDepth: 48,
    errorRatePct: 0.8,
  },
  config: {
    maxConcurrency: 128,
    timeoutMs: 500,
    replicas: 1,
  },
};

describe("DifficultyBadge", () => {
  it("renders Vietnamese labels by default (Cơ bản, Trung cấp, Nâng cao)", () => {
    const { rerender } = render(<DifficultyBadge difficulty="beginner" />);
    expect(screen.getByText("Cơ bản")).toBeInTheDocument();

    rerender(<DifficultyBadge difficulty="intermediate" />);
    expect(screen.getByText("Trung cấp")).toBeInTheDocument();

    rerender(<DifficultyBadge difficulty="advanced" />);
    expect(screen.getByText("Nâng cao")).toBeInTheDocument();
  });

  it("switches to English labels when locale is set to 'en'", () => {
    act(() => {
      useLocaleStore.getState().setLocale("en");
    });

    const { rerender } = render(<DifficultyBadge difficulty="beginner" />);
    expect(screen.getByText("Beginner")).toBeInTheDocument();

    rerender(<DifficultyBadge difficulty="intermediate" />);
    expect(screen.getByText("Intermediate")).toBeInTheDocument();

    rerender(<DifficultyBadge difficulty="advanced" />);
    expect(screen.getByText("Advanced")).toBeInTheDocument();
  });
});

describe("MetricsCard", () => {
  it("renders label, value, delta, and sublabel", () => {
    render(
      <MetricsCard
        label="p95 Latency"
        value="214ms"
        delta="+18ms"
        tone="warning"
        sublabel="Tail spike under skew"
      />,
    );

    expect(screen.getByText("p95 Latency")).toBeInTheDocument();
    expect(screen.getByText("214ms")).toBeInTheDocument();
    expect(screen.getByText("+18ms")).toBeInTheDocument();
    expect(screen.getByText("Tail spike under skew")).toBeInTheDocument();
  });

  it("renders cleanly without optional delta or sublabel", () => {
    render(<MetricsCard label="Throughput" value={1200} />);

    expect(screen.getByText("Throughput")).toBeInTheDocument();
    expect(screen.getByText("1200")).toBeInTheDocument();
  });
});

describe("EmptyState", () => {
  it("renders title, description, and action node", () => {
    render(
      <EmptyState
        title="No matching labs"
        description="Try clearing your filters or searching another track."
        action={<button type="button">Reset Filters</button>}
      />,
    );

    expect(screen.getByText("No matching labs")).toBeInTheDocument();
    expect(
      screen.getByText("Try clearing your filters or searching another track."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset Filters" })).toBeInTheDocument();
  });
});

describe("SimulationToolbar", () => {
  it("renders Vietnamese labels by default, virtual clock formatting, seed, and triggers callbacks", () => {
    const onTogglePlay = vi.fn();
    const onStep = vi.fn();
    const onReset = vi.fn();
    const onSpeedChange = vi.fn();

    const { rerender } = render(
      <SimulationToolbar
        isPlaying={false}
        speed={1}
        seed={4201}
        virtualTimeMs={0}
        onTogglePlay={onTogglePlay}
        onStep={onStep}
        onReset={onReset}
        onSpeedChange={onSpeedChange}
      />,
    );

    expect(screen.getByText("T+0.00s")).toBeInTheDocument();
    expect(screen.getByText("(0ms)")).toBeInTheDocument();
    expect(screen.getByText("#4201")).toBeInTheDocument();

    const playButton = screen.getByRole("button", { name: "Chạy mô phỏng" });
    const stepButton = screen.getByRole("button", {
      name: "Tiến thêm 50 mili-giây",
    });
    const resetButton = screen.getByRole("button", { name: "Đặt lại đồng hồ mô phỏng" });

    expect(stepButton).toBeEnabled();

    fireEvent.click(playButton);
    expect(onTogglePlay).toHaveBeenCalledTimes(1);

    fireEvent.click(stepButton);
    expect(onStep).toHaveBeenCalledTimes(1);

    fireEvent.click(resetButton);
    expect(onReset).toHaveBeenCalledTimes(1);

    const speed1x = screen.getByRole("button", { name: "1x" });
    const speed2x = screen.getByRole("button", { name: "2x" });
    expect(speed1x).toHaveAttribute("aria-pressed", "true");
    expect(speed2x).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(speed2x);
    expect(onSpeedChange).toHaveBeenCalledWith(2);

    rerender(
      <SimulationToolbar
        isPlaying={true}
        speed={2}
        seed={4201}
        virtualTimeMs={1250}
        onTogglePlay={onTogglePlay}
        onStep={onStep}
        onReset={onReset}
        onSpeedChange={onSpeedChange}
      />,
    );

    expect(screen.getByText("T+1.25s")).toBeInTheDocument();
    expect(screen.getByText("(1250ms)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tạm dừng mô phỏng" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tiến thêm 50 mili-giây" }),
    ).toBeDisabled();
  });

  it("switches SimulationToolbar controls cleanly to English when locale is set to 'en'", () => {
    const noop = vi.fn();
    const { rerender } = render(
      <SimulationToolbar
        isPlaying={false}
        speed={1}
        seed={4201}
        virtualTimeMs={0}
        onTogglePlay={noop}
        onStep={noop}
        onReset={noop}
        onSpeedChange={noop}
      />,
    );

    act(() => {
      useLocaleStore.getState().setLocale("en");
    });

    expect(screen.getByRole("button", { name: "Play simulation" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Step simulation forward 50 milliseconds" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset simulation clock" })).toBeInTheDocument();

    rerender(
      <SimulationToolbar
        isPlaying={true}
        speed={1}
        seed={4201}
        virtualTimeMs={500}
        onTogglePlay={noop}
        onStep={noop}
        onReset={noop}
        onSpeedChange={noop}
      />,
    );
    expect(screen.getByRole("button", { name: "Pause simulation" })).toBeInTheDocument();
  });
});

describe("NodeInspectorPanel", () => {
  it("renders Vietnamese empty state by default when node is null and switches to English", () => {
    render(<NodeInspectorPanel node={null} />);

    expect(screen.getByText("Chưa chọn Node")).toBeInTheDocument();

    act(() => {
      useLocaleStore.getState().setLocale("en");
    });

    expect(screen.getByText("No Node Selected")).toBeInTheDocument();
  });

  it("renders Vietnamese node telemetry by default, calls onToggleNodeStatus, and switches to English", () => {
    const onToggleNodeStatus = vi.fn();
    render(
      <NodeInspectorPanel node={SAMPLE_NODE} onToggleNodeStatus={onToggleNodeStatus} />,
    );

    expect(
      screen.getByRole("complementary", { name: "Trình kiểm tra cho API Node B (GC Pause)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("API Node B (GC Pause)")).toBeInTheDocument();
    expect(screen.getByText(/ID: api-2/)).toBeInTheDocument();
    expect(screen.getByText("Suy giảm")).toBeInTheDocument();
    expect(screen.getByText("214")).toBeInTheDocument();
    expect(screen.getByText("91%")).toBeInTheDocument();
    expect(screen.getByText("(bão hòa)")).toBeInTheDocument();
    expect(screen.getByText("128")).toBeInTheDocument();
    expect(screen.getByText("500ms")).toBeInTheDocument();

    const toggleButton = screen.getByRole("button", { name: /Đổi trạng thái \(degraded\)/ });
    fireEvent.click(toggleButton);
    expect(onToggleNodeStatus).toHaveBeenCalledWith("api-2");

    act(() => {
      useLocaleStore.getState().setLocale("en");
    });

    expect(
      screen.getByRole("complementary", { name: "Inspector for API Node B (GC Pause)" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Degraded")).toBeInTheDocument();
    expect(screen.getByText("(saturated)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Toggle Status \(degraded\)/ })).toBeInTheDocument();
  });
});

describe("SearchInterface", () => {
  it("renders Vietnamese labels by default, triggers callbacks, and switches cleanly to English", () => {
    const onQueryChange = vi.fn();
    const onDifficultyChange = vi.fn();

    const { rerender } = render(
      <SearchInterface
        query=""
        onQueryChange={onQueryChange}
        difficultyFilter="all"
        onDifficultyChange={onDifficultyChange}
        resultCount={4}
      />,
    );

    expect(screen.getByText("4 kết quả")).toBeInTheDocument();
    const searchInput = screen.getByRole("textbox", { name: "Tìm kiếm" });
    fireEvent.change(searchInput, { target: { value: "raft" } });
    expect(onQueryChange).toHaveBeenCalledWith("raft");

    rerender(
      <SearchInterface
        query="raft"
        onQueryChange={onQueryChange}
        difficultyFilter="all"
        onDifficultyChange={onDifficultyChange}
        resultCount={1}
      />,
    );

    expect(screen.getByText("1 kết quả")).toBeInTheDocument();
    const clearButton = screen.getByRole("button", { name: "Xóa từ khóa tìm kiếm" });
    fireEvent.click(clearButton);
    expect(onQueryChange).toHaveBeenCalledWith("");

    fireEvent.click(screen.getByRole("button", { name: "Cơ bản" }));
    expect(onDifficultyChange).toHaveBeenCalledWith("beginner");

    fireEvent.click(screen.getByRole("button", { name: "Trung cấp" }));
    expect(onDifficultyChange).toHaveBeenCalledWith("intermediate");

    fireEvent.click(screen.getByRole("button", { name: "Nâng cao" }));
    expect(onDifficultyChange).toHaveBeenCalledWith("advanced");

    act(() => {
      useLocaleStore.getState().setLocale("en");
    });

    expect(screen.getByText("1 result")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Search" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear search query" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Beginner" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Medium" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Advanced" })).toBeInTheDocument();

    rerender(
      <SearchInterface
        query=""
        onQueryChange={onQueryChange}
        difficultyFilter="all"
        onDifficultyChange={onDifficultyChange}
        resultCount={4}
      />,
    );
    expect(screen.getByText("4 results")).toBeInTheDocument();
  });
});
