import { useState, useRef, useEffect } from 'react';
import { Upload, Video, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

const MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024; // 5GB

interface VideoUploadProps {
  onVideoSelect: (file: File | null) => void;
  currentVideoUrl?: string;
  onRemoveCurrentVideo?: () => void;
  uploading?: boolean;
  uploadProgress?: number;
}

const VideoUpload = ({
  onVideoSelect,
  currentVideoUrl,
  onRemoveCurrentVideo,
  uploading = false,
  uploadProgress = 0,
}: VideoUploadProps) => {
  const [dragActive, setDragActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    if (!file.type.startsWith('video/')) {
      toast.error('请选择视频文件');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast.error('视频文件不能超过5GB');
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
    setFileName(file.name);
    onVideoSelect(file);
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
    handleFiles(e.dataTransfer.files);
  };

  const removeVideo = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setFileName('');
    if (fileInputRef.current) fileInputRef.current.value = '';
    onVideoSelect(null);
    onRemoveCurrentVideo?.();
  };

  const triggerFileSelect = () => fileInputRef.current?.click();

  const displayUrl = previewUrl || currentVideoUrl;

  return (
    <div className="space-y-2.5">
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => handleFiles(e.target.files)}
        accept="video/*"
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
              {uploading ? '请稍候，上传完成后会自动保存' : '支持 MP4 / MOV / AVI 等格式 · 最大 5GB'}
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

      {displayUrl && !uploading && (
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-background">
          <div className="flex items-center justify-between gap-2 border-b border-border/50 px-3.5 py-2.5">
            <p className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
              <Video className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span className="truncate">{fileName || '当前视频'}</span>
            </p>
            <button
              type="button"
              onClick={removeVideo}
              className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-destructive transition-colors hover:bg-destructive/10"
            >
              <X className="h-3.5 w-3.5" />
              移除
            </button>
          </div>
          <div className="flex aspect-video items-center justify-center bg-black">
            <video src={displayUrl} controls className="h-full w-full object-contain" />
          </div>
        </div>
      )}
    </div>
  );
};

export default VideoUpload;
