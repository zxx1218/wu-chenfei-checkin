import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  BookHeart,
  CalendarDays,
  Clock3,
  Droplets,
  Edit3,
  Flower2,
  Heart,
  HeartHandshake,
  LocateFixed,
  MapPin,
  MessageSquareHeart,
  Play,
  Star,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { DoiRecord, PartnerReview } from '@/hooks/useDoiRecords';
import DoiReviewDialog from './DoiReviewDialog';
import EditDoiDialog from './EditDoiDialog';
import { VideoPlayerDialog } from './VideoPlayerDialog';
import ImagePreviewDialog from './ImagePreviewDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { format } from 'date-fns';
import { zhCN } from 'date-fns/locale';
import { DateRange } from 'react-day-picker';
import { cn } from '@/lib/utils';
import { formatLocationLabel } from '@/lib/location';

// 辅助函数：处理文本中的换行
const formatTextWithLineBreaks = (text: string) => {
  if (!text) return null;
  return text.split('\n').map((line, index, array) => (
    <span key={index}>
      {line}
      {index < array.length - 1 && <br />}
    </span>
  ));
};

const RATING_META: Record<string, { emoji: string; className: string }> = {
  '超赞': { emoji: '🍑', className: 'bg-pink-500/10 text-pink-600 dark:text-pink-400' },
  '还行': { emoji: '🦋', className: 'bg-purple-500/10 text-purple-600 dark:text-purple-400' },
  '一般': { emoji: '💧', className: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' },
  '不太行': { emoji: '🍋', className: 'bg-amber-500/10 text-amber-700 dark:text-amber-400' },
};

interface Props {
  records: DoiRecord[];
  onDelete: (id: string) => void;
  onSaveReview: (id: string, review: PartnerReview) => Promise<boolean>;
  onEdit: (id: string, record: Partial<DoiRecord>, onProgress?: (progress: number) => void) => Promise<boolean>;
}

const DoiHistory = ({ records, onDelete, onSaveReview, onEdit }: Props) => {
  const [reviewing, setReviewing] = useState<DoiRecord | null>(null);
  const [editing, setEditing] = useState<DoiRecord | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [recordToDelete, setRecordToDelete] = useState<string | null>(null);
  const [videoDialogOpen, setVideoDialogOpen] = useState(false);
  const [currentVideoUrls, setCurrentVideoUrls] = useState<string[]>([]);
  const [currentVideoTitle, setCurrentVideoTitle] = useState<string>('');
  const [imagePreview, setImagePreview] = useState<{
    images: string[];
    index: number;
    title: string;
  } | null>(null);
  const [dateRange, setDateRange] = useState<DateRange | undefined>(undefined);

  // 对记录进行排序：先按日期降序，再按时间降序
  const sortedRecords = [...records].sort((a, b) => {
    const dateA = new Date(a.date);
    const dateB = new Date(b.date);

    if (dateA.getTime() !== dateB.getTime()) {
      return dateB.getTime() - dateA.getTime();
    }

    if (a.time && b.time) {
      return b.time.localeCompare(a.time);
    }

    return 0;
  });

  // 根据日期范围过滤记录
  const filteredRecords = sortedRecords.filter(record => {
    if (!dateRange?.from && !dateRange?.to) {
      return true;
    }

    const recordDate = new Date(record.date);
    if (dateRange?.from && dateRange?.to) {
      return recordDate >= dateRange.from && recordDate <= dateRange.to;
    } else if (dateRange?.from) {
      return recordDate >= dateRange.from;
    } else if (dateRange?.to) {
      return recordDate <= dateRange.to;
    }
    return true;
  });

  const handlePlayVideo = (r: DoiRecord) => {
    const urls = r.videoUrls || [];
    if (urls.length > 0) {
      setCurrentVideoUrls(urls);
      setCurrentVideoTitle(`记录视频 - ${r.date} ${r.time}`);
      setVideoDialogOpen(true);
    }
  };

  const handleDeleteClick = (id: string) => {
    setRecordToDelete(id);
    setDeleteDialogOpen(true);
  };

  const confirmDelete = () => {
    if (recordToDelete) {
      onDelete(recordToDelete);
      setDeleteDialogOpen(false);
      setRecordToDelete(null);
    }
  };

  const renderItem = (r: DoiRecord, key: string) => {
    const positions = (r.position || '').split(/[、,，]/).map(p => p.trim()).filter(Boolean);
    const rating = r.doiRating ? RATING_META[r.doiRating] : undefined;
    const videoUrls = r.videoUrls || [];
    const images = r.images || [];
    const locationLabel = formatLocationLabel(r.locationName, r.latitude, r.longitude);

    return (
      <li
        key={key}
        className="rounded-2xl border border-border/60 bg-muted/20 p-4 transition-colors hover:border-primary/25 hover:bg-primary/[0.03]"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary/10 px-2 py-1 text-xs font-semibold text-primary">
                <CalendarDays className="h-3 w-3" />
                {r.date}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-background px-2 py-1 text-xs font-medium text-muted-foreground">
                <Clock3 className="h-3 w-3" />
                {r.time}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <Timer className="h-3 w-3" />
                {r.durationMinutes} 分钟
              </span>
              {(r.passionScore || 0) > 0 && (
                <span className="inline-flex items-center gap-0.5">
                  {Array.from({ length: Math.min(r.passionScore || 0, 10) }).map((_, i) => (
                    <Heart key={i} className="h-3 w-3 fill-primary text-primary" />
                  ))}
                  <span className="ml-1 text-[11px] font-medium text-muted-foreground">{r.passionScore}/10</span>
                </span>
              )}
            </div>

            {(positions.length > 0 || r.scene || rating || locationLabel) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {positions.map((p, i) => (
                  <span
                    key={`${p}-${i}`}
                    className="rounded-md border border-border/60 bg-background px-1.5 py-0.5 text-[11px] font-medium text-foreground/80"
                  >
                    {p}
                  </span>
                ))}
                {r.scene && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-secondary/10 px-1.5 py-0.5 text-[11px] font-medium text-secondary">
                    <MapPin className="h-2.5 w-2.5" />
                    {r.scene}
                  </span>
                )}
                {locationLabel && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-400">
                    <LocateFixed className="h-2.5 w-2.5" />
                    {locationLabel}
                  </span>
                )}
                {rating && r.doiRating && (
                  <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-medium', rating.className)}>
                    {rating.emoji} {r.doiRating}
                  </span>
                )}
              </div>
            )}

            {(!!r.femaleOrgasm || !!r.oralSex || !!r.oralExplosion || !!r.ejaculationMethod) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {!!r.femaleOrgasm && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    <Flower2 className="h-2.5 w-2.5" />高潮
                  </span>
                )}
                {!!r.oralSex && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-sky-500/10 px-1.5 py-0.5 text-[11px] font-medium text-sky-600 dark:text-sky-400">
                    <HeartHandshake className="h-2.5 w-2.5" />口交
                  </span>
                )}
                {!!r.oralExplosion && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[11px] font-medium text-violet-600 dark:text-violet-400">
                    <Droplets className="h-2.5 w-2.5" />口爆
                  </span>
                )}
                {r.ejaculationMethod && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                    <Droplets className="h-2.5 w-2.5" />{r.ejaculationMethod}
                  </span>
                )}
              </div>
            )}

            {r.notes && (
              <p className="rounded-xl border border-border/50 bg-background/70 px-3 py-2 text-xs italic leading-relaxed text-muted-foreground break-words whitespace-pre-line">
                “{formatTextWithLineBreaks(r.notes)}”
              </p>
            )}

            {images.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {images.map((src, index) => (
                  <button
                    key={`${index}-${src.slice(-24)}`}
                    type="button"
                    onClick={() =>
                      setImagePreview({
                        images,
                        index,
                        title: `记录图片 - ${r.date} ${r.time}`,
                      })
                    }
                    aria-label={`查看第 ${index + 1} 张图片`}
                    className="relative h-16 w-16 overflow-hidden rounded-xl border border-border/60 bg-muted/20 transition-all hover:border-primary/50 hover:shadow-sm active:scale-95 sm:h-[72px] sm:w-[72px]"
                  >
                    <img
                      src={src}
                      alt={`记录图片 ${index + 1}`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {images.length > 1 && (
                      <span className="absolute bottom-1 right-1 flex h-4 min-w-4 items-center justify-center rounded bg-black/55 px-1 text-[9px] font-bold tabular-nums text-white backdrop-blur-sm">
                        {index + 1}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1 sm:flex-col sm:items-end">
            {videoUrls.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-8 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary"
                onClick={() => handlePlayVideo(r)}
              >
                <Play />视频
                {videoUrls.length > 1 && (
                  <span className="rounded-full bg-primary/10 px-1.5 text-[10px] font-semibold tabular-nums text-primary">
                    {videoUrls.length}
                  </span>
                )}
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="h-8 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary"
              onClick={() => setEditing(r)}
            >
              <Edit3 />编辑
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-primary/10 hover:text-primary"
              onClick={() => setReviewing(r)}
            >
              <MessageSquareHeart />{r.partnerReviewedAt ? '查看评价' : '评价'}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="删除记录"
              className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              onClick={() => handleDeleteClick(r.id)}
            >
              <Trash2 />
            </Button>
          </div>
        </div>

        {r.partnerReviewedAt && (
          <div className="mt-3 rounded-xl border border-primary/20 bg-primary/[0.05] px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-primary">
              <span className="inline-flex items-center gap-1">
                <MessageSquareHeart className="h-3.5 w-3.5" />
                {r.partnerReviewer || 'TA'} 的评价
              </span>
              {r.partnerOverallScore != null && (
                <span className="inline-flex items-center gap-0.5 text-amber-500">
                  <Star className="h-3 w-3 fill-current" />
                  {r.partnerOverallScore}/10
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              {r.partnerDurationFeedback && <span>时长：{r.partnerDurationFeedback}</span>}
              {r.partnerPositionFeedback && <span>体位：{r.partnerPositionFeedback}</span>}
              {r.partnerPassionScore != null && <span>激情：{r.partnerPassionScore}/10</span>}
            </div>
            {r.partnerComment && (
              <p className="mt-1.5 text-xs italic leading-relaxed text-foreground/80 break-words whitespace-pre-line">
                “{formatTextWithLineBreaks(r.partnerComment)}”
              </p>
            )}
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="rounded-[2rem] border border-border/60 bg-card p-4 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/25 text-amber-600 dark:text-amber-400">
            <BookHeart className="h-5 w-5" />
          </span>
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold tracking-tight text-foreground sm:text-lg">
              历史记录
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
                {filteredRecords.length} 条
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">按日期筛选，回顾每一次心动</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-full sm:w-64">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="h-10 w-full justify-start gap-2 rounded-xl border border-border/70 bg-muted/30 px-3 text-left text-sm font-normal text-foreground transition-colors hover:border-border hover:bg-muted/50 hover:text-foreground"
                >
                  <CalendarDays className="text-muted-foreground" />
                  {dateRange?.from ? (
                    dateRange.to ? (
                      <span className="tabular-nums">
                        {format(dateRange.from, 'yyyy/MM/dd', { locale: zhCN })} - {format(dateRange.to, 'yyyy/MM/dd', { locale: zhCN })}
                      </span>
                    ) : (
                      <span className="tabular-nums">{format(dateRange.from, 'yyyy/MM/dd', { locale: zhCN })}</span>
                    )
                  ) : (
                    <span className="text-muted-foreground/70">选择日期范围</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto rounded-2xl border-border/60 bg-popover p-0 shadow-xl" align="start">
                <Calendar
                  initialFocus
                  mode="range"
                  defaultMonth={dateRange?.from}
                  selected={dateRange}
                  onSelect={setDateRange}
                  numberOfMonths={1}
                  locale={zhCN}
                  captionLayout="dropdown"
                  fromYear={2020}
                  toYear={new Date().getFullYear() + 10}
                />
              </PopoverContent>
            </Popover>
          </div>
          {dateRange?.from && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="清除日期筛选"
              className="h-10 w-10 shrink-0 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
              onClick={() => setDateRange(undefined)}
            >
              <X />
            </Button>
          )}
        </div>
      </div>

      <div className="max-h-[560px] overflow-y-auto pr-1">
        {filteredRecords.length > 0 ? (
          <ul className="space-y-2.5">
            {filteredRecords.map((r) => renderItem(r, r.id))}
          </ul>
        ) : (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground/70">
              <BookHeart className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-foreground">
              {dateRange?.from ? '没有找到匹配的记录' : '还没有历史记录'}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {dateRange?.from ? '试试调整或清除日期筛选' : '点击上方按钮记录第一个甜蜜时刻吧'}
            </p>
          </div>
        )}
      </div>

      <DoiReviewDialog
        record={reviewing}
        open={!!reviewing}
        onOpenChange={(v) => !v && setReviewing(null)}
        onSave={onSaveReview}
      />
      <EditDoiDialog
        record={editing}
        open={!!editing}
        onOpenChange={(v) => !v && setEditing(null)}
        onSave={onEdit}
      />

      <VideoPlayerDialog
        open={videoDialogOpen}
        onOpenChange={setVideoDialogOpen}
        videos={currentVideoUrls}
        title={currentVideoTitle}
      />

      <ImagePreviewDialog
        open={!!imagePreview}
        onOpenChange={(v) => !v && setImagePreview(null)}
        images={imagePreview?.images || []}
        initialIndex={imagePreview?.index ?? 0}
        title={imagePreview?.title}
      />

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="rounded-2xl border-2 border-destructive/30">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-destructive" />
              确认删除记录？
            </AlertDialogTitle>
            <AlertDialogDescription>
              此操作将永久删除这条记录，且无法恢复。您确定要继续吗？
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive hover:bg-destructive/90"
            >
              确定删除
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
};

export default DoiHistory;
