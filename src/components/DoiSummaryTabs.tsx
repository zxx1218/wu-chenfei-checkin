import { useMemo, useState } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  CalendarDays,
  CalendarRange,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Flower2,
  Heart,
  HeartHandshake,
  Sparkles,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DoiRecord } from '@/hooks/useDoiRecords';

interface Props {
  records: DoiRecord[];
}

type TabKey = 'position' | 'month' | 'day';

interface AggRow {
  key: string;
  count: number;
  avgDuration: string;
  avgPassion: string;
}

interface DailyRow {
  date: string;
  count: number;
  totalDuration: number;
  avgPassion: string;
  femaleOrgasmCount: number;
  oralSexCount: number;
  ejaculationMethods: string[];
}

const ITEMS_PER_PAGE = 5;

const TAB_META: Record<TabKey, { label: string; description: string; firstCol: string; durationCol: string; icon: LucideIcon }> = {
  position: { label: '体位', description: '按体位维度查看使用频次、时长与评分', firstCol: '体位', durationCol: '均时长', icon: Sparkles },
  month: { label: '月份', description: '按月份查看频次、平均时长与评分', firstCol: '月份', durationCol: '均时长', icon: CalendarDays },
  day: { label: '日期', description: '按日期查看当日明细与特殊记录', firstCol: '日期', durationCol: '总时长', icon: CalendarRange },
};

const buildAgg = (
  records: DoiRecord[],
  keyFn: (r: DoiRecord) => string | string[],
): AggRow[] => {
  const map: Record<string, { count: number; totalDuration: number; totalPassion: number }> = {};
  records.forEach((r) => {
    const raw = keyFn(r);
    const keys = Array.isArray(raw) ? raw : [raw];
    keys.filter(Boolean).forEach((k) => {
      if (!map[k]) map[k] = { count: 0, totalDuration: 0, totalPassion: 0 };
      map[k].count += 1;
      map[k].totalDuration += r.durationMinutes || 0;
      map[k].totalPassion += r.passionScore || 0;
    });
  });
  return Object.entries(map)
    .map(([key, v]) => ({
      key,
      count: v.count,
      avgDuration: (v.totalDuration / v.count).toFixed(1),
      avgPassion: (v.totalPassion / v.count).toFixed(1),
    }))
    .sort((a, b) => b.count - a.count);
};

const buildDailyAgg = (records: DoiRecord[]): DailyRow[] => {
  const dailyMap: Record<string, DoiRecord[]> = {};
  records.forEach((r) => {
    if (!dailyMap[r.date]) dailyMap[r.date] = [];
    dailyMap[r.date].push(r);
  });

  return Object.entries(dailyMap)
    .map(([date, dailyRecords]) => {
      const totalDuration = dailyRecords.reduce((sum, r) => sum + (r.durationMinutes || 0), 0);
      const avgPassion = dailyRecords.length
        ? (dailyRecords.reduce((sum, r) => sum + (r.passionScore || 0), 0) / dailyRecords.length).toFixed(1)
        : '0';

      const femaleOrgasmCount = dailyRecords.filter(r => r.femaleOrgasm).length;
      const oralSexCount = dailyRecords.filter(r => r.oralSex).length;
      const ejaculationMethods = [...new Set(dailyRecords.map(r => r.ejaculationMethod).filter(Boolean))] as string[];

      return {
        date,
        count: dailyRecords.length,
        totalDuration,
        avgPassion,
        femaleOrgasmCount,
        oralSexCount,
        ejaculationMethods,
      };
    })
    .sort((a, b) => b.count - a.count);
};

const formatMonth = (key: string) => {
  const [year, month] = key.split('-');
  if (!year || !month) return key;
  return `${year} 年 ${Number(month)} 月`;
};

const rankClass = (rank: number) => {
  if (rank === 1) return 'bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-sm shadow-primary/25';
  if (rank === 2) return 'bg-secondary/15 text-secondary';
  if (rank === 3) return 'bg-amber-500/15 text-amber-600 dark:text-amber-400';
  return 'bg-muted text-muted-foreground';
};

const CountCell = ({ count, pct }: { count: number; pct: number }) => (
  <td className="px-4 py-3.5 text-right align-middle">
    <div className="flex flex-col items-end gap-1.5">
      <span className="text-sm font-semibold tabular-nums text-foreground">
        {count}
        <span className="ml-0.5 text-[11px] font-normal text-muted-foreground">次</span>
      </span>
      <span className="h-1 w-16 overflow-hidden rounded-full bg-muted">
        <span
          className="block h-full rounded-full bg-gradient-to-r from-primary to-accent"
          style={{ width: `${pct}%` }}
        />
      </span>
    </div>
  </td>
);

const DurationCell = ({ value }: { value: number | string }) => (
  <td className="px-4 py-3.5 text-right align-middle">
    <span className="text-sm font-medium tabular-nums text-foreground">{value}</span>
    <span className="ml-0.5 text-[11px] text-muted-foreground">分钟</span>
  </td>
);

const RatingCell = ({ value }: { value: string }) => (
  <td className="px-4 py-3.5 text-right align-middle">
    <span className="inline-flex items-center gap-1">
      <Heart className="h-3.5 w-3.5 fill-primary/60 text-primary/60" />
      <span className="text-sm font-semibold tabular-nums text-foreground">{value}</span>
    </span>
  </td>
);

const DoiSummaryTabs = ({ records }: Props) => {
  const [activeTab, setActiveTab] = useState<TabKey>('position');
  const [currentPage, setCurrentPage] = useState(0);

  const byPosition = useMemo(
    () =>
      buildAgg(records, (r) =>
        (r.position || '').split(/[、,，]/).map((s) => s.trim()).filter(Boolean),
      ),
    [records],
  );
  const byMonth = useMemo(() => buildAgg(records, (r) => r.date.slice(0, 7)), [records]);
  const byDay = useMemo(() => buildDailyAgg(records), [records]);

  if (!records.length) return null;

  const meta = TAB_META[activeTab];
  const activeRows: AggRow[] | DailyRow[] =
    activeTab === 'day' ? byDay : activeTab === 'month' ? byMonth : byPosition;

  const totalCount = activeRows.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / ITEMS_PER_PAGE));
  const page = Math.min(currentPage, totalPages - 1);
  const pageRows = activeRows.slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE);
  const maxCount = Math.max(...activeRows.map((r) => r.count), 1);

  const pageNumbers = (() => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, i) => i);
    if (page < 2) return [0, 1, 2, 3, 4];
    if (page >= totalPages - 2) return Array.from({ length: 5 }, (_, i) => totalPages - 5 + i);
    return [page - 2, page - 1, page, page + 1, page + 2];
  })();

  const handleTabChange = (value: string) => {
    setActiveTab(value as TabKey);
    setCurrentPage(0);
  };

  return (
    <section className="overflow-hidden rounded-[2rem] border border-border/60 bg-card shadow-sm">
      <div className="flex flex-col gap-4 border-b border-border/50 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ChartColumn className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold tracking-tight text-foreground sm:text-lg">DOI 汇总分析</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{meta.description}</p>
          </div>
        </div>
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full lg:w-auto">
          <TabsList className="grid h-10 w-full grid-cols-3 rounded-xl bg-muted/50 p-1 lg:w-auto">
            {(Object.keys(TAB_META) as TabKey[]).map((key) => {
              const tab = TAB_META[key];
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={key}
                  value={key}
                  className="gap-1.5 rounded-lg px-3.5 text-xs font-medium text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-primary data-[state=active]:shadow-sm sm:text-sm"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </div>

      <div className="p-4 sm:p-6">
        <div className="overflow-hidden rounded-2xl border border-border/60">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/40 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">{meta.firstCol}</th>
                  <th className="px-4 py-3 text-right font-medium">次数</th>
                  <th className="px-4 py-3 text-right font-medium">{meta.durationCol}</th>
                  <th className="px-4 py-3 text-right font-medium">均评分</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-xs text-muted-foreground">
                      暂无数据
                    </td>
                  </tr>
                ) : activeTab === 'day'
                  ? (pageRows as DailyRow[]).map((row, index) => {
                      const rank = page * ITEMS_PER_PAGE + index + 1;
                      const pct = Math.max(8, Math.round((row.count / maxCount) * 100));
                      return (
                        <tr
                          key={row.date}
                          className="border-b border-border/40 transition-colors last:border-0 hover:bg-primary/[0.03]"
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex items-start gap-3">
                              <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums', rankClass(rank))}>
                                {rank}
                              </span>
                              <div className="min-w-0">
                                <div className="font-medium tabular-nums text-foreground">{row.date}</div>
                                <div className="mt-1.5 flex flex-wrap gap-1">
                                  {row.femaleOrgasmCount > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                                      <Flower2 className="h-2.5 w-2.5" />高潮 ×{row.femaleOrgasmCount}
                                    </span>
                                  )}
                                  {row.oralSexCount > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-medium text-sky-600 dark:text-sky-400">
                                      <HeartHandshake className="h-2.5 w-2.5" />口交 ×{row.oralSexCount}
                                    </span>
                                  )}
                                  {row.ejaculationMethods.length > 0 && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                                      <Droplets className="h-2.5 w-2.5" />{row.ejaculationMethods.join(' / ')}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                          <CountCell count={row.count} pct={pct} />
                          <DurationCell value={row.totalDuration} />
                          <RatingCell value={row.avgPassion} />
                        </tr>
                      );
                    })
                  : (pageRows as AggRow[]).map((row, index) => {
                      const rank = page * ITEMS_PER_PAGE + index + 1;
                      const pct = Math.max(8, Math.round((row.count / maxCount) * 100));
                      return (
                        <tr
                          key={row.key}
                          className="border-b border-border/40 transition-colors last:border-0 hover:bg-primary/[0.03]"
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold tabular-nums', rankClass(rank))}>
                                {rank}
                              </span>
                              <span className="font-medium text-foreground">
                                {activeTab === 'month' ? formatMonth(row.key) : row.key}
                              </span>
                            </div>
                          </td>
                          <CountCell count={row.count} pct={pct} />
                          <DurationCell value={row.avgDuration} />
                          <RatingCell value={row.avgPassion} />
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center justify-between gap-3 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            共 <span className="font-semibold text-foreground">{totalCount}</span> 条 · 第 {page + 1} / {totalPages} 页
          </p>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage(Math.max(0, page - 1))}
                disabled={page === 0}
                aria-label="上一页"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              {pageNumbers.map((pageNum) => (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setCurrentPage(pageNum)}
                  className={cn(
                    'h-8 min-w-8 rounded-lg px-2 text-xs font-medium tabular-nums transition-colors',
                    pageNum === page
                      ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  {pageNum + 1}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setCurrentPage(Math.min(totalPages - 1, page + 1))}
                disabled={page === totalPages - 1}
                aria-label="下一页"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border/70 bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default DoiSummaryTabs;
