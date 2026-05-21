import { useChartData, type ChartData } from '../../hooks/chart/useChartData';
import {
  INVALID_RESULT_OUTCOME_TEXT,
  Market,
  MarketTypes,
  getMarketType,
} from '@seer-pm/sdk';
import { format } from 'date-fns';
import {
  LineSeries,
  LineStyle,
  UTCTimestamp,
  createChart,
} from 'lightweight-charts';
import { useEffect, useMemo, useRef, useState } from 'react';
import Legend from './Legend';

export interface IOutcomeData {
  outcome: {
    name: string;
    color: string;
  };
  data: Array<{ time: UTCTimestamp; value: number }>;
}

const CHART_COLORS = [
  '#f58231',
  '#4363d8',
  '#3cb44b',
  '#e6194B',
  '#42d4f4',
  '#fabed4',
  '#469990',
  '#dcbeff',
  '#9A6324',
  '#ffe119',
  '#FF6F61',
  '#6B7280',
  '#FBBF24',
  '#34D399',
  '#3B82F6',
  '#EC4899',
  '#F97316',
  '#22D3EE',
  '#84CC16',
  '#A855F7',
  '#EF4444',
  '#10B981',
  '#6366F1',
  '#F59E0B',
  '#06B6D4',
  '#8B5CF6',
  '#D97706',
  '#14B8A6',
  '#7C3AED',
  '#F87171',
  '#4ADE80',
  '#2563EB',
];

function getSeries(market: Market, chartData: ChartData['chartData']) {
  if (market.type === 'Futarchy') {
    return chartData
      .map((x, index) => ({
        ...x,
        data: x.data,
        originalIndex: index,
      }))
      .sort((a, b) => b.data[b.data.length - 1][1] - a.data[a.data.length - 1][1]);
  }

  if (getMarketType(market) === MarketTypes.SCALAR) {
    return chartData;
  }

  return chartData
    .filter((x) => x.name !== INVALID_RESULT_OUTCOME_TEXT)
    .sort((a, b) => b.data[b.data.length - 1][1] - a.data[a.data.length - 1][1]);
}

function getFilteredSeries(market: Market, chartData: ChartData['chartData']) {
  const rawSeries = getSeries(market, chartData);
  if (!rawSeries.length) return rawSeries;

  let validStartIndex = 0;
  const dataLength = rawSeries[0].data.length;

  for (let i = 0; i < dataLength; i++) {
    const hasExtreme = rawSeries.some((series) => {
      const value = series.data[i][1];
      return value > 99.9 || value < 0.1;
    });

    if (!hasExtreme && i > 0) {
      validStartIndex = i;
      break;
    }
  }

  if (validStartIndex > 0) {
    return rawSeries.map((series) => ({
      ...series,
      data: series.data.slice(validStartIndex),
    }));
  }

  return rawSeries;
}

export default function MarketChart({ market }: { market: Market }) {
  const { data, isPending: isPendingChart } = useChartData(market);
  const { chartData = [] } = data ?? {};
  const series = useMemo(() => getFilteredSeries(market, chartData), [market, chartData]);

  return (
    <div className="w-full bg-surface border border-border-muted p-5">
      {isPendingChart ? (
        <div className="w-full mt-3 h-[300px] bg-slate-100 animate-pulse" />
      ) : series.length > 0 ? (
        <LightweightChart
          series={series.map((serie, index) => ({
            outcome: { name: serie.name, color: CHART_COLORS[index] ?? '#000' },
            data: serie.data.map((d) => ({ time: d[0] as UTCTimestamp, value: d[1] })),
          }))}
          market={market}
        />
      ) : (
        <p className="mt-3 text-sm text-text-secondary">No chart data.</p>
      )}
    </div>
  );
}

function LightweightChart({
  series,
  market,
}: {
  series: IOutcomeData[];
  market: Market;
}) {
  const outcomeNames = useMemo(() => series.map(({ outcome }) => outcome.name), [series]);

  const [visibleOutcomes, setVisibleOutcomes] = useState<Set<string>>(new Set(outcomeNames));
  const [tooltipData, setTooltipData] = useState<{
    time: UTCTimestamp;
    values: Array<{ name: string; value: number; color: string }>;
    x: number;
    y: number;
  } | null>(null);

  useEffect(() => {
    setVisibleOutcomes(new Set(outcomeNames));
  }, [outcomeNames]);

  const truncateOutcomeName = (name: string, maxLength = 12) => {
    if (!name) return '';
    if (name.length <= maxLength) return name;
    return `${name.slice(0, maxLength - 2)}…`;
  };

  const handleToggleOutcome = (outcomeName: string) => {
    setVisibleOutcomes((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(outcomeName)) {
        newSet.delete(outcomeName);
      } else {
        newSet.add(outcomeName);
      }
      return newSet;
    });
  };

  const accentColor = '#999';
  const gridLinesColor = '#e5e5e5';
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const visibleKey = Array.from(visibleOutcomes).join(',');

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const handleResize = () => {
      chart.applyOptions({ width: chartContainerRef.current?.clientWidth });
    };

    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { color: 'transparent' },
        textColor: accentColor,
      },
      width: chartContainerRef.current.clientWidth,
      height: 300,
      autoSize: true,
      rightPriceScale: {
        borderVisible: false,
        visible: true,
      },
      leftPriceScale: {
        borderVisible: false,
        visible: false,
      },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        minBarSpacing: 0.001,
      },
      grid: {
        vertLines: { color: gridLinesColor, style: LineStyle.SparseDotted },
        horzLines: { color: gridLinesColor, style: LineStyle.SparseDotted },
      },
    });
    chart.timeScale().fitContent();

    const seriesInstances: Array<{ data: IOutcomeData; color: string }> = [];
    for (const outcomeData of series) {
      if (visibleOutcomes.has(outcomeData.outcome.name)) {
        const lineSeries = chart.addSeries(LineSeries, {
          color: outcomeData.outcome.color,
          lineWidth: 2,
          title: truncateOutcomeName(outcomeData.outcome.name),
          priceFormat: {
            type: 'price',
            precision: market.type === 'Futarchy' ? 3 : 2,
            minMove: 0.001,
          },
        });
        lineSeries.setData(outcomeData.data);
        seriesInstances.push({ data: outcomeData, color: outcomeData.outcome.color });
      }
    }

    chart.subscribeCrosshairMove((param) => {
      if (
        param.point === undefined ||
        !param.time ||
        param.point.x < 0 ||
        param.point.x > chartContainerRef.current!.clientWidth ||
        param.point.y < 0 ||
        param.point.y > chartContainerRef.current!.clientHeight
      ) {
        setTooltipData(null);
        return;
      }

      const time = param.time as UTCTimestamp;
      const values: Array<{ name: string; value: number; color: string }> = [];

      for (const { data: outcomeSeries, color } of seriesInstances) {
        if (visibleOutcomes.has(outcomeSeries.outcome.name)) {
          const dataPoint = outcomeSeries.data.find((d) => d.time === time);
          if (dataPoint) {
            values.push({
              name: outcomeSeries.outcome.name,
              value: dataPoint.value,
              color: color || '#000',
            });
          }
        }
      }

      if (values.length > 0) {
        setTooltipData({
          time,
          values,
          x: param.point.x,
          y: param.point.y,
        });
      } else {
        setTooltipData(null);
      }
    });

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [series, visibleKey, market.type]);

  return (
    <div className="mt-2 flex size-full flex-col px-[10px] relative">
      <Legend
        outcomesData={series}
        visibleOutcomes={visibleOutcomes}
        onToggleOutcome={handleToggleOutcome}
        market={market}
      />
      <div ref={chartContainerRef} />
      {tooltipData && (
        <div
          className="absolute bg-white border border-border-muted rounded-none shadow-lg p-3 z-10 pointer-events-none"
          style={{
            left: `${tooltipData.x + 10}px`,
            top: `${tooltipData.y - 10}px`,
            transform: 'translateY(-100%)',
          }}
        >
          <div className="text-sm text-text-main mb-2 font-mono">
            {format(new Date(tooltipData.time * 1000), 'MMM d, yyyy HH:mm')}
          </div>
          <div className="space-y-1">
            {tooltipData.values.map((item, index) => (
              <div key={index} className="flex items-center gap-2">
                <div
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="text-sm text-text-main">{item.name}:</span>
                <span className="text-sm text-text-secondary font-mono">
                  {item.value.toFixed(market.type === 'Futarchy' ? 3 : 2)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
