import { useRef, useState } from 'react';
import { ImagePlus, Images, Loader2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import ImagePreviewDialog from './ImagePreviewDialog';
import { cn } from '@/lib/utils';
import {
  compressImageToDataUrl,
  MAX_DOI_IMAGES,
  MAX_IMAGE_FILE_SIZE_MB,
} from '@/lib/image';

interface DoiImageUploadProps {
  images: string[];
  onChange: (images: string[]) => void;
  disabled?: boolean;
  maxImages?: number;
  onProcessingChange?: (processing: boolean) => void;
}

const DoiImageUpload = ({
  images,
  onChange,
  disabled = false,
  maxImages = MAX_DOI_IMAGES,
  onProcessingChange,
}: DoiImageUploadProps) => {
  const [dragActive, setDragActive] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const remainingSlots = Math.max(0, maxImages - images.length);
  const busy = disabled || processing;

  const handleFiles = async (fileList: FileList | File[] | null) => {
    const incoming = Array.from(fileList || []);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (incoming.length === 0 || busy) return;

    if (remainingSlots <= 0) {
      toast.error(`最多上传 ${maxImages} 张图片`);
      return;
    }

    const seen = new Set<string>();
    const accepted: File[] = [];
    let invalidType = 0;
    let tooLarge = 0;
    let duplicated = 0;
    let overflow = 0;

    incoming.forEach((file) => {
      if (!file.type.startsWith('image/')) {
        invalidType += 1;
        return;
      }
      if (file.size > MAX_IMAGE_FILE_SIZE_MB * 1024 * 1024) {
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

    if (invalidType > 0) toast.error(`${invalidType} 个文件不是图片，已忽略`);
    if (tooLarge > 0) toast.error(`${tooLarge} 张图片超过 ${MAX_IMAGE_FILE_SIZE_MB}MB，已忽略`);
    if (duplicated > 0) toast.error(`已跳过 ${duplicated} 张重复选择的图片`);
    if (overflow > 0) toast.error(`最多上传 ${maxImages} 张图片，已忽略多余文件`);

    if (accepted.length === 0) return;

    setProcessing(true);
    onProcessingChange?.(true);
    try {
      const existing = new Set(images);
      const converted: string[] = [];
      let failed = 0;
      let sameAsExisting = 0;

      for (const file of accepted) {
        try {
          const dataUrl = await compressImageToDataUrl(file);
          if (existing.has(dataUrl)) {
            sameAsExisting += 1;
            continue;
          }
          existing.add(dataUrl);
          converted.push(dataUrl);
        } catch {
          failed += 1;
        }
      }

      if (failed > 0) toast.error(`${failed} 张图片无法读取，可能是不支持的图片格式`);
      if (sameAsExisting > 0) toast.error(`已跳过 ${sameAsExisting} 张与已有图片相同的内容`);
      if (converted.length > 0) {
        onChange([...images, ...converted]);
      }
    } finally {
      setProcessing(false);
      onProcessingChange?.(false);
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
    if (busy) return;
    void handleFiles(e.dataTransfer.files);
  };

  const triggerFileSelect = () => {
    if (busy) return;
    if (remainingSlots <= 0) {
      toast.error(`最多上传 ${maxImages} 张图片`);
      return;
    }
    fileInputRef.current?.click();
  };

  const removeImage = (index: number) => {
    if (busy) return;
    setPreviewIndex(null);
    onChange(images.filter((_, i) => i !== index));
  };

  return (
    <div className="space-y-2.5">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => void handleFiles(e.target.files)}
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
          busy && 'opacity-70',
        )}
      >
        <button
          type="button"
          onClick={triggerFileSelect}
          disabled={busy}
          className="flex w-full items-center gap-3 rounded-2xl p-3.5 text-left disabled:cursor-not-allowed"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            {processing ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium text-foreground">
              {processing ? (
                '正在处理图片…'
              ) : (
                <>
                  点击<span className="text-primary">选择图片</span>，或拖拽到此处
                </>
              )}
            </span>
            <span className="mt-0.5 block text-[11px] text-muted-foreground">
              {processing
                ? '图片将自动压缩并转为 base64 保存'
                : `支持多选 · 自动压缩 · 最多 ${maxImages} 张 · 单张最大 ${MAX_IMAGE_FILE_SIZE_MB}MB`}
            </span>
          </span>
          {!busy && (
            <span className="hidden shrink-0 items-center gap-1.5 rounded-xl border border-border/70 bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground sm:inline-flex">
              <Upload className="h-3.5 w-3.5" />
              选择图片
            </span>
          )}
        </button>
      </div>

      {images.length > 0 && (
        <div className="flex items-center justify-between px-1 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Images className="h-3 w-3" />
            共 {images.length} 张图片
          </span>
          <span className="tabular-nums">还可添加 {remainingSlots} 张</span>
        </div>
      )}

      {images.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {images.map((src, index) => (
            <div
              key={`${index}-${src.slice(-24)}`}
              className="group relative aspect-square overflow-hidden rounded-xl border border-border/60 bg-muted/20"
            >
              <button
                type="button"
                onClick={() => setPreviewIndex(index)}
                aria-label={`预览第 ${index + 1} 张图片`}
                className="block h-full w-full"
              >
                <img
                  src={src}
                  alt={`已选图片 ${index + 1}`}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
              </button>
              <span className="pointer-events-none absolute left-1.5 top-1.5 flex h-5 min-w-5 items-center justify-center rounded-md bg-black/55 px-1 text-[10px] font-bold tabular-nums text-white backdrop-blur-sm">
                {index + 1}
              </span>
              {!busy && (
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  aria-label={`移除图片 ${index + 1}`}
                  className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-black/55 text-white backdrop-blur-sm transition-colors hover:bg-destructive hover:text-destructive-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <ImagePreviewDialog
        open={previewIndex !== null}
        onOpenChange={(next) => !next && setPreviewIndex(null)}
        images={images}
        initialIndex={previewIndex ?? 0}
        title="记录图片预览"
      />
    </div>
  );
};

export default DoiImageUpload;
