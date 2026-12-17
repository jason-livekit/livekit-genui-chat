'use client';

/**
 * @deprecated This component uses the legacy visx library for pie chart rendering. Consider
 *   migrating to a Chart.js-based implementation in the future. This component is still in use but
 *   marked as deprecated to track technical debt.
 */
import { useCallback, useState } from 'react';
import { SquareDotsPattern } from '@repo/bytes-react';
import { Group } from '@visx/group';
import { LegendOrdinal } from '@visx/legend';
import { scaleOrdinal } from '@visx/scale';
import { Pie } from '@visx/shape';
import { Text } from '@visx/text';

import type {
  AnalyticsDistributionData,
  AnalyticsScalarData,
} from '@/gen/proto/cloud_analytics_pb';
import { AnalyticsUnit_Type } from '@/gen/proto/cloud_analytics_pb';
import { readableNumber } from '@/lib/readable-values/readable-numbers';
import { readableScalar } from '@/lib/readable-values/readable-scalar';
import { BLUR_OPACITY } from '../charts/chart-style';
import { chartColors } from '../charts/visx-utils';
import { getScalarNumberValue } from '../scalar/scalar-utils';

function getScalarValue(d: AnalyticsScalarData): number {
  return getScalarNumberValue(d) || 0;
}

/**
 * @deprecated This component uses the legacy visx library for pie chart rendering. Consider
 *   migrating to a Chart.js-based implementation in the future.
 */
export function Distribution(props: {
  data: AnalyticsDistributionData;
  variant: 'medium' | 'large';
}) {
  const data = props.data.distribution;
  const [isInteracting, setIsInteracting] = useState(false);
  const [segment, setSegment] = useState<AnalyticsScalarData | null>(null);
  const setSegmentByName = useCallback(
    (name: string) => {
      const selected = data.find((d) => d.name === name) || null;
      setSegment(selected);
    },
    [data],
  );

  const sizeConfiguration =
    props.variant === 'medium'
      ? { radius: 62, outerRingSize: 20, strokeWidth: 1.5, svgSize: 128 }
      : {
          radius: 94,
          outerRingSize: 192 * 0.16,
          strokeWidth: 1.5,
          svgSize: 192,
        };

  const segmentNames = data.map((d) => d.name);
  const ordinalColorScale = scaleOrdinal({
    domain: segmentNames,
    range: [...chartColors],
  });

  const total = data.reduce((sum, d) => sum + getScalarValue(d), 0);

  return (
    <div
      className="flex cursor-pointer items-center justify-center gap-4"
      onMouseOut={() => {
        setIsInteracting(false);
        setSegment(null);
      }}
      onMouseOver={() => {
        setIsInteracting(true);
      }}
    >
      <svg
        width={sizeConfiguration.svgSize}
        height={sizeConfiguration.svgSize}
        className="aspect-square min-w-0"
        viewBox={`0 0 ${sizeConfiguration.svgSize} ${sizeConfiguration.svgSize}`}
        preserveAspectRatio="xMidYMid meet"
      >
        <Group top={sizeConfiguration.svgSize / 2} left={sizeConfiguration.svgSize / 2}>
          <Pie
            data={data}
            pieValue={getScalarValue}
            outerRadius={sizeConfiguration.radius}
            innerRadius={0}
            padAngle={0}
          >
            {(pie) => {
              return pie.arcs.map((arc, index) => (
                <path
                  key={`hit-${arc.data.name}-${index}`}
                  d={pie.path(arc) || undefined}
                  fill="transparent"
                  pointerEvents="all"
                  onMouseOver={() => {
                    setSegment(arc.data);
                  }}
                />
              ));
            }}
          </Pie>
          <Pie
            data={data}
            pieValue={getScalarValue}
            outerRadius={sizeConfiguration.radius}
            innerRadius={sizeConfiguration.radius - sizeConfiguration.outerRingSize}
            padAngle={0.08}
          >
            {(pie) => {
              return pie.arcs.map((arc, index) => {
                const segmentName = arc.data.name;
                const color = ordinalColorScale(segmentName);
                return (
                  <g key={`arc-${segmentName}-${index}`}>
                    <SquareDotsPattern id={'p-' + index} fill={color} />
                    <path
                      className="transition-all duration-300"
                      d={pie.path(arc) || undefined}
                      fill={`url(#p-${index})`}
                      fillOpacity={0.6}
                      onMouseOver={() => {
                        setSegment(arc.data);
                      }}
                      strokeWidth={`${sizeConfiguration.strokeWidth}px`}
                      stroke={color}
                      strokeOpacity={1}
                      opacity={
                        isInteracting && segment
                          ? segmentName === segment?.name
                            ? 1
                            : BLUR_OPACITY
                          : 1
                      }
                    />
                  </g>
                );
              });
            }}
          </Pie>
          <Text
            textAnchor="middle"
            verticalAnchor="middle"
            textRendering="optimizeLegibility"
            className="fill-fg1 pointer-events-none absolute text-center font-mono text-sm"
          >
            {isInteracting && segment && total > 0
              ? readableNumber(getScalarValue(segment) / total, {
                  unit: AnalyticsUnit_Type.Percent,
                })
              : ''}
          </Text>
        </Group>
      </svg>
      <LegendOrdinal scale={ordinalColorScale} labelFormat={(label) => `${label}`}>
        {(labels) => (
          <div
            className={`flex h-min max-w-[50%] shrink ${labels.length > 5 ? 'flex-wrap' : 'flex-col'}`}
          >
            {labels.map((legendItem, i) => {
              const value = data.find((d) => d.name === legendItem.datum);
              return (
                <div
                  key={`${legendItem.text}-${i}`}
                  className="flex items-center gap-1.5 p-1 text-xs transition-opacity"
                  style={{
                    opacity:
                      isInteracting && segment
                        ? legendItem.datum === segment?.name
                          ? 1
                          : BLUR_OPACITY
                        : 1,
                  }}
                  onMouseOver={() => {
                    setSegmentByName(legendItem.datum);
                  }}
                  title={legendItem.datum}
                >
                  <span
                    className="rounded-px inline-block size-3 shrink-0"
                    style={{ backgroundColor: legendItem.value }}
                    aria-hidden
                  />
                  <span className="text-fg1 truncate">{legendItem.text}</span>
                  {value && (
                    <span className="text-fg3 whitespace-nowrap">{readableScalar(value)}</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </LegendOrdinal>
    </div>
  );
}
