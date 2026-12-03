/**
 * Cliente mínimo para provedores compatíveis com a API da OpenCode.
 * Agora configurado para usar o gateway da Render (freellmapi).
 * Pode ser usado também com qualquer outro endpoint compatível com OpenAI.
 */

export type ChatRole = "system" | "user" | "assistant";

export type ChatMessage = {
  role: ChatRole;
  content: string;
};

export type AiConfig = {
  apiKey: string;
  baseUrl: string;
  model: string;
};

// OpenCode Console (pay-as-you-go). Para o plano Go use:
// https://opencode.ai/inference/go/openai/v1
// Render/gateway personalizado: use a URL base fornecida.
const DEFAULT_BASE_URL = "https://freellmapi-n57l.onrender.com/v1";
// Se o modelo for free/da Render, note que a API pode ficar indisponível fora do contexto do freellmapi.
// Recomendado usar um modelo pago ou com crédito suficiente.
const DEFAULT_MODEL = "deepseek-v4.1-flash";

export function getAiConfig(): AiConfig | null {
  const apiKey = process.env.AI_API_KEY ?? process.env.OPENCODE_API_KEY ?? "";
  if (!apiKey.trim()) return null;
  return {
    apiKey: apiKey.trim(),
    baseUrl: (process.env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, ""),
    model: process.env.AI_MODEL || DEFAULT_MODEL,
  };
}

export function isAiConfigured() {
  return getAiConfig() !== null;
}

export class AiRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiRequestError";
  }
}

type ChatCompletionResponse = {
  choices?: { message?: { content?: string | null } }[];
  error?: { message?: string; type?: string; code?: string };
};

function friendlyError(status: number, detail: string) {
  if (status === 401) {
    return "A chave de API foi recusada. Confira a variável AI_API_KEY.";
  }
  if (status === 403) {
    return "O provedor recusou o acesso. Verifique se a chave tem créditos ou permissão.";
  }
  if (status === 404) {
    return "O endpoint ou modelo não foi encontrado. Verifique AI_BASE_URL e AI_MODEL.";
  }
  if (status === 429) {
    return "O limite de uso da IA foi atingido. Tente novamente mais tarde ou revise o plano do provedor.";
  }
  if (detail) return detail;
  return `O provedor de IA respondeu com erro ${status}.`;
}

export async function createChatCompletion(messages: ChatMessage[], config: AiConfig) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);

  try {
    const response = await fetch(`${config.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: 0.4,
        max_tokens: 4096,
        stream: false,
      }),
      signal: controller.signal,
    });

    const raw = await response.text();
    let payload: ChatCompletionResponse = {};
    try {
      payload = raw ? (JSON.parse(raw) as ChatCompletionResponse) : {};
    } catch {
      payload = {};
    }

    if (!response.ok) {
      throw new AiRequestError(
        friendlyError(response.status, payload.error?.message ?? raw.slice(0, 200)),
      );
    }

    const content = payload.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new AiRequestError("A IA não retornou uma resposta. Tente reformular a pergunta.");
    }
    return content;
  } catch (error) {
    if (error instanceof AiRequestError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiRequestError("A IA demorou demais para responder. Tente novamente.");
    }
    const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code) : "";
    if (code === "ECONNRESET" || code === "ECONNREFUSED" || code === "ETIMEDOUT" || code === "ENOTFOUND" || code === "EAI_AGAIN") {
      throw new AiRequestError("Não foi possível conectar ao provedor de IA. Verifique a conexão ou tente novamente.");
    }
    throw new AiRequestError("Não foi possível falar com o provedor de IA agora.");
  } finally {
    clearTimeout(timeout);
  }
}