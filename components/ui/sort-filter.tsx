"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowUpAZ, ArrowDownZA, Text, ChartNoAxesGantt } from "lucide-react";
import type { LucideIcon } from "lucide-react";

export type SortField = { value: string; label: string; icon?: LucideIcon };
export type SortFilterProps = {
  value: string; // "field|dir"
  onChange: (value: string | null) => void;
  fields: SortField[];
  triggerLabel?: string;
};

export function SortFilter({ value, onChange, fields, triggerLabel = "Ordenar" }: SortFilterProps) {
  const separatorIndex = value?.indexOf("|") ?? -1;
  const selectedField = separatorIndex >= 0 ? value.slice(0, separatorIndex) : "";
  const dir = separatorIndex >= 0 && value.slice(separatorIndex + 1) === "desc" ? "desc" : "asc";
  const field = selectedField || fields[0]?.value || "";
  const activeField = fields.find((f) => f.value === selectedField);
  const selectedValue = activeField ? `field:${activeField.value}` : "default";

  function handleValueChange(selected: string | null) {
    if (!selected || selected === "default") {
      onChange(null);
      return;
    }
    if (selected.startsWith("field:")) {
      onChange(`${selected.slice("field:".length)}|${dir}`);
      return;
    }
    if (selected === "dir:asc" || selected === "dir:desc") {
      onChange(`${field}|${selected.slice("dir:".length)}`);
    }
  }

  const items = [
    { value: "default", label: "Padrão" },
    ...fields.map((f) => ({ value: `field:${f.value}`, label: f.label })),
    { value: "dir:asc", label: "Crescente" },
    { value: "dir:desc", label: "Decrescente" },
  ];

  return (
    <Select items={items} onValueChange={handleValueChange} value={selectedValue}>
      <SelectTrigger className="w-[170px]">
        <div className="flex gap-2 items-center">
          <ChartNoAxesGantt size={15} />
          <SelectValue placeholder={triggerLabel} />
        </div>
      </SelectTrigger>
      <SelectContent>
        <div className="px-2 py-1 text-sm font-medium text-muted-foreground">Ordenar Por</div>
        <div className="space-y-1">
          <SelectItem value="default">
            <div className="flex gap-2 items-center">
              <Text size={15} /> Padrão
            </div>
          </SelectItem>
          {fields.map((f) => {
            const Icon = f.icon ?? Text;
            return (
              <SelectItem key={f.value} value={`field:${f.value}`}>
                <div className="flex gap-2 items-center">
                  <Icon size={15} /> {f.label}
                </div>
              </SelectItem>
            );
          })}
        </div>
        <div className="px-2 py-1 text-sm font-medium text-muted-foreground">Direção</div>
        <div className="space-y-1">
          <SelectItem value="dir:asc">
            <div className="flex gap-2 items-center">
              <ArrowUpAZ size={15} /> Crescente
            </div>
          </SelectItem>
          <SelectItem value="dir:desc">
            <div className="flex gap-2 items-center">
              <ArrowDownZA size={15} /> Decrescente
            </div>
          </SelectItem>
        </div>
      </SelectContent>
    </Select>
  );
}
