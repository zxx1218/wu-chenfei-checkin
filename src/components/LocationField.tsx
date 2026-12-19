import { Loader2, LocateFixed, MapPin, RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatLocationLabel } from '@/lib/location';
import type { GeoPosition, GeolocationStatus } from '@/hooks/useGeolocation';
import ManualLocationPicker from './ManualLocationPicker';

interface Props {
  status: GeolocationStatus;
  locationName?: string;
  latitude?: number;
  longitude?: number;
  errorMessage?: string | null;
  onLocate: () => void;
  onManualSelect?: (position: GeoPosition) => void;
  manualSelected?: boolean;
  locateDisabled?: boolean;
  locateLabel?: string;
  idleText?: string;
}

const LocationField = ({
  status,
  locationName,
  latitude,
  longitude,
  errorMessage,
  onLocate,
  onManualSelect,
  manualSelected = false,
  locateDisabled = false,
  locateLabel = '已自动填充',
  idleText = '点击右侧按钮获取当前所在位置',
}: Props) => {
  const label = formatLocationLabel(locationName, latitude, longitude);
  const hasCoords =
    typeof latitude === 'number' &&
    typeof longitude === 'number' &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);
  const displayStatus: GeolocationStatus = status === 'idle' && label ? 'success' : status;
  const locating = displayStatus === 'locating';

  const tone =
    displayStatus === 'success'
      ? {
          card: 'border-emerald-500/25 bg-emerald-500/[0.06]',
          iconBox: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
          badge: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
        }
      : displayStatus === 'error'
        ? {
            card: 'border-amber-500/30 bg-amber-500/[0.07]',
            iconBox: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
            badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
          }
        : displayStatus === 'locating'
          ? {
              card: 'border-primary/25 bg-primary/[0.05]',
              iconBox: 'bg-primary/15 text-primary',
              badge: 'bg-primary/10 text-primary',
            }
          : {
              card: 'border-border/70 bg-muted/20',
              iconBox: 'bg-background text-muted-foreground',
              badge: 'bg-muted text-muted-foreground',
            };

  const title =
    displayStatus === 'success'
      ? label || '已获取当前位置'
      : displayStatus === 'locating'
        ? '正在定位当前位置…'
        : displayStatus === 'error'
          ? '未能获取当前位置'
          : displayStatus === 'unsupported'
            ? '当前环境不支持定位'
            : '尚未定位当前位置';

  const description =
    displayStatus === 'success'
      ? hasCoords
        ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)} · 将随记录一起保存`
        : '将随记录一起保存'
      : displayStatus === 'locating'
        ? '请允许浏览器访问位置信息'
        : displayStatus === 'error'
          ? errorMessage || '请稍后重试'
          : displayStatus === 'unsupported'
            ? errorMessage || '请在支持定位的浏览器或 HTTPS 环境下使用'
            : idleText;

  const buttonLabel =
    displayStatus === 'success'
      ? '重新定位'
      : displayStatus === 'error'
        ? '重试'
        : displayStatus === 'locating'
          ? '定位中'
          : '定位';
  const lockedByPreset = locateDisabled && !locating;

  const manualValue =
    manualSelected && label && typeof latitude === 'number' && typeof longitude === 'number'
      ? { locationName: label, latitude, longitude }
      : null;
  const locateFailed = displayStatus === 'error' || displayStatus === 'unsupported';

  return (
    <div className="space-y-2">
      <div className={cn('flex items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors', tone.card)}>
        <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tone.iconBox)}>
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : displayStatus === 'error' ? (
            <TriangleAlert className="h-4 w-4" />
          ) : displayStatus === 'success' ? (
            <LocateFixed className="h-4 w-4" />
          ) : (
            <MapPin className="h-4 w-4" />
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{title}</p>
          <p className={cn('mt-0.5 truncate text-[11px] tabular-nums', displayStatus === 'error' ? 'text-amber-700/90 dark:text-amber-400/90' : 'text-muted-foreground')}>
            {description}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onLocate}
          disabled={locating || displayStatus === 'unsupported' || locateDisabled}
          className={cn(
            'h-8 shrink-0 gap-1.5 rounded-lg border-border/70 bg-background/80 px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
            displayStatus === 'success' && 'border-emerald-500/30 text-emerald-700 hover:border-emerald-500/50 hover:bg-emerald-500/10 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300',
          )}
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : lockedByPreset ? (
            <MapPin className="h-3.5 w-3.5" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {lockedByPreset ? locateLabel : buttonLabel}
        </Button>
      </div>
      {onManualSelect && (
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
          <ManualLocationPicker value={manualValue} onSelect={onManualSelect} />
          <p className="text-[11px] text-muted-foreground">
            {locateFailed ? '定位不可用，可手动选择省 / 市作为备用' : '也可以手动选择地点（支持搜索）'}
          </p>
        </div>
      )}
    </div>
  );
};

export default LocationField;
