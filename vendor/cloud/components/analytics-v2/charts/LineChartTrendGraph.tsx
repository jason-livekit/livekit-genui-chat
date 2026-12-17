'use client';

import { useState } from 'react';
import { cn } from '@repo/bytes-react';

import type { AnalyticsScalarData, AnalyticsTimeSeries } from '@/gen/proto/cloud_analytics_pb';
import { Scalar } from '../scalar/Scalar';
import { LineChart } from './LineChart';
import { SeriesSummaries } from './SeriesSummaries';

interface LineChartTrendGraphProps extends React.ComponentProps<typeof LineChart> {
  /**
   * One summary scalar per series, keyed by series name. When set, the chart prints a figure per
   * series above the plot (which doubles as the legend) instead of a single centered summary.
   * Each figure is that series' own summary — the chart never sums the plotted points, since
   * overlapping series (a session using both agents and telephony) have no total it could derive.
   */
  summariesBySeries?: Record<string, AnalyticsScalarData>;
  labelClassNameBySeries?: Record<string, string>;
}

export function LineChartTrendGraph(props: LineChartTrendGraphProps) {
  const {
    timeSeries,
    height,
    summariesBySeries,
    hiddenSeries,
    fillSeries,
    suggestedYMax,
    labelClassNameBySeries,
    withScales,
    ...passthroughProps
  } = props;

  const [toggledOff, setToggledOff] = useState<string[] | undefined>(undefined);
  const [hoveredSeries, setHoveredSeries] = useState<string | undefined>(undefined);

  const labels = Object.keys(timeSeries.metadata);
  const hidden = toggledOff ?? hiddenSeries ?? [];
  const visible = labels.filter((label) => !hidden.includes(label));

  const onToggleSeries = (label: string, isolate: boolean) => {
    if (isolate) {
      const alreadyAlone = visible.length === 1 && visible[0] === label;
      setToggledOff(alreadyAlone ? [] : labels.filter((other) => other !== label));
      return;
    }
    setToggledOff(
      hidden.includes(label) ? hidden.filter((other) => other !== label) : [...hidden, label],
    );
  };

  const highlightedSeries =
    hoveredSeries !== undefined && visible.includes(hoveredSeries) ? hoveredSeries : undefined;
  const visiblePeak = peakOf(timeSeries, visible);
  const summary = timeSeries.summary;

  if (summariesBySeries !== undefined) {
    return (
      <div className="group h-full max-h-full" style={{ height }}>
        <LineChart
          timeSeries={timeSeries}
          hiddenSeries={hidden}
          highlightedSeries={highlightedSeries}
          onToggleSeries={onToggleSeries}
          suggestedYMax={Math.max(suggestedYMax ?? 0, visiblePeak)}
          fillSeries={fillSeries}
          header={(legendItems) => (
            <SeriesSummaries
              legendItems={legendItems}
              visibleLabels={visible}
              summaries={summariesBySeries}
              highlightedLabel={highlightedSeries}
              onHoverSeries={setHoveredSeries}
              onToggleSeries={onToggleSeries}
              labelClassNameBySeries={labelClassNameBySeries}
            />
          )}
          {...passthroughProps}
          withScales={withScales ?? false}
          height={undefined}
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'grid h-full max-h-full',
        summary ? 'grid-rows-[minmax(0px,2fr)_minmax(0px,1fr)]' : 'grid-rows-1',
      )}
      style={{ height }}
    >
      {summary && (
        <div className="grid place-items-center">
          <Scalar data={summary} />
        </div>
      )}

      <LineChart
        {...passthroughProps}
        height={undefined}
        timeSeries={timeSeries}
        withScales={summary === undefined}
        withCrosshair={false}
      />
    </div>
  );
}

function peakOf(series: AnalyticsTimeSeries, labels: string[]): number {
  let peak = 0;
  for (const point of series.dataPoints) {
    let bucket = 0;
    for (const entry of point.values) {
      if (!labels.includes(entry.timeSeriesName)) continue;
      bucket = Math.max(bucket, entry.value ?? 0);
    }
    peak = Math.max(peak, bucket);
  }
  return peak;
}
