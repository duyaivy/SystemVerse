import type {
  CapacityInputs,
  InterviewCapacitySpec,
  InterviewRubricCategory,
  InterviewSelfReviewChecklistItem,
} from "@/content/schemas/interview";
import { computeCapacityEstimate } from "@/lib/interview/capacity";

export function buildReferenceBoundsFromDefaults(
  defaults: CapacityInputs,
): InterviewCapacitySpec["referenceBounds"] {
  const c = computeCapacityEstimate(defaults);
  const bracket = (val: number): [number, number] => [
    Number(Math.max(0, val * 0.35).toFixed(2)),
    Number(Math.max(1, val * 3.0).toFixed(2)),
  ];
  return {
    readQps: bracket(c.readQps),
    writeQps: bracket(c.writeQps),
    peakQps: bracket(c.peakQps),
    storageGb: bracket(c.retentionStorageGb),
    bandwidthMbps: bracket(c.bandwidthMbps),
    cacheGb: bracket(c.cacheMemoryGb),
  };
}

export function buildDomainSelfReviewChecklist(
  topicVi: string,
  topicEn: string,
): InterviewSelfReviewChecklistItem[] {
  const items: Array<{
    readonly category: InterviewRubricCategory;
    readonly vi: string;
    readonly en: string;
  }> = [
    {
      category: "requirements",
      vi: `Tôi đã xác định rõ phạm vi trong/ngoài và ràng buộc SLO cốt lõi cho ${topicVi}.`,
      en: `I clearly bounded in-scope vs out-of-scope features and core SLOs for ${topicEn}.`,
    },
    {
      category: "scalability",
      vi: `Tôi đã giải thích cách phân mảnh/mở rộng ngang tầng compute và lưu trữ của ${topicVi} khi tải tăng 10x.`,
      en: `I explained how compute and storage tiers for ${topicEn} scale horizontally under 10x load.`,
    },
    {
      category: "reliability",
      vi: `Tôi đã chỉ ra các Single Point of Failure tiềm ẩn và cơ chế failover/degradation cho ${topicVi}.`,
      en: `I identified potential SPOFs and failover/graceful degradation paths for ${topicEn}.`,
    },
    {
      category: "data_consistency",
      vi: `Tôi đã biện luận rõ lựa chọn nhất quán (Strong vs Eventual, CAP/PACELC) cho từng thực thể dữ liệu.`,
      en: `I justified consistency choices (Strong vs Eventual, CAP/PACELC) per data entity.`,
    },
    {
      category: "security",
      vi: `Tôi đã xem xét xác thực, phân quyền, chống lạm dụng (rate limiting) và bảo vệ dữ liệu nhạy cảm.`,
      en: `I addressed authentication, authorization, abuse prevention (rate limiting), and data protection.`,
    },
    {
      category: "performance",
      vi: `Tôi đã nhận diện hot-key / tail-latency p99 và cách cache/CDN/indexing tối ưu đường găng.`,
      en: `I addressed hot-key skew, p99 tail latency, and critical-path caching/CDN/indexing optimizations.`,
    },
    {
      category: "operational_complexity",
      vi: `Tôi đã cân nhắc chi phí hạ tầng, giám sát (metrics/logs/traces) và độ phức tạp vận hành.`,
      en: `I weighed infrastructure cost, observability (metrics/logs/traces), and operational overhead.`,
    },
    {
      category: "tradeoff_reasoning",
      vi: `Tôi đã tự trình bày ưu/nhược điểm của ít nhất một phương án thay thế khác.`,
      en: `I explicitly articulated pros, cons, and triggers for at least one alternative architecture.`,
    },
  ];

  return items.map((item, idx) => ({
    id: `sr-${idx + 1}-${item.category}`,
    category: item.category,
    prompt: { vi: item.vi, en: item.en },
  }));
}
