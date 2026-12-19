import { useMemo } from 'react';
import {
  Activity,
  CalendarDays,
  Clock3,
  Crown,
  Flame,
  Flower2,
  Gem,
  Heart,
  HeartHandshake,
  Target,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DoiRecord } from '@/hooks/useDoiRecords';

interface Props {
  records: DoiRecord[];
}

const calcStreak = (records: DoiRecord[]) => {
  if (!records.length) return 0;

  // 按日期去重，获取所有不同的日期
  const uniqueDates = Array.from(new Set(records.map(r => r.date))).sort().reverse();

  // 计算连续天数
  let streak = 1;
  let currentDate = new Date(uniqueDates[0]);

  for (let i = 1; i < uniqueDates.length; i++) {
    const nextDate = new Date(uniqueDates[i]);
    const diffTime = currentDate.getTime() - nextDate.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      streak++;
      currentDate = nextDate;
    } else if (diffDays > 1) {
      break;
    }
  }

  return streak;
};

const TONES = {
  rose: 'bg-rose-500/10 text-rose-500 dark:text-rose-400',
  violet: 'bg-violet-500/10 text-violet-500 dark:text-violet-400',
  orange: 'bg-orange-500/10 text-orange-500 dark:text-orange-400',
  red: 'bg-red-500/10 text-red-500 dark:text-red-400',
  amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  sky: 'bg-sky-500/10 text-sky-500 dark:text-sky-400',
  green: 'bg-green-500/10 text-green-600 dark:text-green-400',
  blue: 'bg-blue-500/10 text-blue-500 dark:text-blue-400',
  purple: 'bg-purple-500/10 text-purple-500 dark:text-purple-400',
};

const DoiStats = ({ records }: Props) => {
  const stats = useMemo(() => {
    const total = records.length;
    const totalMin = records.reduce((s, r) => s + (r.durationMinutes || 0), 0);
    const avgPassion = total ? (records.reduce((s, r) => s + (r.passionScore || 0), 0) / total).toFixed(1) : '0';

    // 统计同一天多次记录的情况
    const dateCount: Record<string, number> = {};
    records.forEach((r) => {
      dateCount[r.date] = (dateCount[r.date] || 0) + 1;
    });

    // DOI天数：所有有DOI记录的不同日期数量
    const doiDays = Object.keys(dateCount).length;
    const maxRecordsInADay = Math.max(...Object.values(dateCount), 0);

    const posCount: Record<string, number> = {};
    records.forEach((r) => {
      if (!r.position) return;
      r.position.split(/[、,，]/).map((s) => s.trim()).filter(Boolean).forEach((p) => {
        posCount[p] = (posCount[p] || 0) + 1;
      });
    });

    // 统计评价分布
    const ratingCount: Record<string, number> = {
      '超赞': 0,
      '还行': 0,
      '一般': 0,
      '不太行': 0
    };

    // 统计新字段
    const sceneCount: Record<string, number> = {};
    let femaleOrgasmCount = 0;
    let oralSexCount = 0;
    let oralExplosionCount = 0;
    const ejaculationMethodCount: Record<string, number> = {};

    records.forEach((r) => {
      // 统计评价
      if (r.doiRating) {
        ratingCount[r.doiRating]++;
      }

      if (r.scene) {
        sceneCount[r.scene] = (sceneCount[r.scene] || 0) + 1;
      }

      if (r.femaleOrgasm) {
        femaleOrgasmCount++;
      }

      if (r.oralSex) {
        oralSexCount++;
      }

      if (r.oralExplosion) {
        oralExplosionCount++;
      }

      if (r.ejaculationMethod) {
        ejaculationMethodCount[r.ejaculationMethod] = (ejaculationMethodCount[r.ejaculationMethod] || 0) + 1;
      }
    });

    const favPosition = Object.entries(posCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    const favScene = Object.entries(sceneCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    const favEjaculationMethod = Object.entries(ejaculationMethodCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';
    const streak = calcStreak(records);

    // 找出最受欢迎的评价
    const totalRated = Object.values(ratingCount).reduce((sum, count) => sum + count, 0);
    const topRating = totalRated > 0
      ? Object.entries(ratingCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '—'
      : '—';

    return {
      total,
      totalMin,
      avgPassion,
      favPosition,
      streak,
      doiDays,
      maxRecordsInADay,
      femaleOrgasmCount,
      oralSexCount,
      oralExplosionCount,
      favScene,
      favEjaculationMethod,
      topRating,
    };
  }, [records]);

  const cards: { label: string; value: string | number; unit?: string; icon: LucideIcon; tone: string }[] = [
    { label: '总次数', value: stats.total, unit: '次', icon: Heart, tone: TONES.rose },
    { label: '总时长', value: stats.totalMin, unit: '分钟', icon: Clock3, tone: TONES.violet },
    { label: '连续天数', value: stats.streak, unit: '天', icon: Flame, tone: TONES.orange },
    { label: '平均激情', value: stats.avgPassion, unit: '/10', icon: Activity, tone: TONES.red },
    { label: '最爱体位', value: stats.favPosition, icon: Crown, tone: TONES.amber },
    { label: 'DOI 天数', value: stats.doiDays, unit: '天', icon: CalendarDays, tone: TONES.emerald },
    { label: '单日最多', value: stats.maxRecordsInADay, unit: '次', icon: Target, tone: TONES.sky },
    { label: '小菲高潮', value: stats.femaleOrgasmCount, unit: '次', icon: Flower2, tone: TONES.green },
    { label: '口交次数', value: stats.oralSexCount, unit: '次', icon: HeartHandshake, tone: TONES.blue },
    { label: '最爱评价', value: stats.topRating, icon: Gem, tone: TONES.purple },
  ];

  return (
    <section className="rounded-[2rem] border border-border/60 bg-card p-4 shadow-sm sm:p-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="group rounded-2xl border border-border/60 bg-muted/20 p-4 transition-colors hover:border-primary/25 hover:bg-primary/[0.03]"
            >
              <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl transition-transform group-hover:scale-105', c.tone)}>
                <Icon className="h-4 w-4" />
              </span>
              <div className="mt-3 flex min-w-0 items-baseline gap-1" title={String(c.value)}>
                <span className="truncate text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
                  {c.value}
                </span>
                {c.unit && (
                  <span className="shrink-0 text-xs font-medium text-muted-foreground">{c.unit}</span>
                )}
              </div>
              <div className="mt-0.5 text-xs text-muted-foreground">{c.label}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default DoiStats;
