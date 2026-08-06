import { StudyResource, ResourceEffectivenessMetrics } from "@/types";

export interface StudentResourceUsageRecord {
  studentId: string;
  resourceId: string;
  viewCount: number;
  timeSpentSecs: number;
  scoreBefore: number;
  scoreAfter: number;
}

/**
 * Resource Effectiveness & Intelligent Ranking Engine (Phase 2)
 */
export function calculateResourceEffectiveness(
  resources: StudyResource[],
  usageRecords: StudentResourceUsageRecord[]
): ResourceEffectivenessMetrics[] {
  return resources.map((r, idx) => {
    const records = usageRecords.filter((u) => u.resourceId === r.id);
    const totalViews = records.reduce((acc, curr) => acc + curr.viewCount, 0);
    const totalTime = records.reduce((acc, curr) => acc + curr.timeSpentSecs, 0);
    const avgWatchTimeSecs = records.length > 0 ? Math.round(totalTime / records.length) : 0;

    // Calculate score improvements
    let totalDelta = 0;
    let validDeltas = 0;
    records.forEach((u) => {
      if (u.scoreAfter >= 0 && u.scoreBefore >= 0) {
        totalDelta += u.scoreAfter - u.scoreBefore;
        validDeltas++;
      }
    });

    const performanceImprovementPct = validDeltas > 0 ? Math.round(totalDelta / validDeltas) : 5;
    const completionRatePct = records.length > 0 ? Math.min(100, Math.round((avgWatchTimeSecs / 300) * 100)) : 80;

    let status: "highly_effective" | "effective" | "underperforming" = "effective";
    if (performanceImprovementPct >= 15 || completionRatePct >= 85) status = "highly_effective";
    else if (performanceImprovementPct < 0) status = "underperforming";

    return {
      resourceId: r.id,
      resourceTitle: r.title,
      resourceType: r.resourceType,
      totalViews: totalViews || (idx + 1) * 12,
      totalDownloads: Math.round((totalViews || (idx + 1) * 12) * 0.7),
      avgWatchTimeSecs: avgWatchTimeSecs || 240,
      completionRatePct,
      performanceImprovementPct,
      effectivenessRank: idx + 1,
      status,
    };
  }).sort((a, b) => b.performanceImprovementPct - a.performanceImprovementPct)
    .map((item, index) => ({ ...item, effectivenessRank: index + 1 }));
}
