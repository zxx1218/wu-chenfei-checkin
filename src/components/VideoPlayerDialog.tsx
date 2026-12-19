import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  ListVideo,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Video,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';

interface VideoPlayerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  videos: string[];
  title?: string;
}

type FullscreenElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void;
  msRequestFullscreen?: () => Promise<void> | void;
};

type FullscreenDocument = Document & {
  webkitFullscreenElement?: Element | null;
  mozFullScreenElement?: Element | null;
  msFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  msExitFullscreen?: () => Promise<void> | void;
};

const PLAYBACK_RATES = [1, 1.25, 1.5, 2, 3];
const glassButton =
  'inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95 disabled:pointer-events-none disabled:opacity-35';

export const VideoPlayerDialog: React.FC<VideoPlayerDialogProps> = ({
  open,
  onOpenChange,
  videos,
  title = '记录视频'
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPlayingRef = useRef(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const activeUrl = videos[activeIndex] || videos[0] || '';
  const showUi = !isPlaying || showControls;
  const safeProgress = Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0;

  const clearHideTimer = () => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const scheduleHide = () => {
    clearHideTimer();
    if (!isPlayingRef.current) return;
    hideTimerRef.current = setTimeout(() => {
      setShowControls(false);
      setSpeedMenuOpen(false);
    }, 2600);
  };

  const setPlayingState = (playing: boolean) => {
    isPlayingRef.current = playing;
    setIsPlaying(playing);
  };

  const handlePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.ended) {
      video.currentTime = 0;
      setCurrentTime(0);
      setProgress(0);
    }
    setHasError(false);
    video.play().then(() => {
      setPlayingState(true);
    }).catch((error) => {
      console.error('视频播放失败:', error);
    });
  };

  const handlePause = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    setPlayingState(false);
    setShowControls(true);
    setSpeedMenuOpen(false);
    clearHideTimer();
  };

  const handlePlayToggle = () => {
    if (isPlayingRef.current) {
      handlePause();
    } else {
      handlePlay();
    }
  };

  const handleReset = () => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = 0;
    setPlayingState(false);
    setCurrentTime(0);
    setProgress(0);
    setShowControls(true);
    setSpeedMenuOpen(false);
    clearHideTimer();
  };

  const handleLoadedData = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
      videoRef.current.playbackRate = playbackRate;
      setIsLoading(false);
      setHasError(false);
    }
  };

  const handleTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextTime = video.currentTime;
    setCurrentTime(nextTime);
    setProgress(video.duration > 0 ? (nextTime / video.duration) * 100 : 0);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(duration) || duration <= 0) return;
    const pct = parseFloat(e.target.value);
    const newTime = (pct / 100) * duration;
    video.currentTime = newTime;
    setCurrentTime(newTime);
    setProgress(pct);
  };

  const handlePlaybackRateChange = (rate: number) => {
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
    setPlaybackRate(rate);
    setSpeedMenuOpen(false);
  };

  const handleSelectVideo = (index: number) => {
    if (index === activeIndex || index < 0 || index >= videos.length) return;
    const video = videoRef.current;
    if (video) {
      video.pause();
      video.currentTime = 0;
    }
    clearHideTimer();
    setActiveIndex(index);
    setPlayingState(false);
    setIsLoading(true);
    setHasError(false);
    setProgress(0);
    setDuration(0);
    setCurrentTime(0);
    setShowControls(true);
    setSpeedMenuOpen(false);
  };

  const handleDownload = () => {
    if (!activeUrl) return;
    const a = document.createElement('a');
    a.href = activeUrl;
    const suffix = videos.length > 1 ? `-${activeIndex + 1}` : '';
    a.download = `doi-record${suffix}-${new Date().toISOString().slice(0, 19)}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const toggleFullscreen = () => {
    const el = containerRef.current as FullscreenElement | null;
    if (!el) return;

    if (!isFullscreen) {
      if (el.requestFullscreen) {
        el.requestFullscreen();
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      } else if (el.msRequestFullscreen) {
        el.msRequestFullscreen();
      }
      setIsFullscreen(true);
    } else {
      const doc = document as FullscreenDocument;
      if (doc.exitFullscreen) {
        doc.exitFullscreen();
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen();
      } else if (doc.msExitFullscreen) {
        doc.msExitFullscreen();
      }
      setIsFullscreen(false);
    }
  };

  const handleMouseMove = () => {
    if (isPlayingRef.current) {
      setShowControls(true);
      scheduleHide();
    } else {
      setShowControls(true);
    }
  };

  const handleStageClick = () => {
    if (!isPlayingRef.current) return;
    if (showControls) {
      clearHideTimer();
      setShowControls(false);
      setSpeedMenuOpen(false);
    } else {
      setShowControls(true);
      scheduleHide();
    }
  };

  const handleFullscreenChange = () => {
    const doc = document as FullscreenDocument;
    const fullscreenElement =
      doc.fullscreenElement ||
      doc.webkitFullscreenElement ||
      doc.mozFullScreenElement ||
      doc.msFullscreenElement;

    setIsFullscreen(!!fullscreenElement);
  };

  useEffect(() => {
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
      if (hideTimerRef.current) {
        clearTimeout(hideTimerRef.current);
      }
    };
  }, []);

  // 打开时从第一条视频开始
  useEffect(() => {
    if (open) {
      setActiveIndex(0);
      setShowControls(true);
      setSpeedMenuOpen(false);
    }
  }, [open, videos]);

  // 切换视频时重置播放状态
  useEffect(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    setIsLoading(!!activeUrl);
    setHasError(false);
    setProgress(0);
    setDuration(0);
    setCurrentTime(0);
    setSpeedMenuOpen(false);
  }, [activeUrl]);

  useEffect(() => {
    if (!open) {
      clearHideTimer();
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      }
      isPlayingRef.current = false;
      setIsPlaying(false);
      setIsLoading(!!activeUrl);
      setHasError(false);
      setProgress(0);
      setDuration(0);
      setCurrentTime(0);
      setShowControls(true);
      setSpeedMenuOpen(false);
      setActiveIndex(0);
    }
  }, [open, activeUrl]);

  const formatTime = (time: number) => {
    const safe = Number.isFinite(time) && time > 0 ? time : 0;
    const minutes = Math.floor(safe / 60);
    const seconds = Math.floor(safe % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-4xl flex-col gap-0 overflow-hidden rounded-3xl border border-border/60 bg-card p-0 shadow-2xl shadow-primary/10 sm:w-full sm:rounded-[2rem] [&>button]:right-4 [&>button]:top-4 [&>button]:z-30 [&>button]:flex [&>button]:h-8 [&>button]:w-8 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-full [&>button]:bg-background/70 [&>button]:text-muted-foreground [&>button]:opacity-100 [&>button]:backdrop-blur [&>button]:transition-colors [&>button]:hover:bg-muted [&>button]:hover:text-foreground [&>button]:focus:ring-0"
        onMouseMove={handleMouseMove}
      >
        <DialogHeader className="relative shrink-0 overflow-hidden border-b border-border/50 bg-gradient-to-br from-primary/10 via-card to-secondary/10 px-4 py-4 sm:px-6">
          <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-primary/10 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 left-1/4 h-24 w-24 rounded-full bg-secondary/10 blur-2xl" />
          <div className="relative flex items-center gap-3 pr-8">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-lg shadow-primary/25">
              <Video className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-base font-bold leading-tight tracking-tight text-foreground sm:text-lg">
                {title}
              </DialogTitle>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                {videos.length > 1
                  ? `共 ${videos.length} 条视频 · 当前播放第 ${activeIndex + 1} 条`
                  : '点击视频画面播放或暂停'}
              </p>
            </div>
            {videos.length > 1 && (
              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold tabular-nums text-primary sm:inline-flex">
                <Play className="h-3 w-3 fill-current" />
                {activeIndex + 1} / {videos.length}
              </span>
            )}
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <div
            ref={containerRef}
            className={cn(
              'relative isolate select-none overflow-hidden bg-black',
              isFullscreen
                ? 'h-screen w-screen rounded-none'
                : 'aspect-video rounded-2xl border border-border/60 shadow-sm',
            )}
            onMouseMove={handleMouseMove}
            onClick={handleStageClick}
          >
            {activeUrl ? (
              <>
                {isLoading && !hasError && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black">
                    <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-primary" />
                    <span className="text-xs text-white/60">视频加载中…</span>
                  </div>
                )}

                {hasError && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-black px-6 text-center">
                    <AlertCircle className="h-8 w-8 text-white/50" />
                    <p className="text-sm font-medium text-white/85">视频加载失败</p>
                    <p className="text-xs text-white/50">请检查网络连接，或切换到其他视频重试</p>
                  </div>
                )}

                <video
                  key={activeUrl}
                  ref={videoRef}
                  src={activeUrl}
                  playsInline
                  className="h-full w-full object-contain"
                  onPlay={() => {
                    setPlayingState(true);
                    setShowControls(true);
                    setSpeedMenuOpen(false);
                    scheduleHide();
                  }}
                  onPause={() => {
                    setPlayingState(false);
                    setShowControls(true);
                    setSpeedMenuOpen(false);
                    clearHideTimer();
                  }}
                  onLoadedData={handleLoadedData}
                  onError={() => {
                    setPlayingState(false);
                    setIsLoading(false);
                    setHasError(true);
                  }}
                  onTimeUpdate={handleTimeUpdate}
                  onEnded={() => {
                    setPlayingState(false);
                    setShowControls(true);
                    setSpeedMenuOpen(false);
                    clearHideTimer();
                  }}
                />

                {!isPlaying && !isLoading && !hasError && (
                  <button
                    type="button"
                    aria-label="播放视频"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePlay();
                    }}
                    className="absolute inset-0 z-10 flex items-center justify-center bg-gradient-to-t from-black/40 via-black/5 to-black/15"
                  >
                    <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white shadow-2xl backdrop-blur-md transition-all duration-200 hover:scale-105 hover:border-primary/60 hover:bg-primary/90">
                      <Play className="ml-1 h-7 w-7 fill-current" />
                    </span>
                  </button>
                )}

                {/* 底部控制层 */}
                <div
                  className={cn(
                    'pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-3 pb-3 pt-16 transition-opacity duration-300 sm:px-4 sm:pb-4',
                    showUi ? 'opacity-100' : 'opacity-0',
                  )}
                >
                  <div
                    className={cn('space-y-2', showUi ? 'pointer-events-auto' : 'pointer-events-none')}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* 进度条 */}
                    <div className="flex items-center gap-2.5 text-[11px] font-medium tabular-nums text-white/85 sm:gap-3 sm:text-xs">
                      <span className="w-9 shrink-0 text-right">{formatTime(currentTime)}</span>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="0.1"
                        value={safeProgress}
                        onChange={handleSeek}
                        aria-label="播放进度"
                        className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full outline-none [&::-moz-range-thumb]:h-3.5 [&::-moz-range-thumb]:w-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_0_0_3px_hsl(var(--primary)/0.35)]"
                        style={{
                          background: `linear-gradient(to right, hsl(var(--primary)) ${safeProgress}%, rgba(255,255,255,0.28) ${safeProgress}%)`,
                        }}
                      />
                      <span className="w-9 shrink-0">{formatTime(duration)}</span>
                    </div>

                    {/* 控制按钮 */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={handlePlayToggle}
                          aria-label={isPlaying ? '暂停' : '播放'}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-primary to-[hsl(350,75%,60%)] text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:brightness-105 active:scale-95"
                        >
                          {isPlaying ? (
                            <Pause className="h-[18px] w-[18px] fill-current" />
                          ) : (
                            <Play className="ml-0.5 h-[18px] w-[18px] fill-current" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={handleReset}
                          aria-label="从头播放"
                          title="从头播放"
                          className={glassButton}
                        >
                          <RotateCcw className="h-4 w-4" />
                        </button>

                        {videos.length > 1 && (
                          <>
                            <span className="mx-0.5 hidden h-5 w-px bg-white/15 sm:block" />
                            <button
                              type="button"
                              onClick={() => handleSelectVideo(activeIndex - 1)}
                              disabled={activeIndex <= 0}
                              aria-label="上一条视频"
                              title="上一条视频"
                              className={glassButton}
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSelectVideo(activeIndex + 1)}
                              disabled={activeIndex >= videos.length - 1}
                              aria-label="下一条视频"
                              title="下一条视频"
                              className={glassButton}
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </>
                        )}

                        {/* 倍速菜单 */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setSpeedMenuOpen((v) => !v)}
                            aria-haspopup="menu"
                            aria-expanded={speedMenuOpen}
                            aria-label="播放倍速"
                            className="inline-flex h-9 items-center gap-0.5 rounded-full border border-white/15 bg-white/10 px-2.5 text-xs font-semibold tabular-nums text-white backdrop-blur-md transition-all hover:bg-white/20 active:scale-95"
                          >
                            {playbackRate}x
                            <ChevronUp
                              className={cn(
                                'h-3.5 w-3.5 transition-transform',
                                speedMenuOpen && 'rotate-180',
                              )}
                            />
                          </button>
                          {speedMenuOpen && (
                            <div
                              role="menu"
                              className="absolute bottom-full left-0 z-30 mb-2 w-24 overflow-hidden rounded-xl border border-white/15 bg-black/85 p-1 shadow-2xl backdrop-blur-md"
                            >
                              {PLAYBACK_RATES.map((rate) => (
                                <button
                                  key={rate}
                                  type="button"
                                  role="menuitemradio"
                                  aria-checked={playbackRate === rate}
                                  onClick={() => handlePlaybackRateChange(rate)}
                                  className={cn(
                                    'flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors',
                                    playbackRate === rate
                                      ? 'bg-primary text-primary-foreground'
                                      : 'text-white/80 hover:bg-white/10 hover:text-white',
                                  )}
                                >
                                  {rate}x
                                  {playbackRate === rate && <Check className="h-3 w-3" />}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={handleDownload}
                          aria-label="下载视频"
                          title="下载视频"
                          className={glassButton}
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFullscreen();
                          }}
                          aria-label={isFullscreen ? '退出全屏' : '全屏'}
                          title={isFullscreen ? '退出全屏' : '全屏'}
                          className={glassButton}
                        >
                          {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-white/60">
                <Video className="h-8 w-8 text-white/30" />
                <span className="text-sm">暂无可播放的视频</span>
              </div>
            )}
          </div>

          {videos.length > 1 && (
            <div className="mt-3.5">
              <div className="mb-2 flex items-center justify-between px-1">
                <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                  <ListVideo className="h-3.5 w-3.5 text-primary" />
                  视频列表
                </p>
                <span className="text-[11px] text-muted-foreground">
                  共 {videos.length} 条 · 点击切换
                </span>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {videos.map((url, index) => {
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={`${url}-${index}`}
                      type="button"
                      onClick={() => handleSelectVideo(index)}
                      aria-pressed={isActive}
                      className={cn(
                        'inline-flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium transition-all active:scale-[0.97]',
                        isActive
                          ? 'border-transparent bg-gradient-to-r from-primary to-[hsl(350,75%,60%)] text-primary-foreground shadow-sm shadow-primary/25'
                          : 'border-border/70 bg-muted/30 text-muted-foreground hover:border-primary/40 hover:bg-primary/[0.06] hover:text-foreground',
                      )}
                    >
                      <span
                        className={cn(
                          'flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold tabular-nums',
                          isActive ? 'bg-white/25 text-primary-foreground' : 'bg-background text-foreground/70',
                        )}
                      >
                        {index + 1}
                      </span>
                      <span>视频 {index + 1}</span>
                      {isActive && isPlaying && (
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary-foreground" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
