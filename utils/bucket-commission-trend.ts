export type TrendGranularity = 'daily' | 'weekly' | 'monthly' | 'yearly';

/**
 * Re-buckets an already-fetched commission trend series into a coarser
 * granularity, purely client-side — mirrors the website's Commission
 * Analytics modal, which re-buckets its one daily/monthly series on the fly
 * when the admin switches the trend's period selector, rather than
 * re-querying the backend per selection.
 *
 * Can only aggregate to something coarser than `sourceGranularity` (daily →
 * weekly/monthly, monthly → yearly) since finer granularity than what the
 * server returned isn't recoverable client-side. Requesting anything else
 * returns the source series unchanged.
 */
export function bucketCommissionTrend(
  labels: string[],
  values: number[],
  sourceGranularity: 'daily' | 'monthly',
  target: TrendGranularity,
): { labels: string[]; values: number[] } {
  if (target === sourceGranularity) return { labels, values };

  if (sourceGranularity === 'daily' && target === 'weekly') {
    const outLabels: string[] = [];
    const outValues: number[] = [];
    for (let i = 0; i < labels.length; i += 7) {
      const chunk = values.slice(i, i + 7);
      const lastIdx = Math.min(i + chunk.length - 1, labels.length - 1);
      outValues.push(chunk.reduce((a, b) => a + b, 0));
      outLabels.push(chunk.length > 1 ? `${labels[i]}–${labels[lastIdx]}` : labels[i]);
    }
    return { labels: outLabels, values: outValues };
  }

  if (sourceGranularity === 'daily' && target === 'monthly') {
    const order: string[] = [];
    const map = new Map<string, number>();
    labels.forEach((label, i) => {
      const month = label.split(' ')[0] ?? label;
      if (!map.has(month)) order.push(month);
      map.set(month, (map.get(month) ?? 0) + values[i]);
    });
    return { labels: order, values: order.map((m) => map.get(m) ?? 0) };
  }

  if (sourceGranularity === 'monthly' && target === 'yearly') {
    const order: string[] = [];
    const map = new Map<string, number>();
    labels.forEach((label, i) => {
      const year = label.split(' ')[1] ?? label;
      if (!map.has(year)) order.push(year);
      map.set(year, (map.get(year) ?? 0) + values[i]);
    });
    return { labels: order, values: order.map((y) => map.get(y) ?? 0) };
  }

  return { labels, values };
}

/** The set of granularities that can actually be derived from a given source series, for populating the period selector. */
export function availableTrendGranularities(sourceGranularity: 'daily' | 'monthly'): TrendGranularity[] {
  return sourceGranularity === 'daily' ? ['daily', 'weekly', 'monthly'] : ['monthly', 'yearly'];
}
