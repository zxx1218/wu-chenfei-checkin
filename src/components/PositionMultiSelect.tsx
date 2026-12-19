import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export const POSITIONS = [
  '传教士', '女上位', '后入式', '侧卧式', '坐姿', '69式', '站立',
  '面对面坐', '反向女上', '勺子式', '蝴蝶式', '桥式', '观音坐莲',
  '骑乘位', '俯卧后入', '抬腿式', '剪刀腿', '深蹲位', '镜前',
  '浴室', '沙发', '床边', '其他',
];

interface Props {
  values: string[];
  onChange: (v: string[]) => void;
  placeholder?: string;
}

const PositionMultiSelect = ({ values, onChange, placeholder = '选择体位（可多选）' }: Props) => {
  const [open, setOpen] = useState(false);

  const toggle = (p: string) => {
    if (values.includes(p)) onChange(values.filter((x) => x !== p));
    else onChange([...values, p]);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="h-auto min-h-11 w-full justify-between gap-2 rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2 font-normal transition-colors hover:border-border hover:bg-muted/50 hover:text-foreground focus-visible:border-primary/60 focus-visible:bg-background focus-visible:ring-2 focus-visible:ring-primary/15 focus-visible:ring-offset-0"
        >
          <span className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
            {values.length === 0 ? (
              <span className="text-sm text-muted-foreground/70">{placeholder}</span>
            ) : (
              <>
                {values.slice(0, 3).map((v) => (
                  <span key={v} className="rounded-lg bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                    {v}
                  </span>
                ))}
                {values.length > 3 && (
                  <span className="rounded-lg bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    +{values.length - 3}
                  </span>
                )}
              </>
            )}
          </span>
          <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] rounded-2xl border-border/60 p-2 shadow-xl" align="start">
        <div className="mb-1.5 flex items-center justify-between px-1.5">
          <span className="text-[11px] font-medium text-muted-foreground">已选 {values.length} 项</span>
          {values.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-[11px] font-medium text-primary hover:underline"
            >
              清空
            </button>
          )}
        </div>
        <div className="grid max-h-64 grid-cols-2 gap-1 overflow-y-auto pr-0.5">
          {POSITIONS.map((p) => {
            const active = values.includes(p);
            return (
              <button
                key={p}
                type="button"
                onClick={() => toggle(p)}
                aria-pressed={active}
                className={cn(
                  'flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-left text-sm transition-colors',
                  active ? 'bg-primary/10 font-medium text-primary' : 'text-foreground/80 hover:bg-muted',
                )}
              >
                <span className="truncate">{p}</span>
                <span
                  className={cn(
                    'flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors',
                    active ? 'border-primary bg-primary text-primary-foreground' : 'border-border',
                  )}
                >
                  {active && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                </span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
};

export default PositionMultiSelect;
