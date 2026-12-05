"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { contractSchema } from "@/lib/validators";
import { createContractAction, updateContractAction } from "@/app/actions/contracts";
import { maskDateBR } from "@/lib/date-utils";
import { getActiveClientsAction } from "@/app/actions/clients";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { z } from "zod";
import type { Contract } from "@/generated/prisma/client";

function formatCurrency(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  const num = Number(digits) / 100;
  return num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type Values = z.infer<typeof contractSchema>;

export function ContractForm({ clients: initialClients, contract, onSuccess, onCancel }: { clients: { id: string; name: string }[]; contract?: Contract & { client?: { id: string } | null }; onSuccess?: () => void; onCancel?: () => void }) {
  const router = useRouter();
  const [clients, setClients] = useState(initialClients);
  useEffect(() => {
    getActiveClientsAction().then((c) => { if (Array.isArray(c) && c.length) setClients(c); }).catch(() => {});
  }, []);
  const c = contract as (Contract & { client?: { id: string } | null; paymentDay?: number | null; paymentMonths?: number | null; paymentIndeterminate?: boolean; paymentAmount?: number | null; paymentStartDate?: Date | null }) | undefined;
  const { register, control, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(contractSchema),
    defaultValues: c
      ? {
          number: c.number ?? "",
          clientId: c.clientId ?? c.client?.id ?? "",
          sellerName: c.sellerName ?? "",
          program: c.program ?? "",
          startDate: c.startDate ? new Date(c.startDate).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : new Date().toLocaleDateString("pt-BR"),
          endDate: c.endDate ? new Date(c.endDate).toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "",
          mediaType: c.mediaType ?? "Spot 30s",
          insertionsPerDay: c.insertionsPerDay ?? null,
          insertionsPerMonth: c.insertionsPerMonth ?? c.insertions ?? null,
          timeSlots: c.timeSlots ?? "",
          value: c.value ?? null,
          totalValue: c.totalValue ?? null,
          paymentInfo: c.paymentInfo ?? "",
          notes: c.notes ?? "",
          paymentDay: c.paymentDay ?? null,
          paymentMonths: c.paymentMonths ?? null,
          paymentIndeterminate: c.paymentIndeterminate ?? false,
          paymentAmount: c.paymentAmount ?? null,
          paymentStartDate: c.paymentStartDate
            ? new Date(c.paymentStartDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })
            : c.startDate
              ? new Date(c.startDate).toLocaleDateString("pt-BR", { timeZone: "UTC" })
              : new Date().toLocaleDateString("pt-BR"),
        }
      : {
          mediaType: "Spot 30s",
          startDate: new Date().toLocaleDateString("pt-BR"),
          endDate: "",
          sellerName: "",
          paymentIndeterminate: false,
          paymentDay: null,
          paymentMonths: null,
          paymentAmount: null,
          paymentStartDate: new Date().toLocaleDateString("pt-BR"),
        },
  });

  function brToIsoDate(v?: string | null) {
    if (!v) return v ?? null;
    const m = v.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    return v; // already ISO or other
  }

  async function onSubmit(values: Values) {
    const normalized: Values = {
      ...values,
      startDate: brToIsoDate(values.startDate) || values.startDate,
      endDate: brToIsoDate(values.endDate) || null,
      paymentDay: values.paymentDay && !Number.isNaN(values.paymentDay) ? values.paymentDay : null,
      paymentMonths: values.paymentMonths && !Number.isNaN(values.paymentMonths) ? values.paymentMonths : null,
      paymentAmount: values.paymentAmount && !Number.isNaN(values.paymentAmount) ? values.paymentAmount : null,
      paymentStartDate: brToIsoDate(values.paymentStartDate) || null,
      paymentIndeterminate: !!values.paymentIndeterminate,
    };
    const res = contract
      ? await updateContractAction(contract.id, normalized)
      : await createContractAction(normalized);
    if (res?.error) { toast.add({ title: "Erro", description: res.error }); return; }
    if (onSuccess) { onSuccess(); router.refresh(); return; }
    router.push("/contracts");
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="number">Nº Contrato / PI</Label>
          <Input id="number" {...register("number")} placeholder="Ex: PI 18/2026" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="clientId">Cliente / Anunciante *</Label>
          <Select
            value={watch("clientId") ?? ""}
            items={clients.map((c) => ({ value: c.id, label: c.name }))}
            onValueChange={(v: string | null) => setValue("clientId", v ?? "")}
          >
            <SelectTrigger id="clientId" aria-invalid={!!errors.clientId} aria-describedby={errors.clientId ? "clientId-error" : undefined}>
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {errors.clientId && <p id="clientId-error" role="alert" className="text-sm text-destructive">{errors.clientId.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="sellerName">Responsável</Label>
          <Input id="sellerName" {...register("sellerName")} placeholder="Nome do responsável" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="program">Produto / Programa</Label>
          <Input id="program" {...register("program")} placeholder="Ex: Institucional / Ofertas" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="startDate">Data de Início do Contrato *</Label>
          <Controller
            control={control}
            name="startDate"
            render={({ field }) => (
              <Input
                id="startDate"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={10}
                placeholder="DD/MM/AAAA"
                aria-invalid={!!errors.startDate}
                aria-describedby={errors.startDate ? "startDate-error" : undefined}
                name={field.name}
                value={field.value ?? ""}
                onChange={(e) => field.onChange(maskDateBR(e.target.value))}
                onBlur={field.onBlur}
                ref={field.ref}
              />
            )}
          />
          {errors.startDate && <p id="startDate-error" role="alert" className="text-sm text-destructive">{errors.startDate.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="mediaType">Tipo de Mídia *</Label>
          <Input id="mediaType" aria-invalid={!!errors.mediaType} aria-describedby={errors.mediaType ? "mediaType-error" : undefined} {...register("mediaType")} placeholder="Ex: Spot 30s + Testemunhal 60s" />
          {errors.mediaType && <p id="mediaType-error" role="alert" className="text-sm text-destructive">{errors.mediaType.message}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="insertionsPerDay">Qtd. Inserções / Dia</Label>
          <Input id="insertionsPerDay" type="number" min={0} {...register("insertionsPerDay", { setValueAs: (v) => v === "" || v === null || Number.isNaN(Number(v)) ? null : Number(v) })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="insertionsPerMonth">Total Inserções / Mês</Label>
          <Input id="insertionsPerMonth" type="number" min={0} {...register("insertionsPerMonth", { setValueAs: (v) => v === "" || v === null || Number.isNaN(Number(v)) ? null : Number(v) })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="timeSlots">Horários de Veiculação</Label>
          <Input id="timeSlots" {...register("timeSlots")} placeholder="Ex: 08:00, 12:00, 18:00" />
        </div>

        <div className="space-y-2">
          <Label htmlFor="totalValue">Valor Total / Valor Bruto (R$)</Label>
          <Input
            id="totalValue"
            value={watch("totalValue") != null ? Number(watch("totalValue")).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ""}
            onChange={(e) => {
              const formatted = formatCurrency(e.target.value);
              e.target.value = formatted;
              const digits = e.target.value.replace(/\D/g, "");
              setValue("totalValue", digits ? Number(digits) / 100 : null);
            }}
            placeholder="0,00"
          />
        </div>
        <div className="space-y-2 md:col-span-2">
          <Label htmlFor="paymentInfo">Pagamento / Vencimento (texto)</Label>
          <Input id="paymentInfo" {...register("paymentInfo")} placeholder="Ex: Pix / Boleto" />
        </div>
      </div>

      <div className="space-y-4 rounded-lg border p-4">
        <div>
          <h3 className="text-sm font-medium">Pagamentos do contrato</h3>
          <p className="text-xs text-muted-foreground">As parcelas mensais são geradas com base na data de início do pagamento, data de término e valor mensal.</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="paymentStartDate">Data de Início do Pagamento</Label>
            <Controller
              control={control}
              name="paymentStartDate"
              render={({ field }) => (
                <Input
                  id="paymentStartDate"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={10}
                  placeholder="DD/MM/AAAA"
                  name={field.name}
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(maskDateBR(e.target.value))}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
            />
            <p className="text-xs text-muted-foreground">Deixe em branco para usar a data de início do contrato.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="endDate">Data de Término</Label>
            <Controller
              control={control}
              name="endDate"
              render={({ field }) => (
                <Input
                  id="endDate"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={10}
                  placeholder="DD/MM/AAAA"
                  name={field.name}
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(maskDateBR(e.target.value))}
                  onBlur={field.onBlur}
                  ref={field.ref}
                />
              )}
            />
            <p className="text-xs text-muted-foreground">Deixe em branco para calcular 12 meses a partir do início do pagamento.</p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="value">Valor Mensal (R$)</Label>
            <Input
              id="value"
              value={watch("value") != null ? Number(watch("value")).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : ""}
              onChange={(e) => {
                const formatted = formatCurrency(e.target.value);
                e.target.value = formatted;
                const digits = e.target.value.replace(/\D/g, "");
                setValue("value", digits ? Number(digits) / 100 : null);
              }}
              placeholder="0,00"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="notes">Observações de Veiculação</Label>
        <Textarea id="notes" rows={3} {...register("notes")} />
      </div>
      <div className="flex flex-col-reverse sm:flex-row gap-2">
        <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => (onCancel ? onCancel() : router.back())}>Cancelar</Button>
        <Button type="submit" className="w-full sm:w-auto" disabled={isSubmitting}>{isSubmitting ? "Salvando..." : (contract ? "Atualizar" : "Salvar")}</Button>
      </div>
    </form>
  );
}
