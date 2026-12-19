import { useState, useRef, useEffect, useMemo } from 'react';
import { Upload, Video, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5GB
const DEFAULT_MAX_FILES = 10;

interface VideoUploadProps {
  newFiles: File[];
  onNewFilesChange: (files: File[]) => void;
  existingUrls?: string[];
  onRemoveExistingUrl?: (url: string) => void;
  uploading?: boolean;
  uploadProgress?: number;
  maxFiles?: number;
}

const formatFileSize = (bytes: number) => {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
};

const getDisplayName = (url: string) => {
  try {
    const name = url.split('/').pop()?.split('?')[0] || url;
    return decodeURIComponent(name);
  } catch {
    return url;
  }
};

const VideoUpload = ({
  newFiles,
  onNewFilesChange,
  existingUrls = [],
  onRemoveExistingUrl,
  uploading = false,
  uploadProgress = 0,
  maxFiles = DEFAULT_MAX_FILES,
}: VideoUploadProps) => {
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const previews = useMemo(
    () => newFiles.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [newFiles],
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const totalCount = existingUrls.length + newFiles.length;
  const remainingSlots = Math.max(0, maxFiles - totalCount);

  const handleFiles = (files: FileList | File[] | null) => {
    const incoming = Array.from(files || []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (incoming.length === 0) return;

    if (remainingSlots <= 0) {
      toast.error(`最多上传 ${maxFiles} 个视频`);
      return;
    }

    const seen = new Set(newFiles.map((f) => `${f.name}-${f.size}-${f.lastModified}`));
    const accepted: File[] = [];
    let invalidType = 0;
    let tooLarge = 0;
    let duplicated = 0;
    let overflow = 0;

    incoming.forEach((file) => {
      if (!file.type.startsWith('video/')) {
        invalidType += 1;
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        tooLarge += 1;
        return;
      }
      const key = `${file.name}-${file.size}-${file.lastModified}`;
      if (seen.has(key)) {
        duplicated += 1;
        return;
      }
      if (accepted.length >= remainingSlots) {
        overflow += 1;
        return;
      }
      seen.add(key);
      accepted.push(file);
    });

    if (invalidType > 0) toast.error(`${invalidType} 个文件不是视频，已忽略`);
    if (tooLarge > 0) toast.error(`${tooLarge} 个视频超过 5GB，已忽略`);
    if (duplicated > 0) toast.error(`已跳过 ${duplicated} 个重复视频`);
    if (overflow > 0) toast.error(`最多上传 ${maxFiles} 个视频，已忽略多余文件`);

    if (accepted.length > 0) {
      onNewFilesChange([...newFiles, ...accepted]);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (uploading) return;
    handleFiles(e.dataTransfer.files);
  };

  const triggerFileSelect = () => {
    if (totalCount >= maxFiles) {
      toast.error(`最多上传 ${maxFiles} 个视频`);
      return;
    }
    fileInputRef.current?.click();
  };

  const removeNewFile = (index: number) => {
    onNewFilesChange(newFiles.filter((_, i) => i !== index));
  };

  const removeExistingUrl = (url: string) => {
    onRemoveExistingUrl?.(url);
  };

  return (
    <div className="space-y-2.5">
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => handleFiles(e.target.files)}
        accept="video/*"
        multiple
        className="hidden"
      />
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        className={cn(
          'rounded-2xl border border-dashed transition-colors',
          dragActive
            ? 'border-primary bg-primary/10'
            : 'border-border/70 bg-muted/20 hover:border-primary/40 hover:bg-primary/[0.04]',
        )}
      >
        <button
          type="button"
          onClick={triggerFileSelect}
          disabled={uploading}
          className="flex w-full items-center gap-3 rounded-2xl p-3.5 text-left disabled:cursor-not-allowed"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-foreground">
              {uploading ? (
                `正在上传视频… ${uploadProgress}%`
              ) : (
                <>
                  点击<span className="text-primary">选择视频</span>，或拖拽到此处
                </>
              )}
            </span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              {uploading
                ? '请稍候，上传完成后会自动保存'
                : `支持多选 · MP4 / MOV / AVI 等格式 · 最多 ${maxFiles} 条 · 单个最大 5GB`}
            </span>
            {uploading && (
              <span className="mt-2 block h-1.5 w-full overflow-hidden rounded-full bg-primary/15">
                <span
                  className="block h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-300 ease-out"
                  style={{ width: `${uploadProgress}%` }}
                />
              </span>
            )}
          </span>
          {!uploading && (
            <span className="hidden shrink-0 items-center gap-1.5 rounded-xl border border-border/70 bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground sm:inline-flex">
              <Video className="h-3.5 w-3.5" />
              选择文件
            </span>
          )}
        </button>
      </div>

      {totalCount > 0 && !uploading && (
        <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
          <span>共 {totalCount} 条视频</span>
          <span className="tabular-nums">还可添加 {remainingSlots} 条</span>
        </div>
      )}

      {totalCount > 0 && !uploading && (
        <div className={cn('grid gap-2.5', totalCount > 1 && 'sm:grid-cols-2')}>
          {existingUrls.map((url, index) => (
            <div key={`existing-${url}`} className="overflow-hidden rounded-2xl border border-border/60 bg-background">
              <div className="flex items-center justify-between gap-2 border-b border-border/50 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-[11px] font-bold text-primary">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground" title={getDisplayName(url)}>
                      {getDisplayName(url)}
                    </p>
                    <p className="text-[10px] text-muted-foreground">已保存</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeExistingUrl(url)}
                  aria-label={`移除视频 ${index + 1}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex aspect-video items-center justify-center bg-black">
                <video src={url} controls preload="metadata" className="h-full w-full object-contain" />
              </div>
            </div>
          ))}

          {previews.map(({ file, url }, index) => (
            <div key={`new-${file.name}-${file.size}-${file.lastModified}`} className="overflow-hidden rounded-2xl border border-primary/30 bg-background">
              <div className="flex items-center justify-between gap-2 border-b border-border/50 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-primary text-[11px] font-bold text-primary-foreground">
                    {existingUrls.length + index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground" title={file.name}>
                      {file.name}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {formatFileSize(file.size)} · 待上传
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => removeNewFile(index)}
                  aria-label={`移除视频 ${existingUrls.length + index + 1}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex aspect-video items-center justify-center bg-black">
                <video src={url} controls className="h-full w-full object-contain" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default VideoUpload;
