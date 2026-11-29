import type { Metadata } from "next";
import { Box, Cpu, Database, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FeatureStatusBanner } from "@/components/shared/FeatureStatusBanner";
import { SettingsControlsClient } from "@/components/shared/SettingsControlsClient";

export const metadata: Metadata = {
  title: "Settings & Platform Status",
  description:
    "Configure workspace theme, preview preferences, localization, and inspect Phase 01 platform status.",
};

interface SubsystemStatus {
  readonly name: string;
  readonly phase: string;
  readonly detail: string;
  readonly icon: typeof Lock;
}

const SUBSYSTEM_STATUSES: readonly SubsystemStatus[] = [
  {
    name: "Authentication (Auth.js v5)",
    phase: "Phase 02",
    detail: "Sign-in, session cookies, and learner role enforcement are pending Phase 02.",
    icon: Lock,
  },
  {
    name: "Database Persistence (PostgreSQL + Prisma)",
    phase: "Phase 02",
    detail: "User progress, preferences, and saved simulation runs are currently local/fixture only.",
    icon: Database,
  },
  {
    name: "Discrete-Event Simulation Engine (Web Worker)",
    phase: "Phase 03",
    detail: "Seeded DES tick loop and deterministic packet queues ship in Phase 03.",
    icon: Cpu,
  },
  {
    name: "3D Spatial Topology Renderer (R3F / Three.js)",
    phase: "Phase 04",
    detail: "Interactive 3D isometric node/packet visualization ships in Phase 04.",
    icon: Box,
  },
];

export default function SettingsPage(): React.JSX.Element {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold tracking-tight">Workspace Settings</h1>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Manage appearance, preview UI density preferences, and review subsystem readiness.
        </p>
      </div>

      <FeatureStatusBanner
        status="fixture"
        title="Local Browser Settings Only (Phase 01)"
        description="Theme changes apply immediately via next-themes. Account-backed settings persistence arrives in Phase 02."
      />

      <SettingsControlsClient />

      {/* Honest Phase 01 System Status */}
      <Card>
        <CardHeader>
          <CardTitle>Platform Subsystem Readiness</CardTitle>
          <CardDescription>
            Transparent status of core SystemVerse domains during Phase 01 foundation shell.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {SUBSYSTEM_STATUSES.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.name}
                className="flex flex-col justify-between gap-2 rounded-md border border-border bg-background p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="text-xs font-semibold text-foreground">{item.name}</span>
                  </div>
                  <Badge variant="muted" className="shrink-0">
                    {item.phase}
                  </Badge>
                </div>
                <p className="text-[11px] leading-relaxed text-muted-foreground">{item.detail}</p>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
