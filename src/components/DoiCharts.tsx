import { useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from 'recharts';
import {
  BarChart3,
  ChartPie,
  Droplets,
  Flame,
  Flower2,
  Heart,
  HeartHandshake,
  MapPin,
  Timer,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { DoiRecord } from '@/hooks/useDoiRecords';

interface Props { records: DoiRecord[]; }

const COLORS = ['#ef7b62', '#59c09e', '#f5b85c', '#a78bfa', '#60a5fa', '#fb7185', '#34d399', '#c084fc'];
const WEEKS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

const tooltipContentStyle = {
  borderRadius: 12,
  border: '1px solid hsl(var(--border))',
  background: 'hsl(var(--card))',
  boxShadow: '0 10px 30px hsl(var(--foreground) / 0.08)',
  fontSize: 12,
  padding: '8px 12px',
};
const tooltipLabelStyle = { color: 'hsl(var(--foreground))', fontWeight: 600, marginBottom: 2 };
const tooltipItemStyle = { color: 'hsl(var(--muted-foreground))', padding: 0 };
const axisTick = { fill: 'hsl(var(--muted-foreground))', fontSize: 11 };

const ChartCard = ({
  title,
  subtitle,
  icon: Icon,
  iconClass,
  children,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  iconClass: string;
  children: React.ReactNode;
}) => (
  <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
    <div className="mb-3 flex items-center gap-2.5">
      <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', iconClass)}>
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <h3 className="truncate text-sm font-semibold leading-tight text-foreground">{title}</h3>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{subtitle}</p>
      </div>
    </div>
    <div className="h-56">{children}</div>
  </div>
);

const DonutChart = ({ data, colors }: { data: { name: string; value: number }[]; colors: string[] }) => (
  <ResponsiveContainer>
    <PieChart>
      <Pie
        data={data}
        dataKey="value"
        nameKey="name"
        innerRadius={45}
        outerRadius={72}
        paddingAngle={2}
        strokeWidth={0}
      >
        {data.map((_, i) => (
          <Cell key={i} fill={colors[i % colors.length]} />
        ))}
      </Pie>
      <Tooltip contentStyle={tooltipContentStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} />
      <Legend wrapperStyle={{ fontSize: 11 }} iconType="circle" iconSize={8} />
    </PieChart>
  </ResponsiveContainer>
);

const DoiCharts = ({ records }: Props) => {
  const monthly = useMemo(() => {
    const m: Record<string, number> = {};
    records.forEach((r) => {
      const key = r.date.slice(0, 7);
      m[key] = (m[key] || 0) + 1;
    });
    return Object.entries(m).sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count }));
  }, [records]);

  const weekly = useMemo(() => {
    const arr = WEEKS.map((w) => ({ week: w, count: 0 }));
    records.forEach((r) => {
      const d = new Date(r.date);
      const day = d.getDay();
      if (!isNaN(day)) arr[day].count += 1;
    });
    return arr;
  }, [records]);

  const duration = useMemo(() => {
    const sorted = [...records].sort((a, b) => a.date.localeCompare(b.date));
    return sorted.slice(-20).map((r) => ({ date: r.date.slice(5), duration: r.durationMinutes }));
  }, [records]);

  const positions = useMemo(() => {
    const m: Record<string, number> = {};
    records.forEach((r) => {
      const parts = (r.position || '未填').split(/[、,，]/).map((s) => s.trim()).filter(Boolean);
      (parts.length ? parts : ['未填']).forEach((p) => {
        m[p] = (m[p] || 0) + 1;
      });
    });
    return Object.entries(m)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [records]);

  const scenes = useMemo(() => {
    const m: Record<string, number> = {};
    records.forEach((r) => {
      const scene = r.scene || '未填';
      m[scene] = (m[scene] || 0) + 1;
    });
    return Object.entries(m)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [records]);

  const orgasmStats = useMemo(() => {
    const org = records.filter(r => r.femaleOrgasm).length;
    const noOrg = records.length - org;
    return [
      { name: '达到高潮', value: org },
      { name: '未达高潮', value: noOrg },
    ];
  }, [records]);

  const oralStats = useMemo(() => {
    const oral = records.filter(r => r.oralSex).length;
    const noOral = records.length - oral;
    return [
      { name: '有口交', value: oral },
      { name: '无口交', value: noOral },
    ];
  }, [records]);

  const ejaculationMethods = useMemo(() => {
    const m: Record<string, number> = {};
    records.forEach((r) => {
      const method = r.ejaculationMethod || '未填';
      m[method] = (m[method] || 0) + 1;
    });
    return Object.entries(m)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [records]);

  if (!records.length) {
    return (
      <section className="flex flex-col items-center justify-center rounded-[2rem] border border-border/60 bg-card py-14 text-center shadow-sm">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <ChartPie className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-medium text-foreground">还没有数据呢</p>
        <p className="mt-1 text-xs text-muted-foreground">先添加一条记录，图表就会出现在这里</p>
      </section>
    );
  }

  return (
    <section className="rounded-[2rem] border border-border/60 bg-card p-4 shadow-sm sm:p-6">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
          <ChartPie className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-base font-bold tracking-tight text-foreground sm:text-lg">趋势与分布</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">看看你们的节奏与偏好变化</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <ChartCard title="月度次数趋势" subtitle="每月记录次数" icon={BarChart3} iconClass="bg-primary/10 text-primary">
          <ResponsiveContainer>
            <BarChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="month" tick={axisTick} axisLine={false} tickLine={false} tickMargin={8} />
              <YAxis width={28} allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={tooltipContentStyle}
                labelStyle={tooltipLabelStyle}
                itemStyle={tooltipItemStyle}
                cursor={{ fill: 'hsl(var(--muted) / 0.35)' }}
              />
              <Bar dataKey="count" name="次数" fill={COLORS[0]} radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="星期活跃度" subtitle="一周中哪天最活跃" icon={Flame} iconClass="bg-violet-500/10 text-violet-500 dark:text-violet-400">
          <ResponsiveContainer>
            <BarChart data={weekly}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="week" tick={axisTick} axisLine={false} tickLine={false} tickMargin={8} />
              <YAxis width={28} allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={tooltipContentStyle}
                labelStyle={tooltipLabelStyle}
                itemStyle={tooltipItemStyle}
                cursor={{ fill: 'hsl(var(--muted) / 0.35)' }}
              />
              <Bar dataKey="count" name="次数" fill="#a78bfa" radius={[6, 6, 0, 0]} maxBarSize={36} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="时长变化（近 20 次）" subtitle="每次记录的时长走势" icon={Timer} iconClass="bg-sky-500/10 text-sky-500 dark:text-sky-400">
          <ResponsiveContainer>
            <LineChart data={duration}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="date" tick={axisTick} axisLine={false} tickLine={false} tickMargin={8} interval="preserveStartEnd" />
              <YAxis width={32} tick={axisTick} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={tooltipContentStyle} labelStyle={tooltipLabelStyle} itemStyle={tooltipItemStyle} />
              <Line
                type="monotone"
                dataKey="duration"
                name="时长(分钟)"
                stroke="#fb7185"
                strokeWidth={2.5}
                dot={{ r: 3, fill: '#fb7185', strokeWidth: 0 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="体位偏好" subtitle="各类体位出现次数" icon={Heart} iconClass="bg-pink-500/10 text-pink-500 dark:text-pink-400">
          <DonutChart data={positions} colors={COLORS} />
        </ChartCard>

        <ChartCard title="场景分布" subtitle="不同场景的记录次数" icon={MapPin} iconClass="bg-secondary/10 text-secondary">
          <DonutChart data={scenes} colors={COLORS} />
        </ChartCard>

        <ChartCard title="高潮比例" subtitle="小菲是否达到高潮" icon={Flower2} iconClass="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <DonutChart data={orgasmStats} colors={['#34d399', '#cbd5e1']} />
        </ChartCard>

        <ChartCard title="口交分布" subtitle="是否包含口交" icon={HeartHandshake} iconClass="bg-blue-500/10 text-blue-500 dark:text-blue-400">
          <DonutChart data={oralStats} colors={['#60a5fa', '#cbd5e1']} />
        </ChartCard>

        <ChartCard title="射精方式" subtitle="结束方式分布" icon={Droplets} iconClass="bg-amber-500/10 text-amber-600 dark:text-amber-400">
          <DonutChart data={ejaculationMethods} colors={COLORS} />
        </ChartCard>
      </div>
    </section>
  );
};

export default DoiCharts;
