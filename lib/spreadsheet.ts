export type Matrix = unknown[][];
export type SheetMatrices = Record<string, Matrix>;

export const IMPORT_LIMITS = {
  maxSheets: 20,
  maxRowsPerSheet: 5000,
  maxColsPerRow: 120,
  maxCellChars: 5000,
  maxClients: 2000,
  maxContracts: 2000,
  maxEvents: 2000,
} as const;

function clampCellText(value: unknown): unknown {
  if (typeof value === "string" && value.length > IMPORT_LIMITS.maxCellChars) {
    return value.slice(0, IMPORT_LIMITS.maxCellChars);
  }
  return value;
}

export const SHEET_LABELS = {
  dashboard: "DASHBOARD & LEMBRETES",
  prospection: "PROSPECÇÃO E VISITAS",
  clients: "CADASTRO DE CLIENTES",
  contracts: "CONTROLE DE CONTRATOS",
  calendar: "CALENDÁRIO DE VISITAS",
  lists: "OPÇÕES E LISTAS",
} as const;

export const DASHBOARD_CLIENT_HEADERS = [
  "Cliente / Anunciante",
  "Contato / Decisor",
  "WhatsApp",
  "Vendedor",
  "Situação",
  "Próxima Ação",
  "Valor Proposto",
  "Data Agendada",
  "Histórico / Resumo da Visita",
];

export const DASHBOARD_CONTRACT_HEADERS = [
  "Nº PI / Contrato",
  "Cliente / Anunciante",
  "Vendedor",
  "Formato Mídia",
  "Término",
  "Dias Restantes",
  "Faixa de Alerta",
  "Status Visual",
  "Ação Recomendada",
];

export const CLIENT_HEADERS = [
  "Razão Social",
  "Nome Fantasia / Cliente",
  "CNPJ / CPF",
  "Endereço Completo",
  "Telefone / WhatsApp",
  "E-mail",
  "Contato Responsável",
  "Cargo / Setor",
  "Vendedor / Representante",
  "Data Último Contato",
  "Próxima Ação",
  "Prazo Retorno (Dias)",
  "Data Próximo Retorno (Auto)",
  "Situação Comercial",
  "Histórico de Contatos / Detalhes do PI",
  "Frequência Vídeo",
  "Dias Vídeo",
  "Dia Vídeo Mensal",
];

export const PROSPECTION_HEADERS = [
  "Cliente / Anunciante",
  "Responsável",
  "Contato / Decisor",
  "WhatsApp",
  "Situação Comercial",
  "Valor Proposto (R$)",
  "Tipo de Mídia Ofertada",
  "Último Contato",
  "Tipo de Contato",
  "Próxima Ação",
  "Prazo Retorno (Dias)",
  "Data Próxima Ação",
  "Status Prazo (Hoje)",
  "Histórico / Observações",
  "Ref_Hoje",
];

export const CONTRACT_HEADERS = [
  "Nº Contrato / PI",
  "Cliente / Anunciante",
  "Vendedor Responsável",
  "Programa / Faixa",
  "Data de Início",
  "Duração (Meses)",
  "Data de Término (Auto)",
  "Tipo de Mídia",
  "Qtd. Inserções / Dia",
  "Total Inserções / Mês",
  "Horários de Veiculação",
  "Dias Restantes",
  "Valor Mensal (R$)",
  "Valor Total / Valor Bruto",
  "Status Visual",
  "Alerta Renovação",
  "Pagamento / Vencimento",
  "Observações de Veiculação",
];

export const CALENDAR_HEADERS = [
  "Data Agendada",
  "Dia da Semana",
  "Semana / Mês",
  "Status Prazo",
  "Tipo de Compromisso",
  "Cliente / Anunciante",
  "Vendedor / Responsável",
  "Contato / WhatsApp",
  "Situação Comercial",
  "Histórico / Detalhes",
];

export const LIST_HEADERS = [
  "Vendedores / Representantes",
  "Tipo de Mídia (Rádio)",
  "Situação Comercial",
  "Próxima Ação",
  "Status do Contrato",
  "Tipo de Contato",
];

export const OPTION_LISTS = {
  sellers: [
    "Sérgio Muller",
    "Carlos",
    "Carlos Henrique",
    "Fladyane Lisboa",
    "Léo Axé",
    "Márcio Terceiro",
    "Lucas",
    "Lucas Felix",
    "Carlos Antonio",
    "Outro / A definir",
  ],
  mediaTypes: [
    "Spot 30s",
    "Patrocínio de Programa",
    "Testemunhal ao Vivo",
    "Flash ao Vivo / Blitz",
    "Spot 30s + Testemunhal",
    "Spot 30s + Testemunhal 60s",
    "Projeto Especial",
  ],
  commercialStatuses: [
    "Não contatado(Cliente Novo)",
    "Não contatado",
    "Contato realizado",
    "Visita a agendar",
    "Visita agendada",
    "Visita remarcada",
    "Visita realizada",
    "Decisor ausente / Retornar",
    "Proposta a elaborar",
    "Proposta enviada",
    "Em negociação",
    "Aguardando agência / Diretoria",
    "Aguardando PI",
    "Aguardando retorno",
    "Contrato Aguardando Assinatura",
    "Aguardando Início",
    "Contrato Fechado",
    "Contrato Vigente",
    "Retomar futuramente",
    "Sem interesse",
    "A confirmar",
  ],
  nextActions: [
    "Ligar",
    "Enviar WhatsApp",
    "Agendar visita",
    "Realizar visita",
    "Realizar visita / retorno",
    "Enviar proposta",
    "Cobrar retorno",
    "Negociar condições",
    "Solicitar PI",
    "Confirmar recebimento da PI",
    "Acompanhar veiculação / renovação",
    "Confirmar vigência / definir início",
    "Retomar futuramente",
    "A definir",
  ],
  contractStatuses: ["Ativo", "Perto de Vencer", "Vencido"],
  contactTypes: [
    "Visita Presencial",
    "Visita",
    "WhatsApp",
    "Ligação Telefônica",
    "Ligação",
    "Reunião na Rádio",
    "Reunião",
    "E-mail",
    "Outro",
  ],
};

export function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ºª]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeName(value: unknown): string {
  return normalizeHeader(value);
}

export function toText(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).replace(/\u00a0/g, " ").trim();
  return text === "" ? null : text;
}

export function toNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const raw = String(value).trim();
  if (!raw) return null;
  const cleaned = raw
    .replace(/R\$\s?/gi, "")
    .replace(/\s/g, "")
    .replace(/\.(?=\d{3}(?:\D|$))/g, "")
    .replace(",", ".");
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function toInt(value: unknown): number | null {
  const n = toNumber(value);
  return n == null ? null : Math.round(n);
}

export function toDate(value: unknown): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const d = new Date(Math.round((value - 25569) * 86400 * 1000));
    if (Number.isNaN(d.getTime())) return null;
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }
  const text = String(value).trim();
  if (!text) return null;
  let match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (match) {
    const year = match[3].length === 2 ? Number(`20${match[3]}`) : Number(match[3]);
    const date = new Date(Date.UTC(year, Number(match[2]) - 1, Number(match[1])));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function addMonths(date: Date, months: number): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, date.getUTCDate()));
}

export function todayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function diffDays(target: Date | null, base = todayUtc()): number | null {
  if (!target) return null;
  return Math.round((target.getTime() - base.getTime()) / 86400000);
}

export function findSheet(sheets: SheetMatrices, token: string): Matrix | null {
  const wanted = normalizeHeader(token);
  for (const [name, matrix] of Object.entries(sheets)) {
    if (!Array.isArray(matrix)) continue;
    const normalized = normalizeHeader(name);
    if (normalized === wanted || normalized.includes(wanted) || wanted.includes(normalized)) return matrix;
  }
  return null;
}

export function findHeaderRow(rows: Matrix, expected: string[]): number {
  const wanted = expected.map(normalizeHeader);
  let bestIndex = -1;
  let bestScore = 0;
  for (let i = 0; i < rows.length; i++) {
    const row = Array.isArray(rows[i]) ? rows[i] : [];
    const cells = row.map(normalizeHeader);
    const score = wanted.filter((w) => cells.includes(w)).length;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  }
  return bestScore >= Math.min(3, expected.length) ? bestIndex : -1;
}

export function matrixToObjects(rows: Matrix, headerRow: number, maxRows = IMPORT_LIMITS.maxRowsPerSheet): Record<string, unknown>[] {
  const headers = (rows[headerRow] ?? []).slice(0, IMPORT_LIMITS.maxColsPerRow).map((h) => toText(h) ?? "");
  return rows
    .slice(headerRow + 1, headerRow + 1 + maxRows)
    .map((row) => {
      const obj: Record<string, unknown> = {};
      const cells = Array.isArray(row) ? row.slice(0, IMPORT_LIMITS.maxColsPerRow) : [];
      headers.forEach((header, index) => {
        if (header) obj[header] = clampCellText(cells[index] ?? null);
      });
      return obj;
    })
    .filter((obj) => Object.values(obj).some((v) => v != null && String(v).trim() !== ""));
}

export function readSheet(sheets: SheetMatrices, token: string, expected: string[]): Record<string, unknown>[] {
  const matrix = findSheet(sheets, token);
  if (!matrix) return [];
  const headerRow = findHeaderRow(matrix, expected);
  if (headerRow < 0) return [];
  return matrixToObjects(matrix, headerRow);
}

function cell(row: Record<string, unknown>, ...names: string[]): unknown {
  const map = new Map<string, unknown>();
  for (const [key, value] of Object.entries(row)) map.set(normalizeHeader(key), value);
  for (const name of names) {
    const value = map.get(normalizeHeader(name));
    if (value != null && String(value).trim() !== "") return value;
  }
  return null;
}

export type ClientContractStatus = "active" | "paused" | "ended" | "negotiation";

export type ParsedClient = {
  name: string;
  legalName: string | null;
  tradeName: string | null;
  cnpj: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  contactName: string | null;
  contactRole: string | null;
  responsible: string | null;
  offeredMediaType: string | null;
  videoFrequency: "weekly" | "monthly";
  videoWeekday: number;
  videoMonthDay: number | null;
  lastContactAt: Date | null;
  nextContactAt: Date | null;
  nextAction: string | null;
  contactFrequencyDays: number;
  nextActionDate: Date | null;
  commercialStatus: string | null;
  contactType: string | null;
  contractValue: number | null;
  contractTotalValue: number | null;
  notes: string | null;
  contractStatus: ClientContractStatus;
};

export type ParsedContract = {
  number: string | null;
  clientName: string;
  sellerName: string | null;
  program: string | null;
  startDate: Date;
  /** Início calculado porque a planilha não trazia a data de início. */
  startDateInferred?: boolean;
  durationMonths: number | null;
  endDate: Date;
  /** Término calculado porque a planilha não trazia data nem duração. */
  endDateInferred?: boolean;
  paymentStartDate: Date | null;
  mediaType: string;
  insertionsPerDay: number | null;
  insertionsPerMonth: number | null;
  timeSlots: string | null;
  value: number | null;
  totalValue: number | null;
  paymentInfo: string | null;
  notes: string | null;
  status: "active" | "near_expiry" | "expired";
};

export type ParsedEvent = {
  start: Date;
  type: "video" | "contact" | "contract_expiry" | "payment" | "custom";
  title: string;
  clientName: string | null;
  responsible: string | null;
  contact: string | null;
  commercialStatus: string | null;
  history: string | null;
  description: string | null;
};

export function deriveContractStatus(value: unknown): ClientContractStatus {
  const status = normalizeHeader(value);
  if (!status) return "negotiation";
  if (status.includes("cancel") || status.includes("sem interesse") || status.includes("encerr")) return "ended";
  if (status.includes("fechado") || status.includes("vigente") || status.includes("no ar") || status === "ativo") return "active";
  return "negotiation";
}

export function videoFrequencyFromValue(value: unknown): "weekly" | "monthly" {
  const normalized = normalizeHeader(value);
  return normalized.includes("mensal") || normalized.includes("monthly") ? "monthly" : "weekly";
}

export function videoWeekdayFromValue(value: unknown): number {
  return Math.max(0, Math.min(127, toInt(value) ?? 1));
}

export function videoMonthDayFromValue(value: unknown): number | null {
  const day = toInt(value);
  if (day == null) return null;
  return day >= 1 && day <= 31 ? day : null;
}

function joinNotes(...values: (string | null)[]): string | null {
  const parts = values.filter((v): v is string => Boolean(v && v.trim()));
  if (parts.length === 0) return null;
  const unique: string[] = [];
  for (const part of parts) if (!unique.includes(part)) unique.push(part);
  return unique.join("\n\n");
}

function latestDate(a: Date | null, b: Date | null): Date | null {
  if (!a) return b;
  if (!b) return a;
  return a.getTime() >= b.getTime() ? a : b;
}

type SectionKind = "client" | "contract" | "event" | "unknown";

type TableSection = {
  sheet: string;
  headerRow: number;
  kind: SectionKind;
  labels: string[];
  records: Record<string, unknown>[];
};

const KNOWN_HEADER_SETS: { kind: SectionKind; headers: string[] }[] = [
  { kind: "event", headers: CALENDAR_HEADERS },
  { kind: "contract", headers: CONTRACT_HEADERS },
  { kind: "contract", headers: DASHBOARD_CONTRACT_HEADERS },
  { kind: "client", headers: CLIENT_HEADERS },
  { kind: "client", headers: PROSPECTION_HEADERS },
  { kind: "client", headers: DASHBOARD_CLIENT_HEADERS },
];

function rowHeaderScore(row: unknown[], expected: string[]): number {
  const cells = row
    .slice(0, IMPORT_LIMITS.maxColsPerRow)
    .map((value) => normalizeHeader(value));
  const wanted = expected.map((header) => normalizeHeader(header));
  return wanted.filter((header) => cells.includes(header)).length;
}

function looksLikeHeaderRow(row: unknown[]): boolean {
  return KNOWN_HEADER_SETS.some(
    ({ headers }) => rowHeaderScore(row, headers) >= Math.min(3, headers.length),
  );
}

function knownSectionKind(row: unknown[]): SectionKind | null {
  for (const { kind, headers } of KNOWN_HEADER_SETS) {
    if (rowHeaderScore(row, headers) >= Math.min(3, headers.length)) return kind;
  }
  return null;
}

function rowTexts(row: unknown[]): string[] {
  return row.map((value) => toText(value) ?? "");
}

function looksLikeSectionTitle(row: unknown[]): boolean {
  const filled = rowTexts(row).filter(Boolean);
  if (filled.length !== 1) return false;
  const text = normalizeHeader(filled[0]);
  return [
    "visita",
    "retorno",
    "alerta",
    "renovacao",
    "contrato",
    "cliente",
    "prospeccao",
    "dashboard",
    "lembrete",
    "calendario",
  ].some((token) => text.includes(token));
}

function hasLabel(labels: string[], tokens: string[]): boolean {
  return labels.some((label) => tokens.some((token) => label.includes(token)));
}

function inferSectionKind(labels: string[]): SectionKind {
  const text = labels.map((label) => normalizeHeader(label));
  const hasName = hasLabel(text, ["cliente", "nome", "razao social", "anunciante"]);
  if (!hasName) return "unknown";

  const eventScore = ["data agendada", "compromisso", "agenda", "semana"].filter(
    (token) => hasLabel(text, [token]),
  ).length;
  if (eventScore >= 2) return "event";

  const contractScore = [
    "contrato",
    "pi",
    "termino",
    "vigencia",
    "renovacao",
    "formato midia",
    "insercoes",
    "veiculacao",
    "valor mensal",
    "valor total",
    "dias restantes",
    "faixa de alerta",
  ].filter((token) => hasLabel(text, [token])).length;
  if (contractScore >= 2) return "contract";

  const clientScore = [
    "contato",
    "decisor",
    "whatsapp",
    "telefone",
    "vendedor",
    "situacao",
    "proxima acao",
    "email",
    "cnpj",
    "endereco",
    "historico",
  ].filter((token) => hasLabel(text, [token])).length;
  return clientScore >= 1 ? "client" : "unknown";
}

function readSectionRecords(
  matrix: Matrix,
  headerRow: number,
  headers: string[],
): Record<string, unknown>[] {
  const records: Record<string, unknown>[] = [];
  let blankStreak = 0;
  for (
    let i = headerRow + 1;
    i < matrix.length && records.length < IMPORT_LIMITS.maxRowsPerSheet;
    i++
  ) {
    const row = Array.isArray(matrix[i])
      ? matrix[i].slice(0, IMPORT_LIMITS.maxColsPerRow)
      : [];
    if (!row.some((value) => toText(value))) {
      blankStreak += 1;
      if (blankStreak >= 2) break;
      continue;
    }
    blankStreak = 0;
    if (looksLikeHeaderRow(row) || looksLikeSectionTitle(row)) break;
    const record: Record<string, unknown> = {};
    headers.forEach((header, index) => {
      if (header) record[header] = clampCellText(row[index] ?? null);
    });
    if (
      Object.values(record).some(
        (value) => value != null && String(value).trim() !== "",
      )
    ) {
      records.push(record);
    }
  }
  return records;
}

const sectionCache = new WeakMap<SheetMatrices, TableSection[]>();

function getSections(sheets: SheetMatrices): TableSection[] {
  const cached = sectionCache.get(sheets);
  if (cached) return cached;

  const sections: TableSection[] = [];
  for (const [sheet, matrix] of Object.entries(sheets)) {
    if (!Array.isArray(matrix)) continue;
    for (let i = 0; i < matrix.length; i++) {
      const row = Array.isArray(matrix[i]) ? matrix[i] : [];
      const labels = rowTexts(row).slice(0, IMPORT_LIMITS.maxColsPerRow);
      if (labels.filter(Boolean).length < 2) continue;
      const kind = knownSectionKind(row) ?? inferSectionKind(labels);
      if (kind === "unknown") continue;
      const records = readSectionRecords(matrix, i, labels);
      if (records.length === 0) continue;
      sections.push({ sheet, headerRow: i, kind, labels, records });
    }
  }

  sectionCache.set(sheets, sections);
  return sections;
}

/** Linhas brutas de todas as seções identificadas como clientes. */
export function collectClientRecords(
  sheets: SheetMatrices,
): Record<string, unknown>[] {
  return getSections(sheets)
    .filter((section) => section.kind === "client")
    .flatMap((section) => section.records);
}

/** Linhas brutas de todas as seções identificadas como contratos. */
export function collectContractRecords(
  sheets: SheetMatrices,
): Record<string, unknown>[] {
  return getSections(sheets)
    .filter((section) => section.kind === "contract")
    .flatMap((section) => section.records);
}

/** Linhas brutas de todas as seções identificadas como agenda/eventos. */
export function collectEventRecords(
  sheets: SheetMatrices,
): Record<string, unknown>[] {
  return getSections(sheets)
    .filter((section) => section.kind === "event")
    .flatMap((section) => section.records);
}

function buildClientFromAnyRow(row: Record<string, unknown>): ParsedClient | null {
  const name = toText(
    cell(
      row,
      "Nome Fantasia / Cliente",
      "Cliente / Anunciante",
      "Razão Social",
      "Cliente",
      "Nome",
    ),
  );
  if (!name) return null;
  const commercialStatus = toText(cell(row, "Situação Comercial", "Situação"));
  return {
    name,
    legalName: toText(cell(row, "Razão Social")),
    tradeName: toText(cell(row, "Nome Fantasia / Cliente", "Nome Fantasia")) ?? name,
    cnpj: toText(cell(row, "CNPJ / CPF", "CNPJ", "CPF")),
    address: toText(cell(row, "Endereço Completo", "Endereço")),
    phone: toText(
      cell(row, "Telefone / WhatsApp", "WhatsApp", "Telefone", "Contato / WhatsApp"),
    ),
    email: toText(cell(row, "E-mail", "Email")),
    contactName: toText(
      cell(row, "Contato Responsável", "Contato / Decisor", "Contato"),
    ),
    contactRole: toText(cell(row, "Cargo / Setor", "Cargo")),
    responsible: toText(
      cell(row, "Vendedor / Representante", "Responsável", "Vendedor"),
    ),
    offeredMediaType: toText(
      cell(row, "Tipo de Mídia Ofertada", "Formato Mídia", "Tipo de Mídia"),
    ),
    videoFrequency: videoFrequencyFromValue(cell(row, "Frequência Vídeo")),
    videoWeekday: videoWeekdayFromValue(cell(row, "Dias Vídeo")),
    videoMonthDay: videoMonthDayFromValue(cell(row, "Dia Vídeo Mensal")),
    lastContactAt: toDate(cell(row, "Data Último Contato", "Último Contato")),
    nextContactAt: toDate(
      cell(row, "Data Próximo Contato", "Próximo Contato", "Data do Próximo Contato"),
    ),
    nextAction: toText(cell(row, "Próxima Ação", "Ação Recomendada")),
    contactFrequencyDays: toInt(cell(row, "Prazo Retorno (Dias)")) ?? 14,
    nextActionDate: toDate(
      cell(row, "Data Próximo Retorno (Auto)", "Data Próxima Ação", "Data Agendada"),
    ),
    commercialStatus,
    contactType: toText(cell(row, "Tipo de Contato", "Tipo de Compromisso")),
    contractValue: toNumber(
      cell(
        row,
        "Valor Proposto (R$)",
        "Valor Proposto",
        "Valor Mensal (R$)",
        "Valor Mensal",
      ),
    ),
    contractTotalValue: toNumber(
      cell(
        row,
        "Valor Total / Valor Bruto",
        "Valor Total",
        "Valor Bruto",
        "Valor Total do Contrato",
      ),
    ),
    notes: toText(
      cell(
        row,
        "Histórico de Contatos / Detalhes do PI",
        "Histórico / Observações",
        "Histórico / Resumo da Visita",
        "Histórico / Detalhes",
        "Histórico",
        "Observações",
      ),
    ),
    contractStatus: deriveContractStatus(commercialStatus),
  };
}

function mergeClientRecords(
  existing: ParsedClient,
  incoming: ParsedClient,
): ParsedClient {
  return {
    ...existing,
    legalName: existing.legalName ?? incoming.legalName,
    tradeName: existing.tradeName ?? incoming.tradeName,
    cnpj: existing.cnpj ?? incoming.cnpj,
    address: existing.address ?? incoming.address,
    phone: existing.phone ?? incoming.phone,
    email: existing.email ?? incoming.email,
    contactName: existing.contactName ?? incoming.contactName,
    contactRole: existing.contactRole ?? incoming.contactRole,
    responsible: existing.responsible ?? incoming.responsible,
    offeredMediaType: existing.offeredMediaType ?? incoming.offeredMediaType,
    videoFrequency:
      incoming.videoFrequency === "monthly" ? "monthly" : existing.videoFrequency,
    videoWeekday: existing.videoWeekday || incoming.videoWeekday,
    videoMonthDay: existing.videoMonthDay ?? incoming.videoMonthDay,
    lastContactAt: latestDate(existing.lastContactAt, incoming.lastContactAt),
    nextContactAt: latestDate(existing.nextContactAt, incoming.nextContactAt),
    nextAction: existing.nextAction ?? incoming.nextAction,
    nextActionDate: latestDate(existing.nextActionDate, incoming.nextActionDate),
    commercialStatus: existing.commercialStatus ?? incoming.commercialStatus,
    contactType: existing.contactType ?? incoming.contactType,
    contractValue: existing.contractValue ?? incoming.contractValue,
    contractTotalValue:
      existing.contractTotalValue ?? incoming.contractTotalValue,
    notes: joinNotes(existing.notes, incoming.notes),
    contractStatus: deriveContractStatus(
      existing.commercialStatus ?? incoming.commercialStatus,
    ),
  };
}

export function parseClients(sheets: SheetMatrices): ParsedClient[] {
  const byName = new Map<string, ParsedClient>();
  for (const row of collectClientRecords(sheets)) {
    const parsed = buildClientFromAnyRow(row);
    if (!parsed) continue;
    const key = normalizeName(parsed.name);
    const existing = byName.get(key);
    byName.set(key, existing ? mergeClientRecords(existing, parsed) : parsed);
  }
  return Array.from(byName.values()).slice(0, IMPORT_LIMITS.maxClients);
}

function sectionMatches(section: TableSection, expected: string[]): boolean {
  return rowHeaderScore(section.labels, expected) >= Math.min(3, expected.length);
}

export function parseDashboardClients(sheets: SheetMatrices): ParsedClient[] {
  const byName = new Map<string, ParsedClient>();
  for (const section of getSections(sheets)) {
    if (!sectionMatches(section, DASHBOARD_CLIENT_HEADERS)) continue;
    for (const row of section.records) {
      const parsed = buildClientFromAnyRow(row);
      if (!parsed) continue;
      const key = normalizeName(parsed.name);
      const existing = byName.get(key);
      byName.set(key, existing ? mergeClientRecords(existing, parsed) : parsed);
    }
  }
  return Array.from(byName.values()).slice(0, IMPORT_LIMITS.maxClients);
}

function normalizeContractNumber(value: unknown): string | null {
  const text = toText(value);
  if (!text) return null;
  const normalized = normalizeHeader(text);
  if (!normalized) return null;
  // "PI", "PI - CANCELADO" e afins não são números de contrato.
  if (!/\d/.test(text) && /(^| )pi($| )/.test(normalized)) return null;
  return text;
}

function buildContractFromAnyRow(
  row: Record<string, unknown>,
  options: ContractImportOptions,
): ParsedContract | null {
  const clientName = toText(
    cell(row, "Cliente / Anunciante", "Cliente", "Anunciante"),
  );
  if (!clientName) return null;

  const rawNumber = toText(
    cell(
      row,
      "Nº Contrato / PI",
      "Nº PI / Contrato",
      "Número do Contrato",
      "Número",
      "Contrato",
      "PI",
    ),
  );
  const number = normalizeContractNumber(rawNumber);
  const durationMonths = toInt(cell(row, "Duração (Meses)", "Duração", "Meses"));
  const explicitStart = toDate(
    cell(row, "Data de Início", "Início", "Inicio", "Data Início"),
  );
  const explicitEnd = toDate(
    cell(
      row,
      "Data de Término (Auto)",
      "Data Término",
      "Data de Término",
      "Término",
      "Termino",
      "Vigência",
      "Vencimento",
    ),
  );
  const today = todayUtc();
  const fallbackMonths = Math.max(durationMonths ?? options.defaultMonths ?? 12, 1);
  const startDate =
    explicitStart ?? (explicitEnd ? addMonths(explicitEnd, -fallbackMonths) : today);
  const endDate = explicitEnd ?? addMonths(startDate, fallbackMonths);
  const startDateInferred = !explicitStart;
  const endDateInferred = !explicitEnd;

  const notes = toText(
    cell(
      row,
      "Observações de Veiculação",
      "Observações",
      "Ação Recomendada",
      "Histórico / Detalhes",
      "Histórico",
    ),
  );
  const visualStatus = normalizeHeader(toText(cell(row, "Status Visual", "Status")));
  const cancelled = normalizeHeader(
    `${rawNumber ?? ""} ${notes ?? ""} ${visualStatus}`,
  ).includes("cancel");
  const days = diffDays(endDate, today) ?? 0;
  const status =
    cancelled || days < 0
      ? "expired"
      : days <= 30 || visualStatus.includes("perto")
        ? "near_expiry"
        : "active";

  return {
    number,
    clientName,
    sellerName: toText(
      cell(row, "Vendedor Responsável", "Vendedor", "Responsável"),
    ),
    program: toText(
      cell(row, "Programa / Faixa", "Programa", "Produto / Programa", "Produto"),
    ),
    startDate,
    startDateInferred,
    durationMonths,
    endDate,
    endDateInferred,
    paymentStartDate: toDate(
      cell(
        row,
        "Data de Início do Pagamento",
        "Início do Pagamento",
        "Data Início Pagamento",
        "Data do Pagamento",
      ),
    ),
    mediaType:
      toText(cell(row, "Tipo de Mídia", "Formato Mídia", "Mídia", "Formato")) ??
      "Spot 30s",
    insertionsPerDay: toInt(
      cell(row, "Qtd. Inserções / Dia", "Inserções / Dia"),
    ),
    insertionsPerMonth: toInt(
      cell(row, "Total Inserções / Mês", "Inserções / Mês"),
    ),
    timeSlots: toText(cell(row, "Horários de Veiculação", "Horários")),
    value: toNumber(
      cell(
        row,
        "Valor Mensal (R$)",
        "Valor Mensal",
        "Valor Proposto (R$)",
        "Valor Proposto",
        "Valor",
      ),
    ),
    totalValue: toNumber(
      cell(row, "Valor Total / Valor Bruto", "Valor Total", "Valor Bruto"),
    ),
    paymentInfo: toText(
      cell(row, "Pagamento / Vencimento", "Pagamento", "Vencimento"),
    ),
    notes,
    status,
  };
}

function contractMergeKey(contract: ParsedContract): string {
  if (contract.number) {
    return `num:${normalizeName(contract.number)}|${normalizeName(contract.clientName)}`;
  }
  return [
    "row",
    normalizeName(contract.clientName),
    contract.startDate.toISOString().slice(0, 10),
    contract.endDate.toISOString().slice(0, 10),
    normalizeName(contract.mediaType),
    normalizeName(contract.program ?? ""),
    contract.value ?? "",
    normalizeName(contract.notes ?? ""),
  ].join("|");
}

function mergeContractRecords(
  existing: ParsedContract,
  incoming: ParsedContract,
): ParsedContract {
  const useIncomingStart =
    Boolean(existing.startDateInferred) && !incoming.startDateInferred;
  const useIncomingEnd =
    Boolean(existing.endDateInferred) && !incoming.endDateInferred;
  return {
    ...existing,
    number: existing.number ?? incoming.number,
    sellerName: existing.sellerName ?? incoming.sellerName,
    program: existing.program ?? incoming.program,
    startDate: useIncomingStart ? incoming.startDate : existing.startDate,
    startDateInferred: useIncomingStart
      ? incoming.startDateInferred
      : existing.startDateInferred,
    durationMonths: existing.durationMonths ?? incoming.durationMonths,
    endDate: useIncomingEnd ? incoming.endDate : existing.endDate,
    endDateInferred: useIncomingEnd
      ? incoming.endDateInferred
      : existing.endDateInferred,
    paymentStartDate: existing.paymentStartDate ?? incoming.paymentStartDate,
    mediaType:
      existing.mediaType && existing.mediaType !== "Spot 30s"
        ? existing.mediaType
        : incoming.mediaType,
    insertionsPerDay: existing.insertionsPerDay ?? incoming.insertionsPerDay,
    insertionsPerMonth:
      existing.insertionsPerMonth ?? incoming.insertionsPerMonth,
    timeSlots: existing.timeSlots ?? incoming.timeSlots,
    value: existing.value ?? incoming.value,
    totalValue: existing.totalValue ?? incoming.totalValue,
    paymentInfo: existing.paymentInfo ?? incoming.paymentInfo,
    notes: joinNotes(existing.notes, incoming.notes),
    status: existing.status,
  };
}

export type ContractImportOptions = {
  /** Meses usados quando a planilha não traz término nem duração. */
  defaultMonths?: number;
};

/** Decisão do usuário para um item da revisão guiada. */
export type ImportDecision = "import" | "skip" | "unknown";

/** Correções feitas pelo usuário em um item da revisão. */
export type ImportOverride = Record<string, string>;

export type ImportRunOptions = ContractImportOptions & {
  /** Decisão por item (`client:0`, `contract:0`). Padrão: importar. */
  decisions?: Record<string, ImportDecision>;
  /** Valores corrigidos por item antes de importar. */
  overrides?: Record<string, ImportOverride>;
};

export function parseContracts(
  sheets: SheetMatrices,
  options: ContractImportOptions = {},
): ParsedContract[] {
  const byKey = new Map<string, ParsedContract>();
  for (const row of collectContractRecords(sheets)) {
    const parsed = buildContractFromAnyRow(row, options);
    if (!parsed) continue;
    const key = contractMergeKey(parsed);
    const existing = byKey.get(key);
    byKey.set(key, existing ? mergeContractRecords(existing, parsed) : parsed);
  }
  return Array.from(byKey.values()).slice(0, IMPORT_LIMITS.maxContracts);
}

export function parseDashboardContracts(
  sheets: SheetMatrices,
  options: ContractImportOptions = {},
): ParsedContract[] {
  const byKey = new Map<string, ParsedContract>();
  for (const section of getSections(sheets)) {
    if (!sectionMatches(section, DASHBOARD_CONTRACT_HEADERS)) continue;
    for (const row of section.records) {
      const parsed = buildContractFromAnyRow(row, options);
      if (!parsed) continue;
      const key = contractMergeKey(parsed);
      const existing = byKey.get(key);
      byKey.set(key, existing ? mergeContractRecords(existing, parsed) : parsed);
    }
  }
  return Array.from(byKey.values()).slice(0, IMPORT_LIMITS.maxContracts);
}

function eventTypeFromLabel(label: string | null): ParsedEvent["type"] {
  const value = normalizeHeader(label);
  if (value.includes("pagamento")) return "payment";
  if (value.includes("renov") || value.includes("vencimento")) return "contract_expiry";
  if (value.includes("video")) return "video";
  if (value.includes("visita") || value.includes("retorno") || value.includes("follow")) return "contact";
  return "custom";
}

export function parseEvents(sheets: SheetMatrices): ParsedEvent[] {
  const rows = collectEventRecords(sheets);
  const events: ParsedEvent[] = [];

  for (const row of rows) {
    const start = toDate(cell(row, "Data Agendada"));
    const clientName = toText(cell(row, "Cliente / Anunciante"));
    if (!start || !clientName) continue;

    const typeLabel = toText(cell(row, "Tipo de Compromisso"));
    const contact = toText(cell(row, "Contato / WhatsApp"));
    const commercialStatus = toText(cell(row, "Situação Comercial"));
    const history = toText(cell(row, "Histórico / Detalhes"));
    const responsible = toText(cell(row, "Vendedor / Responsável"));
    const title = typeLabel ? `${typeLabel} — ${clientName}` : `Compromisso — ${clientName}`;
    const description = [
      responsible ? `Responsável: ${responsible}` : null,
      contact ? `Contato: ${contact}` : null,
      commercialStatus ? `Situação: ${commercialStatus}` : null,
      history,
    ]
      .filter(Boolean)
      .join("\n");

    events.push({
      start,
      type: eventTypeFromLabel(typeLabel),
      title,
      clientName,
      responsible,
      contact,
      commercialStatus,
      history,
      description: description || null,
    });
  }

  return events.slice(0, IMPORT_LIMITS.maxEvents);
}

export function formatDateBR(value: Date | string | null | undefined): string {
  const date = toDate(value);
  if (!date) return "";
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getUTCFullYear()}`;
}

export function weekdayName(value: Date | string | null | undefined): string {
  const date = toDate(value);
  if (!date) return "";
  return ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"][date.getUTCDay()];
}

export function weekOfMonthLabel(value: Date | string | null | undefined): string {
  const date = toDate(value);
  if (!date) return "";
  const monthName = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"][date.getUTCMonth()];
  const first = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
  const week = Math.ceil(((date.getTime() - first.getTime()) / 86400000 + first.getUTCDay() + 1) / 7);
  return `Sem ${week} - ${monthName}/${String(date.getUTCFullYear()).slice(-2)}`;
}

export function deadlineStatus(value: Date | string | null | undefined): string {
  const date = toDate(value);
  if (!date) return "Sem data";
  const days = diffDays(date) ?? 0;
  if (days === 0) return "HOJE";
  if (days < 0) return `Atrasado (${Math.abs(days)}d)`;
  return `Em ${days}d`;
}

export function visualContractStatus(endDate: Date | string | null | undefined, cancelled = false): string {
  if (cancelled) return "Vencido";
  const days = diffDays(toDate(endDate));
  if (days == null) return "";
  if (days < 0) return "Vencido";
  if (days <= 30) return "Perto de Vencer";
  return "Ativo";
}

export function renewalAlert(endDate: Date | string | null | undefined, cancelled = false): string {
  if (cancelled) return "CONTRATO CANCELADO";
  const days = diffDays(toDate(endDate));
  if (days == null) return "";
  if (days < 0) return "VENCIDO";
  if (days <= 5) return "ALERTA 5 DIAS";
  if (days <= 15) return "ALERTA 15 DIAS";
  if (days <= 30) return "ALERTA 30 DIAS";
  return "Vigente (>30d)";
}
