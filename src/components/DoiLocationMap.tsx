import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import { HeatmapChart, ScatterChart } from 'echarts/charts';
import {
  GeoComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { ECharts, EChartsCoreOption } from 'echarts/core';
import { Loader2, MapPin, MapPinned, MousePointer2, RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { DoiRecord } from '@/hooks/useDoiRecords';
import { formatLocationLabel } from '@/lib/location';

echarts.use([
  HeatmapChart,
  ScatterChart,
  GeoComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

let mapLoadPromise: Promise<void> | null = null;

const loadChinaMap = () => {
  if (!mapLoadPromise) {
    mapLoadPromise = fetch(`${import.meta.env.BASE_URL}china.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`地图数据加载失败: ${response.status}`);
        return response.json();
      })
      .then((geoJson) => {
        echarts.registerMap('china', geoJson);
      })
      .catch((error) => {
        mapLoadPromise = null;
        throw error;
      });
  }
  return mapLoadPromise;
};

interface FootprintPoint {
  name: string;
  latitude: number;
  longitude: number;
  count: number;
  latestDate?: string;
}

interface TooltipDataItem {
  name?: string;
  value?: unknown;
  latestDate?: string;
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });

const formatTooltip = (rawParams: unknown): string => {
  const params = (Array.isArray(rawParams) ? rawParams[0] : rawParams) as
    | { name?: string; data?: TooltipDataItem }
    | undefined;
  const item = params?.data;
  if (!item || !Array.isArray(item.value)) return '';
  const name = escapeHtml(params?.name || item?.name || '未知地点');
  const values = item.value;
  const count = Number(values[2]) || 0;
  const latestDate = item?.latestDate;
  return `
    <div style="min-width:132px">
      <div style="display:flex;align-items:center;gap:6px;font-weight:700;font-size:12px;color:#5a3a33">
        <span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:#ef7b62;box-shadow:0 0 0 3px rgba(239,123,98,.18)"></span>
        <span>${name}</span>
      </div>
      <div style="margin-top:6px;font-size:11px;color:#8a6a62">
        累计 DOI <span style="font-weight:700;color:#d64c3b;font-variant-numeric:tabular-nums">${count}</span> 次${
          latestDate
            ? `<span style="margin-left:6px;color:#b39a92">最近 ${escapeHtml(latestDate)}</span>`
            : ''
        }
      </div>
    </div>
  `;
};

const buildFootprints = (records: DoiRecord[]): FootprintPoint[] => {
  const groups = new Map<
    string,
    { name: string; latSum: number; lngSum: number; count: number; latestDate?: string }
  >();

  records.forEach((record) => {
    const { latitude, longitude } = record;
    if (
      typeof latitude !== 'number' ||
      typeof longitude !== 'number' ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude)
    ) {
      return;
    }
    const label = formatLocationLabel(record.locationName, latitude, longitude);
    if (!label) return;
    const key = record.locationName?.trim() || `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
    const existing = groups.get(key);
    if (existing) {
      existing.latSum += latitude;
      existing.lngSum += longitude;
      existing.count += 1;
      if (record.date && (!existing.latestDate || record.date > existing.latestDate)) {
        existing.latestDate = record.date;
      }
    } else {
      groups.set(key, {
        name: label,
        latSum: latitude,
        lngSum: longitude,
        count: 1,
        latestDate: record.date || undefined,
      });
    }
  });

  return Array.from(groups.values())
    .map((group) => ({
      name: group.name,
      latitude: group.latSum / group.count,
      longitude: group.lngSum / group.count,
      count: group.count,
      latestDate: group.latestDate,
    }))
    .sort((a, b) => b.count - a.count);
};

interface Props {
  records: DoiRecord[];
}

const DoiLocationMap = ({ records }: Props) => {
  const footprints = useMemo(() => buildFootprints(records), [records]);
  const totalCount = useMemo(
    () => footprints.reduce((sum, point) => sum + point.count, 0),
    [footprints],
  );

  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ECharts | null>(null);
  const [mapStatus, setMapStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setMapStatus('loading');
    loadChinaMap()
      .then(() => {
        if (!cancelled) setMapStatus('ready');
      })
      .catch((error) => {
        console.error('加载中国地图失败:', error);
        if (!cancelled) setMapStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (mapStatus !== 'ready' || !chartContainerRef.current) return;
    const chart = echarts.init(chartContainerRef.current);
    chartRef.current = chart;
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(chartContainerRef.current);
    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, [mapStatus]);

  useEffect(() => {
    const chart = chartRef.current;
    if (mapStatus !== 'ready' || !chart) return;

    const maxCount = footprints.reduce((max, point) => Math.max(max, point.count), 1);
    const labeledPoints = footprints.slice(0, 8);

    const option: EChartsCoreOption = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: 'rgba(255, 250, 247, 0.97)',
        borderColor: 'rgba(239, 123, 98, 0.35)',
        borderWidth: 1,
        padding: [10, 14],
        textStyle: { color: '#4a3a35', fontSize: 12 },
        extraCssText:
          'border-radius: 14px; box-shadow: 0 12px 30px -12px rgba(214, 76, 59, 0.45); backdrop-filter: blur(6px);',
        formatter: formatTooltip,
      },
      visualMap: {
        show: false,
        seriesIndex: 0,
        min: 0,
        max: maxCount,
        inRange: { color: ['#ffd9cc', '#ffb198', '#ef7b62', '#d64c3b'] },
      },
      geo: {
        map: 'china',
        roam: true,
        scaleLimit: { min: 1, max: 6 },
        zoom: 1.18,
        center: [104.5, 36.5],
        top: '6%',
        bottom: '4%',
        itemStyle: {
          areaColor: '#fbf4f1',
          borderColor: '#ecd6ce',
          borderWidth: 0.8,
          shadowColor: 'rgba(214, 76, 59, 0.16)',
          shadowBlur: 18,
          shadowOffsetY: 8,
        },
        emphasis: {
          itemStyle: { areaColor: '#ffe7dc', borderColor: '#ef7b62', borderWidth: 1 },
          label: { show: false },
        },
        select: {
          itemStyle: { areaColor: '#ffd9cc' },
          label: { show: false },
        },
      },
      series: [
        {
          name: '轨迹热度',
          type: 'heatmap',
          coordinateSystem: 'geo',
          geoIndex: 0,
          data: footprints.map((point) => ({
            name: point.name,
            value: [point.longitude, point.latitude, point.count],
            latestDate: point.latestDate,
          })),
          pointSize: 32,
          blurSize: 42,
          minOpacity: 0.25,
          maxOpacity: 0.82,
          zlevel: 1,
        },
        {
          name: '地点标记',
          type: 'scatter',
          coordinateSystem: 'geo',
          geoIndex: 0,
          zlevel: 2,
          data: footprints.map((point) => ({
            name: point.name,
            value: [point.longitude, point.latitude, point.count],
            latestDate: point.latestDate,
          })),
          symbolSize: (value: unknown) => {
            const count = Array.isArray(value) ? Number(value[2]) || 0 : 0;
            return 8 + Math.min(14, Math.sqrt(count) * 5);
          },
          itemStyle: {
            color: '#ef7b62',
            borderColor: '#ffffff',
            borderWidth: 2,
            shadowBlur: 12,
            shadowColor: 'rgba(214, 76, 59, 0.55)',
          },
          emphasis: {
            scale: 1.25,
            label: { show: true },
            itemStyle: { color: '#d64c3b' },
          },
        },
        {
          name: '地点标记',
          type: 'scatter',
          coordinateSystem: 'geo',
          geoIndex: 0,
          zlevel: 2,
          data: labeledPoints.map((point) => ({
            name: point.name,
            value: [point.longitude, point.latitude, point.count],
            latestDate: point.latestDate,
          })),
          symbolSize: (value: unknown) => {
            const count = Array.isArray(value) ? Number(value[2]) || 0 : 0;
            return 8 + Math.min(14, Math.sqrt(count) * 5);
          },
          itemStyle: {
            color: '#ef7b62',
            borderColor: '#ffffff',
            borderWidth: 2,
            shadowBlur: 12,
            shadowColor: 'rgba(214, 76, 59, 0.55)',
          },
          emphasis: {
            scale: 1.25,
            label: { show: true },
            itemStyle: { color: '#d64c3b' },
          },
          label: {
            show: true,
            position: 'right',
            distance: 6,
            formatter: '{b}',
            color: '#8a4a3c',
            fontSize: 11,
            fontWeight: 600,
            backgroundColor: 'rgba(255, 250, 247, 0.88)',
            borderColor: 'rgba(239, 123, 98, 0.25)',
            borderWidth: 1,
            borderRadius: 6,
            padding: [3, 6],
          },
        },
      ],
    };

    chart.setOption(option, { notMerge: true });
  }, [mapStatus, footprints]);

  return (
    <section className="rounded-[2rem] border border-border/60 bg-card p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MapPinned className="h-5 w-5" />
          </span>
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-foreground sm:text-lg">
              足迹热力图
              {footprints.length > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                  {footprints.length} 个地点
                </span>
              )}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">点亮去过的城市，热度越高颜色越深</p>
          </div>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-primary/20 bg-primary/[0.06] px-3 py-1.5 text-xs font-medium text-primary">
          <MapPin className="h-3.5 w-3.5" />
          足迹
          <span className="font-bold tabular-nums">{totalCount}</span>
          次
        </span>
      </div>

      <div className="relative h-[420px] overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-[#fffaf7] via-card to-primary/[0.04] sm:h-[480px]">
        <div ref={chartContainerRef} className="h-full w-full" />

        {mapStatus === 'loading' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/60 text-muted-foreground backdrop-blur-sm">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <p className="text-xs">地图加载中…</p>
          </div>
        )}

        {mapStatus === 'error' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/80 px-6 text-center backdrop-blur-sm">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <TriangleAlert className="h-5 w-5" />
            </span>
            <p className="text-sm font-medium text-foreground">地图加载失败</p>
            <p className="text-xs text-muted-foreground">请检查网络后重试</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setReloadKey((key) => key + 1)}
              className="mt-1 h-8 gap-1.5 rounded-lg px-3 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              重新加载
            </Button>
          </div>
        )}

        {mapStatus === 'ready' && footprints.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1.5 px-6 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/20 bg-card/90 text-primary shadow-sm backdrop-blur">
              <MapPinned className="h-5 w-5" />
            </span>
            <p className="mt-1 text-sm font-medium text-foreground">还没有位置足迹</p>
            <p className="max-w-xs text-xs leading-relaxed text-muted-foreground">
              新增 DOI 记录时会自动定位当前位置，并在这里点亮你的足迹地图
            </p>
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span>少</span>
          <span className="h-2 w-28 rounded-full bg-gradient-to-r from-[#ffd9cc] via-[#ef7b62] to-[#d64c3b]" />
          <span>多</span>
          <span className="ml-1">颜色越深，发生的次数越多</span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground/80">
          <MousePointer2 className="h-3 w-3" />
          拖拽移动 · 滚轮缩放
        </span>
      </div>
    </section>
  );
};

export default DoiLocationMap;
