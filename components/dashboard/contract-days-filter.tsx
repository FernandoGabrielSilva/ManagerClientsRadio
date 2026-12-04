"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function ContractDaysFilter({
  days,
  options,
  label = "Dias para vencer",
}: {
  days: number;
  options: readonly number[];
  label?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <Select
        value={String(days)}
        items={options.map((option) => ({ value: String(option), label: `${option} dias` }))}
        onValueChange={(value) => {
          const params = new URLSearchParams(window.location.search);
          params.set("dias", value ?? String(days));
          router.replace(`${pathname}?${params.toString()}`, { scroll: false });
        }}
      >
        <SelectTrigger className="h-8 w-[92px]" aria-label={`${label}: ${days} dias`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={String(option)}>
              {option} dias
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
