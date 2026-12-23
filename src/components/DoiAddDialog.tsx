import { useEffect, useState, type ReactNode } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  BellRing,
  CalendarDays,
  Check,
  Clock3,
  Flame,
  Heart,
  ImagePlus,
  Loader2,
  LocateFixed,
  MapPin,
  NotebookPen,
  Plus,
  Sparkles,
  Target,
  Timer,
  Video,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { NewDoiRecord } from '@/hooks/useDoiRecords';
import { useGeolocation, type GeoPosition } from '@/hooks/useGeolocation';
import LocationField from './LocationField';
import PositionMultiSelect from './PositionMultiSelect';
import VideoUpload from './VideoUpload';
import DoiImageUpload from './DoiImageUpload';
import { cn, EJACULATION_METHODS, SCENES } from '@/lib/utils';
import { getScenePresetLocation } from '@/lib/location';
import { barkApi } from '@/lib/barkApi';

const PUSH_TARGETS: Record<string, string> = {
  'zxx': 'XpwbpgBSezBmKajzcGaDG6',
  '小菲': '7eBD3zF6E66Wqq7cCEjTBA'
};

interface Props {
  onAdd: (r: NewDoiRecord, onProgress?: (progress: number) => void) => Promise<boolean>;
}

const todayStr = () => new Date().toISOString().slice(0, 10);
const nowTime = () => new Date().toTimeString().slice(0, 5);

const fieldClass =
  'h-11 rounded-xl border border-border/70 bg-muted/30 px-3.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 hover:border-border focus-visible:border-primary/60 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-primary/15 focus-visible:ring-offset-0';

const selectTriggerClass =
  'h-11 rounded-xl border border-border/70 bg-muted/30 px-3.5 text-sm transition-colors hover:border-border focus:border-primary/60 focus:ring-2 focus:ring-primary/15 focus:ring-offset-0 data-[placeholder]:text-muted-foreground/70';

const FieldLabel = ({
  icon: Icon,
  htmlFor,
  children,
}: {
  icon: LucideIcon;
  htmlFor?: string;
  children: ReactNode;
}) => (
  <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
    <Icon className="h-3.5 w-3.5 text-primary/70" />
    <span>{children}</span>
  </label>
);

const getPassionLabel = (score: number) => {
  if (score <= 2) return '温柔一刻';
  if (score <= 4) return '渐入佳境';
  if (score <= 6) return '甜蜜升温';
  if (score <= 8) return '热烈缠绵';
  return '刻骨铭心';
};

const ToggleTile = ({
  active,
  onClick,
  emoji,
  label,
  tone = 'primary',
}: {
  active: boolean;
  onClick: () => void;
  emoji: string;
  label: string;
  tone?: 'primary' | 'secondary';
}) => {
  const isPrimary = tone === 'primary';
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'flex items-center gap-2.5 rounded-2xl border p-3 text-left transition-all active:scale-[0.98]',
        active
          ? isPrimary
            ? 'border-primary/60 bg-primary/10 shadow-sm shadow-primary/10'
            : 'border-secondary/60 bg-secondary/10 shadow-sm shadow-secondary/10'
          : 'border-border/70 bg-muted/20 hover:border-primary/30 hover:bg-muted/40',
      )}
    >
      <span
        className={cn(
          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base transition-colors',
          active
            ? isPrimary
              ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25'
              : 'bg-secondary text-secondary-foreground shadow-sm shadow-secondary/25'
            : 'bg-background',
        )}
      >
        {emoji}
      </span>
      <span className={cn('min-w-0 flex-1 truncate text-sm font-medium', active ? (isPrimary ? 'text-primary' : 'text-secondary') : 'text-foreground/80')}>
        {label}
      </span>
      <span
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
          active
            ? isPrimary
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-secondary bg-secondary text-secondary-foreground'
            : 'border-border bg-background',
        )}
      >
        {active && <Check className="h-3 w-3" strokeWidth={3} />}
      </span>
    </button>
  );
};

const DoiAddDialog = ({ onAdd }: Props) => {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState(nowTime());
  const [duration, setDuration] = useState(30);
  const [customDuration, setCustomDuration] = useState('30');
  const [positions, setPositions] = useState<string[]>(['传教士']);
  const [passion, setPassion] = useState(8);
  const [notes, setNotes] = useState('');
  const [scene, setScene] = useState('');
  const [femaleOrgasm, setFemaleOrgasm] = useState(false);
  const [oralSex, setOralSex] = useState(false);
  const [oralExplosion, setOralExplosion] = useState(false);
  const [ejaculationMethod, setEjaculationMethod] = useState('');
  const [videoFiles, setVideoFiles] = useState<File[]>([]);
  const [images, setImages] = useState<string[]>([]);
  const [imagesProcessing, setImagesProcessing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [pushTargets, setPushTargets] = useState<string[]>([]);
  const [manualPosition, setManualPosition] = useState<GeoPosition | null>(null);
  const {
    status: geoStatus,
    position: geoPosition,
    errorMessage: geoError,
    locate,
    reset: resetGeo,
  } = useGeolocation();

  const scenePreset = getScenePresetLocation(scene);
  const activePosition = manualPosition ?? scenePreset ?? geoPosition;
  const presetActive = !!scenePreset && !manualPosition;
  const fieldStatus = presetActive
    ? 'success'
    : geoStatus === 'locating'
      ? 'locating'
      : geoStatus === 'error' && manualPosition
        ? 'success'
        : geoStatus;

  useEffect(() => {
    setManualPosition(null);
    if (open) {
      locate();
    } else {
      resetGeo();
    }
  }, [open, locate, resetGeo]);

  useEffect(() => {
    if (geoStatus === 'success' && geoPosition) {
      setManualPosition(null);
    }
  }, [geoStatus, geoPosition]);

  const handleManualSelect = (position: GeoPosition) => {
    resetGeo();
    setManualPosition(position);
  };

  const handleSceneChange = (nextScene: string) => {
    setScene(nextScene);
    if (getScenePresetLocation(nextScene)) {
      setManualPosition(null);
    }
  };

  const handleDurationChange = (value: number[]) => {
    setDuration(value[0]);
    setCustomDuration(value[0].toString());
  };

  const handleCustomDurationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setCustomDuration(val);
    const num = parseInt(val);
    if (!isNaN(num) && num >= 1 && num <= 180) {
      setDuration(num);
    }
  };

  const reset = () => {
    setDate(todayStr());
    setTime(nowTime());
    setDuration(30);
    setCustomDuration('30');
    setPositions(['传教士']);
    setPassion(8);
    setNotes('');
    setScene('');
    setFemaleOrgasm(false);
    setOralSex(false);
    setOralExplosion(false);
    setEjaculationMethod('');
    setVideoFiles([]);
    setImages([]);
    setImagesProcessing(false);
    setUploading(false);
    setUploadProgress(0);
    setPushTargets([]);
    setManualPosition(null);
  };

  const sendPush = async (targets: string[]) => {
    if (targets.length === 0) return;
    const deviceKeys = targets.map(t => PUSH_TARGETS[t]).filter(Boolean);
    try {
      const result = await barkApi.push({
        title: '💕 甜蜜小通知来啦 ~',
        body: '主人刚刚偷偷记录了一个甜蜜时刻，快去看看并留下你的小爪印吧！😘',
        level: 'active',
        sound: 'multiwayinvitation',
        icon: import.meta.env.VITE_BARK_ICON_URL || 'https://picsum.photos/id/237/400/300',
        group: 'doi记录',
        url: import.meta.env.VITE_API_BASE_URL?.replace('/api', '') || 'http://cheerout.cn:40001',
        device_keys: deviceKeys,
      });
      if (result) {
        toast.success(`已向 ${targets.join(', ')} 发送提醒 💕`);
      } else {
        toast.error('推送请求未能成功发送');
      }
    } catch (err) {
      console.error('Bark推送网络错误:', err);
      toast.error('网络问题导致推送无法发送');
    }
  };

  const submit = async () => {
    const recordData: NewDoiRecord = {
      date,
      time,
      durationMinutes: duration,
      position: positions.join('、') || undefined,
      passionScore: passion,
      notes: notes.trim() || undefined,
      scene: scene || undefined,
      locationName: activePosition?.locationName || undefined,
      latitude: activePosition?.latitude,
      longitude: activePosition?.longitude,
      femaleOrgasm,
      oralSex,
      oralExplosion,
      ejaculationMethod: ejaculationMethod || undefined,
      videoFiles: videoFiles.length > 0 ? videoFiles : undefined,
      images: images.length > 0 ? images : undefined,
    };

    setUploading(true);
    setUploadProgress(0);

    try {
      const ok = await onAdd(recordData, (progress) => {
        setUploadProgress(progress);
      });

      if (ok) {
        toast.success('你的美好时刻已被记录下来 💕');
        await sendPush(pushTargets);
        reset();
        setOpen(false);
      } else {
        toast.error('请稍后再试');
      }
    } catch {
      toast.error('上传过程中出现错误');
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 500);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="lg"
          className="group h-12 rounded-full bg-gradient-to-r from-primary to-[hsl(350,75%,60%)] px-7 font-semibold text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-primary/35 active:scale-95"
        >
          <Plus className="mr-1 h-5 w-5 transition-transform duration-300 group-hover:rotate-90" />
          新增打卡
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-xl flex-col gap-0 overflow-hidden rounded-3xl border border-border/60 bg-card p-0 shadow-2xl shadow-primary/10 sm:rounded-[2rem] [&>button]:right-4 [&>button]:top-4 [&>button]:flex [&>button]:h-8 [&>button]:w-8 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:bg-background/70 [&>button]:text-muted-foreground [&>button]:opacity-100 [&>button]:backdrop-blur [&>button]:transition-colors [&>button]:hover:bg-muted [&>button]:hover:text-foreground">
        <div className="relative shrink-0 overflow-hidden border-b border-border/50 bg-gradient-to-br from-primary/10 via-card to-secondary/10 px-6 py-5 sm:px-8 sm:py-6">
          <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-primary/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-14 -left-8 h-32 w-32 rounded-full bg-secondary/10 blur-2xl" />
          <div className="relative flex items-center gap-3.5 pr-8">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-lg shadow-primary/25">
              <Heart className="h-5 w-5 fill-current" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-lg font-bold leading-tight tracking-tight text-foreground sm:text-xl">
                新增 DOI 记录
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs text-muted-foreground">
                记录今天的小心动，把甜蜜留在这里 🍓
              </DialogDescription>
            </div>
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel icon={CalendarDays} htmlFor="doi-date">日期</FieldLabel>
              <Input
                id="doi-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <FieldLabel icon={Clock3} htmlFor="doi-time">时间</FieldLabel>
              <Input
                id="doi-time"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <FieldLabel icon={MapPin}>场景</FieldLabel>
              <Select value={scene} onValueChange={handleSceneChange}>
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue placeholder="请选择场景" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border/60 shadow-xl">
                  {SCENES.map((s) => (
                    <SelectItem key={s} value={s} className="rounded-lg py-2 focus:bg-primary/10 focus:text-primary">
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <FieldLabel icon={Target}>结束方式</FieldLabel>
              <Select value={ejaculationMethod} onValueChange={setEjaculationMethod}>
                <SelectTrigger className={selectTriggerClass}>
                  <SelectValue placeholder="请选择结束方式" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-border/60 shadow-xl">
                  {EJACULATION_METHODS.map((method) => (
                    <SelectItem key={method} value={method} className="rounded-lg py-2 focus:bg-primary/10 focus:text-primary">
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <FieldLabel icon={LocateFixed}>当前位置</FieldLabel>
            <LocationField
              status={fieldStatus}
              locationName={activePosition?.locationName}
              latitude={activePosition?.latitude}
              longitude={activePosition?.longitude}
              errorMessage={geoError}
              onLocate={locate}
              onManualSelect={handleManualSelect}
              manualSelected={!!manualPosition}
              locateDisabled={presetActive}
              locateLabel="场景自动填充"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-secondary/25 bg-gradient-to-br from-secondary/[0.08] to-secondary/[0.03] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-secondary/15 text-secondary">
                    <Timer className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-sm font-semibold text-foreground">时长</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Input
                    id="doi-duration"
                    type="number"
                    min={1}
                    max={180}
                    value={customDuration}
                    onChange={handleCustomDurationChange}
                    aria-label="时长（分钟）"
                    inputMode="numeric"
                    className="h-8 w-16 rounded-lg border-secondary/30 bg-background/80 px-2 text-center text-sm font-bold tabular-nums text-secondary [appearance:textfield] focus-visible:border-secondary focus-visible:ring-2 focus-visible:ring-secondary/20 focus-visible:ring-offset-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <span className="text-xs text-muted-foreground">分钟</span>
                </div>
              </div>
              <Slider
                value={[duration]}
                min={1}
                max={180}
                step={1}
                onValueChange={handleDurationChange}
                className="mt-4 [&>span:first-child]:h-1.5 [&>span:first-child]:bg-secondary/15 [&>span:first-child>span]:bg-gradient-to-r [&>span:first-child>span]:from-secondary [&>span:first-child>span]:to-emerald-400 [&>span[role=slider]]:h-4 [&>span[role=slider]]:w-4 [&>span[role=slider]]:border-secondary [&>span[role=slider]]:shadow-md"
              />
              <p className="mt-3 text-[11px] text-muted-foreground">拖动滑块或直接输入 1–180 分钟</p>
            </div>

            <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.08] to-primary/[0.03] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/15 text-primary">
                    <Flame className="h-3.5 w-3.5" />
                  </span>
                  <span className="text-sm font-semibold text-foreground">激情评分</span>
                </div>
                <div className="flex items-baseline gap-0.5 text-primary">
                  <span className="text-xl font-bold tabular-nums">{passion}</span>
                  <span className="text-[11px] font-medium opacity-70">/10</span>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                {Array.from({ length: 10 }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPassion(i + 1)}
                    aria-label={`激情评分 ${i + 1} 分`}
                    className="rounded-md p-0.5 transition-transform hover:scale-125 active:scale-95"
                  >
                    <Heart
                      className={cn(
                        'h-4 w-4 transition-colors sm:h-[18px] sm:w-[18px]',
                        i < passion ? 'fill-primary text-primary' : 'fill-transparent text-primary/25',
                      )}
                    />
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">{getPassionLabel(passion)}</p>
            </div>
          </div>

          <div>
            <FieldLabel icon={Sparkles}>
              体位 <span className="font-normal text-muted-foreground/70">· 可多选</span>
            </FieldLabel>
            <PositionMultiSelect values={positions} onChange={setPositions} placeholder="选择体位（可多选）" />
          </div>

          <div>
            <FieldLabel icon={Heart}>甜蜜标记</FieldLabel>
            <div className="grid grid-cols-2 gap-2.5">
              <ToggleTile
                active={femaleOrgasm}
                onClick={() => setFemaleOrgasm((v) => !v)}
                emoji="🌸"
                label="小菲Climax"
                tone="primary"
              />
              <ToggleTile
                active={oralSex}
                onClick={() => setOralSex((v) => !v)}
                emoji="💋"
                label="Blowjob"
                tone="secondary"
              />
            </div>
            {oralSex && (
              <button
                type="button"
                onClick={() => setOralExplosion((v) => !v)}
                aria-pressed={oralExplosion}
                className={cn(
                  'animate-fade-in mt-2.5 flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition-all active:scale-[0.99]',
                  oralExplosion
                    ? 'border-primary/60 bg-primary/10 shadow-sm shadow-primary/10'
                    : 'border-border/70 bg-muted/20 hover:border-primary/30 hover:bg-muted/40',
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-base transition-colors',
                    oralExplosion ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25' : 'bg-background',
                  )}
                >
                  💦
                </span>
                <span className={cn('flex-1 text-sm font-medium', oralExplosion ? 'text-primary' : 'text-foreground/80')}>
                  口爆
                </span>
                <span
                  className={cn(
                    'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
                    oralExplosion ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background',
                  )}
                >
                  {oralExplosion && <Check className="h-3 w-3" strokeWidth={3} />}
                </span>
              </button>
            )}
          </div>

          <div>
            <FieldLabel icon={ImagePlus}>图片记录</FieldLabel>
            <DoiImageUpload
              images={images}
              onChange={setImages}
              disabled={uploading}
              onProcessingChange={setImagesProcessing}
            />
          </div>

          <div>
            <FieldLabel icon={Video}>视频记录</FieldLabel>
            <VideoUpload
              newFiles={videoFiles}
              onNewFilesChange={setVideoFiles}
              uploading={uploading}
              uploadProgress={uploadProgress}
            />
          </div>

          <div>
            <FieldLabel icon={NotebookPen} htmlFor="doi-notes">备注</FieldLabel>
            <Textarea
              id="doi-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="写点今晚的小心情…"
              maxLength={500}
              className={cn(fieldClass, 'h-auto min-h-[96px] resize-none rounded-2xl py-3 leading-relaxed')}
            />
            <div className="mt-1 text-right text-[11px] tabular-nums text-muted-foreground/70">
              {notes.length}/500
            </div>
          </div>

          <div className="rounded-2xl border border-border/70 bg-muted/20 p-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent/25 text-amber-600 dark:text-amber-400">
                <BellRing className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium leading-tight text-foreground">保存后发送提醒</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">可选 · 通过 Bark 推送到对方设备</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {Object.keys(PUSH_TARGETS).map((target) => {
                const active = pushTargets.includes(target);
                return (
                  <button
                    key={target}
                    type="button"
                    onClick={() =>
                      setPushTargets((prev) =>
                        prev.includes(target) ? prev.filter((t) => t !== target) : [...prev, target],
                      )
                    }
                    aria-pressed={active}
                    className={cn(
                      'flex h-10 items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-all active:scale-[0.98]',
                      active
                        ? 'border-primary bg-primary/10 text-primary shadow-sm shadow-primary/10'
                        : 'border-border/70 bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold',
                        active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
                      )}
                    >
                      {target.slice(0, 1).toUpperCase()}
                    </span>
                    {target}
                    {active && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="relative shrink-0 border-t border-border/60 bg-card/95 px-5 py-4 sm:px-8">
          {uploading && (
            <div className="absolute -top-px left-0 right-0 h-[3px] overflow-hidden bg-primary/10">
              <div
                className="h-full bg-gradient-to-r from-primary to-accent transition-all duration-300 ease-out"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          )}
          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={uploading || imagesProcessing}
              className="h-11 flex-1 rounded-xl border-border/70 bg-background font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:scale-[0.98]"
            >
              取消
            </Button>
            <Button
              type="button"
              onClick={submit}
              disabled={uploading || imagesProcessing}
              className="h-11 flex-[1.8] gap-2 rounded-xl bg-gradient-to-r from-primary to-[hsl(350,75%,62%)] font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:brightness-105 hover:shadow-xl hover:shadow-primary/30 active:scale-[0.98] disabled:opacity-70"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  上传中 {uploadProgress}%
                </>
              ) : imagesProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  图片处理中…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  保存这一刻
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default DoiAddDialog;
