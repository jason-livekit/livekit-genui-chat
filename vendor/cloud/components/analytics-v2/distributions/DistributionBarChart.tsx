/**
 * @deprecated This component uses the legacy visx library for bar chart rendering. Consider
 *   migrating to a Chart.js-based implementation using the Histogram component in the future. This
 *   component is still in use but marked as deprecated to track technical debt.
 */

import { GradientMask, SquareDotsPattern } from '@repo/bytes-react';
import { Group } from '@visx/group';
import { scaleLinear, type scaleBand } from '@visx/scale';
import { Bar } from '@visx/shape';
import { Axis, BarSeries, DataContext, Grid, Tooltip, XYChart } from '@visx/xychart';

import type {
  AnalyticsDistributionData,
  AnalyticsScalarData,
} from '@/gen/proto/cloud_analytics_pb';
import { AnalyticsUnit_Type } from '@/gen/proto/cloud_analytics_pb';
import { readableDuration, readableValueByUnit } from '@/lib/readable-value';
import { durationInMs } from '@/lib/time-utils';
import { chartColors, maxCharacterCount, XYChartTheme } from '../charts/visx-utils';
import { getScalarNumberValue, readableScalarValue } from '../scalar/scalar-utils';

type xScaleType = ReturnType<typeof scaleBand>;

function yAccessor(datum: AnalyticsScalarData) {
  return getScalarNumberValue(datum);
}

function xAccessor(datum: AnalyticsScalarData) {
  return datum.name;
}

/**
 * @deprecated Use the Histogram component from '../charts/Histogram.tsx' for bar chart needs. This
 *   component uses the legacy visx library.
 */
export function DistributionBarChart(props: {
  width: number;
  height: number;
  orientation: 'horizontal' | 'vertical';
  data: AnalyticsDistributionData;
}) {
  const data = props.data.distribution;
  const labels = data.map((datum) => datum.name).sort();
  const maxValue = Math.max(...data.map((datum) => yAccessor(datum) ?? 0));
  const valueUnit = data[0]?.unit?.type ?? AnalyticsUnit_Type.Quantity;

  const yScale = scaleLinear({
    range: [0, props.height],
    domain: [0, maxValue],
  });
  const yTickCount = Math.min(4, Math.max(Math.ceil(maxValue), 2));
  const yTickValues = yScale.ticks(yTickCount);
  const maxValueLabelWidth = maxCharacterCount(yTickValues, valueUnit);
  const x_label_margin_left = 10;
  const x_label_margin_right = 8;
  const y_label_margin_top = 12.2;
  const y_label_height = 11;
  const y_label_margin_bottom = 10;
  const margins = {
    left: x_label_margin_left + maxValueLabelWidth + x_label_margin_right,
    right: 2,
    top: 18,
    bottom: y_label_margin_top + y_label_height + y_label_margin_bottom,
  } as const;
  const valueAxisLeft = margins.left - x_label_margin_right;
  const timeAxisTop = props.height - margins.bottom + y_label_margin_top;

  const patternId = `dots-pattern-${labels.join('-')}}`;
  const patternMaskId = `${patternId}-mask`;
  return (
    <XYChart
      height={props.height}
      width={props.width}
      margin={margins}
      yScale={{
        type: 'linear',
        domain: yScale.domain(),
      }}
      xScale={{
        type: 'band',
        domain: labels,
        range: [margins.left, props.width - margins.right],
        paddingInner: 0.15,
      }}
      theme={XYChartTheme}
    >
      <Axis
        orientation="left"
        hideAxisLine={true}
        hideTicks={true}
        tickValues={yTickValues}
        tickFormat={(value) => {
          // TODO: The backend should return in the correct unit and how to display it (minutes, ms or so).
          if (valueUnit === AnalyticsUnit_Type.Seconds) {
            return readableDuration(durationInMs({ seconds: Number(value) }));
          } else {
            return readableValueByUnit(Number(value), valueUnit);
          }
        }}
        tickLabelProps={() => ({ className: 'fill-fg3 font-mono text-xs select-none' })}
        left={valueAxisLeft}
      />
      <Axis
        orientation="bottom"
        hideAxisLine={true}
        hideTicks={true}
        tickLabelProps={() => {
          return {
            className: 'fill-fg3 font-mono text-xs select-none',
          };
        }}
        top={timeAxisTop}
      />
      <Grid rows={true} numTicks={4} columns={false} stroke="rgb(var(--lk-se))" />

      <BarSeries
        data={data}
        dataKey={'name'}
        xAccessor={xAccessor}
        yAccessor={yAccessor}
        colorAccessor={() => 'transparent'}
      />
      <DataContext.Consumer>
        {({ xScale, yScale }) => {
          if (!xScale || !yScale) {
            return null;
          }
          return (
            <>
              {data.map((datum, index) => {
                const label = xAccessor(datum);
                const value = yAccessor(datum);
                if (value === undefined) {
                  return null;
                }
                const offset = (xScale as xScaleType).bandwidth() * 0.5;
                const barWidth = (xScale as xScaleType).bandwidth() - offset;
                const barHeight = props.height - margins.bottom - Number(yScale(value) ?? 0);
                const barLeft = ((xScale as xScaleType)(label) || 0) + offset * 0.5;
                const barTop = props.height - margins.bottom - barHeight;
                return (
                  <Group key={`bar-${index}`}>
                    {/* The first bar draws the masked pattern background. */}
                    <Bar
                      x={barLeft}
                      y={barTop}
                      width={barWidth}
                      height={barHeight}
                      fill={`url('#${patternId}')`}
                      mask={`url(#${patternMaskId})`}
                    />
                    {/* Second bar draws the outline without masked on top. */}
                    <Bar
                      x={barLeft}
                      y={barTop}
                      width={barWidth}
                      height={barHeight}
                      fill="transparent"
                      stroke={chartColors[0]}
                      strokeWidth={1.5}
                    />
                  </Group>
                );
              })}
            </>
          );
        }}
      </DataContext.Consumer>
      <SquareDotsPattern id={patternId} fill={chartColors[0]} />
      <GradientMask id={patternMaskId} width={props.width} height={props.height} />
      <Tooltip<AnalyticsScalarData>
        snapTooltipToDatumX={false}
        snapTooltipToDatumY={false}
        unstyled
        applyPositionStyle
        offsetLeft={20}
        offsetTop={20}
        renderTooltip={(tooltipContext) => {
          const { tooltipData } = tooltipContext;
          if (tooltipData?.nearestDatum?.datum === undefined) {
            return null;
          }
          const datum = tooltipData.nearestDatum.datum;
          return (
            <div className="border-separator2 bg-bg3 text-fg2 flex max-w-[300px] min-w-[150px] flex-col gap-1 rounded border px-4 py-3 text-xs drop-shadow-md">
              <div className="font-mono font-bold">{datum.name}</div>
              <ul className="m-0 p-0">
                <span className="font-mono">
                  {
                    // FIXME: Handle the special case of seconds as a unit. Otherwise, durations will be displayed in minutes.
                    datum.unit?.type === AnalyticsUnit_Type.Seconds
                      ? readableDuration(
                          durationInMs({
                            seconds: getScalarNumberValue(datum) ?? 0,
                          }),
                        )
                      : readableScalarValue(datum)
                  }
                </span>
              </ul>
            </div>
          );
        }}
      />
    </XYChart>
  );
}
