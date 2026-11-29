import { describe, expect, it } from "vitest";
import {
  deriveNodeVisualState,
  getNodeKindAccentColor,
  getNodeVisualToken,
  getPacketVisualToken,
  getQualitySettings,
} from "@/scene/lib/visualSemantics";
import type {
  GraphicsQuality,
  PacketVisualKind,
  SceneNodeKind,
  SceneVisualState,
} from "@/scene/types";

describe("visualSemantics", () => {
  describe("deriveNodeVisualState", () => {
    it("returns healthy for nominal utilization, queue, and status", () => {
      expect(
        deriveNodeVisualState({
          status: "healthy",
          isBackpressured: false,
          modeledUtilization: 0.45,
          queueDepth: 2,
          maxQueueDepth: 12,
        }),
      ).toBe("healthy");

      expect(
        deriveNodeVisualState({
          status: "healthy",
          isBackpressured: false,
          modeledUtilization: 0.849,
          queueDepth: 0,
          maxQueueDepth: 0,
        }),
      ).toBe("healthy");
    });

    it("returns overloaded when backpressured, utilization >= 0.85, or queue >= 70%", () => {
      expect(
        deriveNodeVisualState({
          status: "healthy",
          isBackpressured: true,
          modeledUtilization: 0.3,
          queueDepth: 1,
          maxQueueDepth: 12,
        }),
      ).toBe("overloaded");

      expect(
        deriveNodeVisualState({
          status: "healthy",
          isBackpressured: false,
          modeledUtilization: 0.85,
          queueDepth: 0,
          maxQueueDepth: 12,
        }),
      ).toBe("overloaded");

      expect(
        deriveNodeVisualState({
          status: "healthy",
          isBackpressured: false,
          modeledUtilization: 0.96,
          queueDepth: 2,
          maxQueueDepth: 12,
        }),
      ).toBe("overloaded");

      expect(
        deriveNodeVisualState({
          status: "healthy",
          isBackpressured: false,
          modeledUtilization: 0.4,
          queueDepth: 7,
          maxQueueDepth: 10,
        }),
      ).toBe("overloaded");

      expect(
        deriveNodeVisualState({
          status: "healthy",
          isBackpressured: false,
          modeledUtilization: 0.5,
          queueDepth: 10,
          maxQueueDepth: 12,
        }),
      ).toBe("overloaded");
    });

    it("returns offline when node status is failed, taking precedence over other flags", () => {
      expect(
        deriveNodeVisualState(
          {
            status: "failed",
            isBackpressured: true,
            modeledUtilization: 0,
            queueDepth: 0,
            maxQueueDepth: 12,
          },
          true,
        ),
      ).toBe("offline");
    });

    it("returns recovering when status is degraded or recentlyRecovered is true", () => {
      expect(
        deriveNodeVisualState({
          status: "degraded",
          isBackpressured: false,
          modeledUtilization: 0.5,
          queueDepth: 2,
          maxQueueDepth: 12,
        }),
      ).toBe("recovering");

      expect(
        deriveNodeVisualState(
          {
            status: "healthy",
            isBackpressured: true,
            modeledUtilization: 0.95,
            queueDepth: 11,
            maxQueueDepth: 12,
          },
          true,
        ),
      ).toBe("recovering");
    });
  });

  describe("getNodeVisualToken", () => {
    it("provides distinct non-color indicators (glyph and indicatorShape) across all 4 states", () => {
      const states: readonly SceneVisualState[] = [
        "healthy",
        "overloaded",
        "offline",
        "recovering",
      ];

      const tokens = states.map((state) => getNodeVisualToken(state));

      const glyphs = new Set(tokens.map((t) => t.glyph));
      const shapes = new Set(tokens.map((t) => t.indicatorShape));
      const colors = new Set(tokens.map((t) => t.primaryHex));
      const labels = new Set(tokens.map((t) => t.label));

      expect(glyphs.size).toBe(4);
      expect(shapes.size).toBe(4);
      expect(colors.size).toBe(4);
      expect(labels.size).toBe(4);

      expect(getNodeVisualToken("healthy")).toMatchObject({
        state: "healthy",
        glyph: "✓",
        indicatorShape: "ring",
        dashedRing: false,
      });
      expect(getNodeVisualToken("overloaded")).toMatchObject({
        state: "overloaded",
        glyph: "▲",
        indicatorShape: "pyramid",
        dashedRing: true,
      });
      expect(getNodeVisualToken("offline")).toMatchObject({
        state: "offline",
        glyph: "✕",
        indicatorShape: "cross",
        dashedRing: true,
      });
      expect(getNodeVisualToken("recovering")).toMatchObject({
        state: "recovering",
        glyph: "↻",
        indicatorShape: "split_arc",
        dashedRing: true,
      });
    });
  });

  describe("getPacketVisualToken", () => {
    it("provides distinct glyphs and colors across all packet visual kinds", () => {
      const kinds: readonly PacketVisualKind[] = [
        "in_flight",
        "succeeded",
        "failed",
        "queued",
        "cache_hit",
        "cache_miss",
        "replication",
      ];

      const tokens = kinds.map((kind) => getPacketVisualToken(kind));

      const glyphs = new Set(tokens.map((t) => t.badgeSymbol));
      const colors = new Set(tokens.map((t) => t.colorHex));
      const labels = new Set(tokens.map((t) => t.label));

      expect(glyphs.size).toBe(kinds.length);
      expect(colors.size).toBe(kinds.length);
      expect(labels.size).toBe(kinds.length);

      for (const token of tokens) {
        expect(token.colorHex).toMatch(/^#[0-9a-f]{6}$/i);
        expect(token.badgeSymbol.length).toBeGreaterThan(0);
        expect(token.scaleMultiplier).toBeGreaterThan(0);
      }
    });
  });

  describe("getNodeKindAccentColor", () => {
    it("returns valid hex accent colors for every SceneNodeKind", () => {
      const kinds: readonly SceneNodeKind[] = [
        "client",
        "load_balancer",
        "app_server",
        "database",
        "cache",
        "api_gateway",
        "message_queue",
        "worker",
        "external_service",
        "cluster",
      ];

      for (const kind of kinds) {
        expect(getNodeKindAccentColor(kind)).toMatch(/^#[0-9a-f]{6}$/i);
      }
    });
  });

  describe("getQualitySettings", () => {
    it("caps DPR and visual packet limits appropriately for low, balanced, and high", () => {
      const expected: Record<
        GraphicsQuality,
        { maxDpr: number; maxVisualPackets: number; shadows: boolean; antialias: boolean }
      > = {
        low: { maxDpr: 1, maxVisualPackets: 96, shadows: false, antialias: false },
        balanced: { maxDpr: 1.5, maxVisualPackets: 256, shadows: false, antialias: true },
        high: { maxDpr: 2, maxVisualPackets: 500, shadows: true, antialias: true },
      };

      const low = getQualitySettings("low");
      const balanced = getQualitySettings("balanced");
      const high = getQualitySettings("high");

      expect(low).toEqual(expected.low);
      expect(balanced).toEqual(expected.balanced);
      expect(high).toEqual(expected.high);

      expect(low.maxDpr).toBeLessThan(balanced.maxDpr);
      expect(balanced.maxDpr).toBeLessThan(high.maxDpr);
      expect(low.maxVisualPackets).toBeLessThan(balanced.maxVisualPackets);
      expect(balanced.maxVisualPackets).toBeLessThan(high.maxVisualPackets);
    });
  });
});
