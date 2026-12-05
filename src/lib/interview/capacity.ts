import type {
  CapacityInputs,
  InterviewCapacitySpec,
} from "@/content/schemas/interview";

export interface ComputedCapacityEstimate {
  readonly totalDailyRequests: number;
  readonly averageQps: number;
  readonly readQps: number;
  readonly writeQps: number;
  readonly peakQps: number;
  readonly dailyStorageGb: number;
  readonly retentionStorageGb: number;
  readonly bandwidthMbps: number;
  readonly cacheMemoryGb: number;
}

export interface CapacityDimensionCheck {
  readonly id: keyof InterviewCapacitySpec["referenceBounds"];
  readonly actual: number;
  readonly min: number;
  readonly max: number;
  readonly passed: boolean;
}

export interface CapacityEvaluationResult {
  readonly computed: ComputedCapacityEstimate;
  readonly checks: ReadonlyArray<CapacityDimensionCheck>;
  readonly passedCount: number;
  readonly totalChecks: number;
  readonly allWithinReferenceBounds: boolean;
}

const SECONDS_PER_DAY = 86_400;

export function computeCapacityEstimate(
  inputs: CapacityInputs,
): ComputedCapacityEstimate {
  const dau = Math.max(1, inputs.dau);
  const reqPerDay = Math.max(0.1, inputs.requestsPerUserPerDay);
  const readRatio = Math.min(1, Math.max(0, inputs.readWriteRatio));
  const payloadKb = Math.max(0.1, inputs.payloadKb);
  const retentionYears = Math.max(0.1, inputs.retentionYears);
  const peakMult = Math.max(1, inputs.peakMultiplier);

  const totalDailyRequests = dau * reqPerDay;
  const averageQps = totalDailyRequests / SECONDS_PER_DAY;
  const readQps = averageQps * readRatio;
  const writeQps = averageQps * (1 - readRatio);
  const peakQps = averageQps * peakMult;

  const dailyWrites = totalDailyRequests * (1 - readRatio);
  // 1 GB = 10^6 KB (decimal storage convention for back-of-the-envelope math)
  const dailyStorageGb = (dailyWrites * payloadKb) / 1_000_000;
  const retentionStorageGb = dailyStorageGb * 365 * retentionYears;

  // Peak egress bandwidth in Mbps (payloadKb * 8 kilobits)
  const bandwidthMbps = (peakQps * payloadKb * 8) / 1000;

  // 20% hot working set of 1 day's read/write payload
  const dailyReadGb = (totalDailyRequests * readRatio * payloadKb) / 1_000_000;
  const cacheMemoryGb = Math.max(0.01, dailyReadGb * 0.2);

  return {
    totalDailyRequests: Math.round(totalDailyRequests),
    averageQps: Number(averageQps.toFixed(2)),
    readQps: Number(readQps.toFixed(2)),
    writeQps: Number(writeQps.toFixed(2)),
    peakQps: Number(peakQps.toFixed(2)),
    dailyStorageGb: Number(dailyStorageGb.toFixed(3)),
    retentionStorageGb: Number(retentionStorageGb.toFixed(2)),
    bandwidthMbps: Number(bandwidthMbps.toFixed(2)),
    cacheMemoryGb: Number(cacheMemoryGb.toFixed(2)),
  };
}

export function evaluateCapacityEstimate(
  inputs: CapacityInputs,
  spec: InterviewCapacitySpec,
): CapacityEvaluationResult {
  const computed = computeCapacityEstimate(inputs);
  const bounds = spec.referenceBounds;

  const entries: ReadonlyArray<{
    readonly id: keyof InterviewCapacitySpec["referenceBounds"];
    readonly actual: number;
    readonly range: readonly [number, number];
  }> = [
    { id: "readQps", actual: computed.readQps, range: bounds.readQps },
    { id: "writeQps", actual: computed.writeQps, range: bounds.writeQps },
    { id: "peakQps", actual: computed.peakQps, range: bounds.peakQps },
    { id: "storageGb", actual: computed.retentionStorageGb, range: bounds.storageGb },
    { id: "bandwidthMbps", actual: computed.bandwidthMbps, range: bounds.bandwidthMbps },
    { id: "cacheGb", actual: computed.cacheMemoryGb, range: bounds.cacheGb },
  ];

  const checks: CapacityDimensionCheck[] = entries.map((item) => ({
    id: item.id,
    actual: item.actual,
    min: item.range[0],
    max: item.range[1],
    passed: item.actual >= item.range[0] && item.actual <= item.range[1],
  }));

  const passedCount = checks.filter((c) => c.passed).length;

  return {
    computed,
    checks,
    passedCount,
    totalChecks: checks.length,
    allWithinReferenceBounds: passedCount === checks.length,
  };
}
