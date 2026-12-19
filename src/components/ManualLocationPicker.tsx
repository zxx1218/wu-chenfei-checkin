import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { CHINA_PROVINCES, type CityLocation, type CountyLocation, type ProvinceLocation } from '@/lib/chinaLocations';
import type { GeoPosition } from '@/hooks/useGeolocation';
import { cn } from '@/lib/utils';

interface Props {
  value?: GeoPosition | null;
  onSelect: (position: GeoPosition) => void;
  placeholder?: string;
}

interface PickerOption {
  key: string;
  label: string;
  display: string;
  badge?: string;
  latitude: number;
  longitude: number;
}

interface PickerSection {
  provinceName: string;
  options: PickerOption[];
}

const ADMIN_SUFFIX =
  /(壮族自治区|回族自治区|维吾尔自治区|特别行政区|自治区|省|市|地区|自治州|盟|自治县|自治旗|县|区|旗)/g;

const simplifyText = (value: string) =>
  value
    .replace(/[\s·,/，]/g, '')
    .replace(ADMIN_SUFFIX, '')
    .toLowerCase();

const MAX_RESULTS = 200;

const buildOption = (
  parts: string[],
  coords: { latitude: number; longitude: number },
  display: string,
  badge?: string,
): PickerOption => ({
  key: parts.join('|'),
  label: parts.join(' · '),
  display,
  badge,
  latitude: coords.latitude,
  longitude: coords.longitude,
});

const buildSections = (rawQuery: string): PickerSection[] => {
  const query = rawQuery.trim();
  const lowerQuery = query.toLowerCase();
  const compactQuery = query.replace(/[\s·,/，]/g, '').toLowerCase();
  const simplifiedQuery = simplifyText(query);

  const matches = (parts: string[]) => {
    if (!query) return true;
    const label = parts.join(' · ').toLowerCase();
    const compact = parts.join('').toLowerCase();
    if (label.includes(lowerQuery) || compact.includes(compactQuery)) return true;
    return simplifiedQuery.length > 0 && simplifyText(compact).includes(simplifiedQuery);
  };

  const sections: PickerSection[] = [];

  for (const province of CHINA_PROVINCES as ProvinceLocation[]) {
    const options: PickerOption[] = [];
    const provinceParts = [province.name];
    const provinceMatches = matches(provinceParts);

    if (!query) {
      options.push(buildOption(provinceParts, province, province.name, '省级'));
      for (const city of province.cities) {
        options.push(buildOption([province.name, city.name], city, city.name));
      }
    } else {
      if (provinceMatches) {
        options.push(buildOption(provinceParts, province, province.name, '省级'));
      }
      for (const city of province.cities as CityLocation[]) {
        const cityParts = [province.name, city.name];
        const cityMatches = provinceMatches || matches(cityParts);
        if (cityMatches) {
          options.push(buildOption(cityParts, city, city.name));
        }
        const counties: CountyLocation[] = cityMatches
          ? city.counties
          : city.counties.filter((county) => matches([...cityParts, county.name]));
        for (const county of counties) {
          options.push(
            buildOption([...cityParts, county.name], county, `${city.name} · ${county.name}`),
          );
        }
      }
    }

    if (options.length > 0) {
      sections.push({ provinceName: province.name, options });
    }
  }

  return sections;
};

const ManualLocationPicker = ({ value, onSelect, placeholder = '手动选择地点' }: Props) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const { sections, total, truncated, hasQuery } = useMemo(() => {
    const allSections = buildSections(search);
    const totalCount = allSections.reduce((sum, section) => sum + section.options.length, 0);
    let remaining = MAX_RESULTS;
    const limited: PickerSection[] = [];
    for (const section of allSections) {
      if (remaining <= 0) break;
      const options = section.options.slice(0, remaining);
      if (options.length > 0) {
        limited.push({ ...section, options });
        remaining -= options.length;
      }
    }
    return {
      sections: limited,
      total: totalCount,
      truncated: totalCount > MAX_RESULTS,
      hasQuery: search.trim().length > 0,
    };
  }, [search]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setSearch('');
  };

  const handleSelect = (option: PickerOption) => {
    onSelect({
      locationName: option.label,
      latitude: option.latitude,
      longitude: option.longitude,
    });
    handleOpenChange(false);
  };

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label="手动选择地点"
          className={cn(
            'h-9 w-full justify-start gap-2 rounded-xl border border-border/70 bg-background/80 px-3 text-xs font-normal text-foreground transition-colors hover:border-primary/40 hover:bg-muted/50 sm:w-64',
            !value && 'text-muted-foreground',
          )}
        >
          <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/70" />
          <span className="truncate">{value?.locationName || placeholder}</span>
          <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        className="w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-border/60 bg-popover p-0 shadow-xl"
      >
        <Command shouldFilter={false} className="rounded-2xl bg-popover">
          <CommandInput
            placeholder="搜索省 / 市 / 区县，例如：德清"
            value={search}
            onValueChange={setSearch}
            className="h-10 text-sm"
          />
          <CommandList className="max-h-[min(300px,45dvh)] p-1">
            {sections.length === 0 ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                没有找到匹配的地点
              </div>
            ) : (
              sections.map(({ provinceName, options }) => (
                <CommandGroup
                  key={provinceName}
                  heading={provinceName}
                  className="p-0 pb-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground"
                >
                  {options.map((option) => {
                    const selected = value?.locationName === option.label;
                    return (
                      <CommandItem
                        key={option.key}
                        value={option.key}
                        onSelect={() => handleSelect(option)}
                        className="rounded-lg px-2 py-2 text-sm data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary"
                      >
                        <span className="truncate">{option.display}</span>
                        {option.badge && (
                          <span className="ml-auto shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                            {option.badge}
                          </span>
                        )}
                        {selected && (
                          <Check
                            className={cn(
                              'h-3.5 w-3.5 shrink-0 text-primary',
                              option.badge ? 'ml-1.5' : 'ml-auto',
                            )}
                          />
                        )}
                      </CommandItem>
                    );
                  })}
                </CommandGroup>
              ))
            )}
          </CommandList>
          {truncated ? (
            <div className="border-t border-border/60 px-3 py-2 text-[11px] text-muted-foreground">
              匹配到 {total} 个地点，仅显示前 {MAX_RESULTS} 个，请继续输入缩小范围
            </div>
          ) : !hasQuery ? (
            <div className="border-t border-border/60 px-3 py-2 text-[11px] text-muted-foreground">
              输入区县名（如：德清、西湖）可直接搜索区县级地点
            </div>
          ) : null}
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export default ManualLocationPicker;
