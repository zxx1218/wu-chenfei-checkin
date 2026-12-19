import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, ChevronDown, ChevronUp, CheckCircle2, XCircle, Filter, ChevronLeft, ChevronRight, History } from 'lucide-react';
import { pushHistoryApi } from '@/lib/api';

interface PushRecord {
  id: string;
  title: string;
  body: string;
  target: string;
  device_key: string;
  sound: string;
  status: string;
  push_type: string;
  created_at: string;
}

interface PageData {
  data: PushRecord[];
  total: number;
  page: number;
  pageSize: number;
  successCount: number;
}

interface PushHistoryViewProps {
  refreshKey?: number;
}

const TYPE_META: Record<string, { icon: string; label: string; color: string; bg: string; border: string }> = {
  weather: { icon: '🌤️', label: '天气', color: 'text-sky-600', bg: 'bg-sky-50', border: 'border-sky-200' },
  income:  { icon: '💰', label: '收入', color: 'text-emerald-600', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  manual:  { icon: '💌', label: '手动', color: 'text-violet-600', bg: 'bg-violet-50', border: 'border-violet-200' },
  fun:     { icon: '🎉', label: '趣味', color: 'text-pink-600', bg: 'bg-pink-50', border: 'border-pink-200' },
};

const FILTER_TABS = [
  { value: 'all', label: '全部', icon: '📋' },
  { value: 'weather', label: '天气', icon: '🌤️' },
  { value: 'income', label: '收入', icon: '💰' },
];

// 定时推送页只展示定时模块（天气 + 收入）的合并记录
const SCHEDULED_PUSH_TYPES = 'weather,income';
const PAGE_SIZE = 20;

const PushHistoryView = ({ refreshKey = 0 }: PushHistoryViewProps) => {
  const [records, setRecords] = useState<PushRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [successCount, setSuccessCount] = useState(0);

  const fetchHistory = useCallback(async () => {
    try {
      setLoading(true);
      const res: PageData = await pushHistoryApi.getAll({
        page,
        page_size: PAGE_SIZE,
        push_type: filter === 'all' ? SCHEDULED_PUSH_TYPES : filter,
      });
      setRecords(res.data || []);
      setTotal(res.total || 0);
      setSuccessCount(res.successCount || 0);
    } catch { /* silent */ } finally {
      setLoading(false);
    }
  }, [page, filter]);

  useEffect(() => { fetchHistory(); }, [fetchHistory, refreshKey]);

  const handleFilterChange = (newFilter: string) => {
    setFilter(newFilter);
    setPage(1);
    setExpandedId(null);
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const successRate = total > 0 ? Math.round((successCount / total) * 100) : 0;

  const groupedByDate = records.reduce<Record<string, PushRecord[]>>((acc, r) => {
    const d = new Date(r.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(r);
    return acc;
  }, {});

  const formatDateHeader = (dateStr: string) => {
    const d = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const isToday = d.toDateString() === today.toDateString();
    const isYesterday = d.toDateString() === yesterday.toDateString();
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

    if (isToday) return '今天';
    if (isYesterday) return '昨天';
    return `${d.getMonth() + 1}月${d.getDate()}日 ${weekDays[d.getDay()]}`;
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const getTypeMeta = (type: string) => TYPE_META[type] || TYPE_META.manual;

  return (
    <Card className="bg-card rounded-3xl shadow-sm border border-border/50">
      <CardContent className="p-4 sm:p-6">
        {/* 头部 */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-violet-100 flex items-center justify-center">
              <History className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-foreground">推送历史</h2>
              <p className="text-xs text-muted-foreground">天气与收入推送记录 · 共 {total} 条</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-muted-foreground">成功率</p>
            <p className="text-sm font-bold text-emerald-600">{successRate}%</p>
          </div>
        </div>

        {/* 成功率进度条 */}
        <div className="flex items-center gap-2 mb-4">
          <div className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-green-400 to-emerald-500 transition-all"
              style={{ width: `${successRate}%` }}
            />
          </div>
          <span className="text-[10px] text-muted-foreground whitespace-nowrap">
            成功 {successCount} / {total}
          </span>
        </div>

        {/* 筛选标签 */}
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-3.5 h-3.5 text-muted-foreground" />
          <div className="flex gap-1.5">
            {FILTER_TABS.map(tab => (
              <button
                key={tab.value}
                onClick={() => handleFilterChange(tab.value)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                  filter === tab.value
                    ? 'bg-foreground text-background shadow-sm'
                    : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* 时间线 */}
        {loading ? (
          <div className="text-center py-12 text-muted-foreground text-sm">
            <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
            加载中...
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-4xl mb-3">📭</p>
            <p className="text-sm text-muted-foreground">暂无推送记录</p>
            <p className="text-xs text-muted-foreground/60 mt-1">天气或收入推送成功后会记录在这里</p>
          </div>
        ) : (
          <>
            <div className="space-y-5">
              {Object.entries(groupedByDate)
                .sort(([a], [b]) => b.localeCompare(a))
                .map(([date, items]) => (
                  <div key={date}>
                    {/* 日期标题 */}
                    <div className="flex items-center gap-2 mb-2.5">
                      <span className="text-sm font-bold text-foreground">{formatDateHeader(date)}</span>
                      <span className="text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {items.length} 条
                      </span>
                      <div className="flex-1 h-px bg-border/50" />
                    </div>

                    {/* 记录列表 */}
                    <div className="space-y-2">
                      {items.map(record => {
                        const meta = getTypeMeta(record.push_type);
                        const isExpanded = expandedId === record.id;

                        return (
                          <div
                            key={record.id}
                            onClick={() => setExpandedId(isExpanded ? null : record.id)}
                            className={`relative rounded-2xl border-2 p-3.5 transition-all cursor-pointer ${
                              record.status === 'success'
                                ? 'border-border/40 bg-card hover:border-border/70 hover:shadow-sm'
                                : 'border-red-200/60 bg-red-50/30'
                            } ${isExpanded ? 'ring-2 ring-violet-100 shadow-sm' : ''}`}
                          >
                            <div className="flex items-start gap-3">
                              {/* 类型图标 */}
                              <div className={`w-10 h-10 rounded-xl ${meta.bg} border ${meta.border} flex items-center justify-center shrink-0`}>
                                <span className="text-lg">{meta.icon}</span>
                              </div>

                              {/* 内容 */}
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-foreground truncate mb-0.5">{record.title}</p>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[10px] text-muted-foreground">{formatTime(record.created_at)}</span>
                                  <Badge variant="outline" className={`text-[9px] h-4 px-1.5 ${meta.bg} ${meta.color} ${meta.border}`}>
                                    {meta.label}
                                  </Badge>
                                  <span className="text-[10px] text-muted-foreground">→ {record.target}</span>
                                  {record.status === 'success'
                                    ? <CheckCircle2 className="w-3 h-3 text-green-500 ml-auto shrink-0" />
                                    : <XCircle className="w-3 h-3 text-red-500 ml-auto shrink-0" />
                                  }
                                </div>
                              </div>

                              {/* 展开指示 */}
                              {isExpanded
                                ? <ChevronUp className="w-4 h-4 text-muted-foreground/50 shrink-0" />
                                : <ChevronDown className="w-4 h-4 text-muted-foreground/50 shrink-0" />
                              }
                            </div>

                            {/* 展开的内容 */}
                            {isExpanded && record.body && (
                              <div className="mt-3 pt-3 border-t border-dashed border-border/40 animate-fade-in">
                                <div className={`p-3 rounded-xl ${meta.bg}/50 border ${meta.border}/50`}>
                                  <p className="text-xs text-foreground/80 whitespace-pre-line leading-relaxed">{record.body}</p>
                                </div>
                                {record.sound && (
                                  <p className="text-[10px] text-muted-foreground/50 mt-2">
                                    🔔 {record.sound}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>

            {/* 分页控件 */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between pt-4 pb-1">
                <button
                  onClick={() => { setPage(p => Math.max(1, p - 1)); setExpandedId(null); }}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-muted/50 text-muted-foreground hover:bg-muted transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  上一页
                </button>
                <span className="text-xs text-muted-foreground">
                  {page} / {totalPages}
                </span>
                <button
                  onClick={() => { setPage(p => Math.min(totalPages, p + 1)); setExpandedId(null); }}
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-muted/50 text-muted-foreground hover:bg-muted transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  下一页
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default PushHistoryView;
