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
import { CHINA_PROVINCES } from '@/lib/chinaLocations';
import type { GeoPosition } from '@/hooks/useGeolocation';
import { cn } from '@/lib/utils';

interface Props {
  value?: GeoPosition | null;
  onSelect: (position: GeoPosition) => void;
  placeholder?: string;
}

const ManualLocationPicker = ({ value, onSelect, placeholder = '手动选择地点' }: Props) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');

  const sections = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) {
      return CHINA_PROVINCES.map((province) => ({ province, cities: province.cities }));
    }
    return CHINA_PROVINCES.map((province) => {
      const provinceName = province.name.toLowerCase();
      const provinceMatches = provinceName.includes(query);
      const cities = provinceMatches
        ? province.cities
        : province.cities.filter(
            (city) =>
              city.name.toLowerCase().includes(query) ||
              `${provinceName}${city.name.toLowerCase()}`.includes(query),
          );
      if (!provinceMatches && cities.length === 0) return null;
      return { province, cities };
    }).filter((section): section is NonNullable<typeof section> => section !== null);
  }, [search]);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) setSearch('');
  };

  const handleSelect = (position: GeoPosition) => {
    onSelect(position);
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
            placeholder="搜索省 / 市 / 区，例如：杭州"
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
              sections.map(({ province, cities }) => {
                const provinceSelected = value?.locationName === province.name;
                return (
                  <CommandGroup
                    key={province.name}
                    heading={province.name}
                    className="p-0 pb-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:text-muted-foreground"
                  >
                    <CommandItem
                      value={`${province.name}-province`}
                      onSelect={() =>
                        handleSelect({
                          locationName: province.name,
                          latitude: province.latitude,
                          longitude: province.longitude,
                        })
                      }
                      className="rounded-lg px-2 py-2 text-sm data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary"
                    >
                      <span className="truncate font-medium">{province.name}</span>
                      <span className="ml-auto shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        省级
                      </span>
                      {provinceSelected && <Check className="ml-1.5 h-3.5 w-3.5 shrink-0 text-primary" />}
                    </CommandItem>
                    {cities.map((city) => {
                      const label = `${province.name} · ${city.name}`;
                      const selected = value?.locationName === label;
                      return (
                        <CommandItem
                          key={`${province.name}-${city.name}`}
                          value={`${province.name}-${city.name}`}
                          onSelect={() =>
                            handleSelect({
                              locationName: label,
                              latitude: city.latitude,
                              longitude: city.longitude,
                            })
                          }
                          className="rounded-lg px-2 py-2 text-sm data-[selected=true]:bg-primary/10 data-[selected=true]:text-primary"
                        >
                          <span className="truncate">{city.name}</span>
                          {selected && <Check className="ml-auto h-3.5 w-3.5 shrink-0 text-primary" />}
                        </CommandItem>
                      );
                    })}
                  </CommandGroup>
                );
              })
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};

export default ManualLocationPicker;
