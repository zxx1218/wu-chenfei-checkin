import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Images } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

interface ImagePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  images: string[];
  initialIndex?: number;
  title?: string;
}

const navButtonClass =
  'absolute top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur-sm transition-all hover:bg-black/70 active:scale-95';

const ImagePreviewDialog = ({
  open,
  onOpenChange,
  images,
  initialIndex = 0,
  title = '图片预览',
}: ImagePreviewDialogProps) => {
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    if (!open) return;
    const maxIndex = Math.max(images.length - 1, 0);
    setIndex(Math.min(Math.max(initialIndex, 0), maxIndex));
  }, [open, initialIndex, images.length]);

  useEffect(() => {
    if (!open || images.length <= 1) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') {
        setIndex((prev) => (prev - 1 + images.length) % images.length);
      } else if (event.key === 'ArrowRight') {
        setIndex((prev) => (prev + 1) % images.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, images.length]);

  const safeIndex = Math.min(index, Math.max(images.length - 1, 0));
  const activeImage = images[safeIndex];

  if (!activeImage) return null;

  const goPrev = () => setIndex((prev) => (prev - 1 + images.length) % images.length);
  const goNext = () => setIndex((prev) => (prev + 1) % images.length);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-4xl flex-col gap-0 overflow-hidden rounded-3xl border border-border/60 bg-card p-0 shadow-2xl shadow-primary/10 sm:w-full sm:rounded-[2rem] [&>button]:right-4 [&>button]:top-4 [&>button]:z-30 [&>button]:flex [&>button]:h-8 [&>button]:w-8 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:bg-background/80 [&>button]:text-muted-foreground [&>button]:opacity-100 [&>button]:backdrop-blur [&>button]:transition-colors [&>button]:hover:bg-muted [&>button]:hover:text-foreground">
        <div className="relative shrink-0 border-b border-border/50 bg-gradient-to-br from-primary/10 via-card to-secondary/10 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3 pr-8">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-lg shadow-primary/25">
              <Images className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-base font-bold leading-tight tracking-tight text-foreground sm:text-lg">
                {title}
              </DialogTitle>
              <DialogDescription className="mt-1 truncate text-xs text-muted-foreground">
                {images.length > 1
                  ? `共 ${images.length} 张图片 · 当前第 ${safeIndex + 1} 张`
                  : '图片已保存至记录中'}
              </DialogDescription>
            </div>
            {images.length > 1 && (
              <span className="hidden shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-primary sm:inline-flex">
                {safeIndex + 1} / {images.length}
              </span>
            )}
          </div>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center bg-black p-3 sm:p-4">
          <img
            key={activeImage}
            src={activeImage}
            alt={`${title} ${safeIndex + 1}`}
            className="max-h-[65dvh] w-auto max-w-full rounded-xl object-contain"
          />
          {images.length > 1 && (
            <>
              <button type="button" aria-label="上一张图片" onClick={goPrev} className={cn(navButtonClass, 'left-3')}>
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button type="button" aria-label="下一张图片" onClick={goNext} className={cn(navButtonClass, 'right-3')}>
                <ChevronRight className="h-5 w-5" />
              </button>
            </>
          )}
        </div>

        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto border-t border-border/50 bg-card px-3 py-2.5 sm:px-4">
            {images.map((src, i) => (
              <button
                key={`${i}-${src.slice(-24)}`}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`查看第 ${i + 1} 张图片`}
                aria-pressed={i === safeIndex}
                className={cn(
                  'relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 transition-all',
                  i === safeIndex
                    ? 'border-primary opacity-100 shadow-sm shadow-primary/20'
                    : 'border-transparent opacity-55 hover:opacity-100',
                )}
              >
                <img src={src} alt="" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default ImagePreviewDialog;
