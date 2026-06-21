type EvolutionRequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

type EvolutionConnectionStateResponse = {
  instance?: {
    instanceName?: string;
    state?: string;
  };
  state?: string;
  status?: string;
  connectionState?: string;
};

type CreateEvolutionInstanceParams = {
  instanceName: string;
  phone?: string | null;
};

type SendEvolutionTextMessageParams = {
  instanceName: string;
  number: string;
  text: string;
};

type EvolutionQrCodeResponse = {
  pairingCode?: string;
  code?: string;
  count?: number;
  base64?: string;
  qrcode?: {
    base64?: string;
    code?: string;
    pairingCode?: string;
  };
  qrCode?: string;
  qr?: string;
};

function getEvolutionApiUrl() {
  const apiUrl = process.env.EVOLUTION_API_URL;

  if (!apiUrl) {
    throw new Error("EVOLUTION_API_URL não configurada.");
  }

  return apiUrl.replace(/\/+$/, "");
}

function getEvolutionApiKey() {
  const apiKey = process.env.EVOLUTION_API_KEY;

  if (!apiKey) {
    throw new Error("EVOLUTION_API_KEY não configurada.");
  }

  return apiKey;
}

function getErrorMessageFromResponse(responseBody: unknown) {
  if (
    responseBody &&
    typeof responseBody === "object" &&
    "response" in responseBody
  ) {
    const response = (responseBody as { response?: unknown }).response;

    if (response && typeof response === "object" && "message" in response) {
      const message = (response as { message?: unknown }).message;

      if (typeof message === "string") return message;

      if (Array.isArray(message)) {
        return message.flat().join(" ");
      }
    }
  }

  if (
    responseBody &&
    typeof responseBody === "object" &&
    "message" in responseBody
  ) {
    const message = (responseBody as { message?: unknown }).message;

    if (typeof message === "string") return message;

    if (Array.isArray(message)) {
      return message.flat().join(" ");
    }
  }

  if (
    responseBody &&
    typeof responseBody === "object" &&
    "error" in responseBody
  ) {
    const error = (responseBody as { error?: unknown }).error;

    if (typeof error === "string") return error;
  }

  return "Erro ao comunicar com a Evolution API.";
}

function parseJsonSafely(value: string) {
  if (!value) return null;

  try {
    return JSON.parse(value) as unknown;
  } catch {
    return value;
  }
}

async function evolutionRequest<T>(
  path: string,
  options: EvolutionRequestOptions = {},
) {
  const apiUrl = getEvolutionApiUrl();
  const apiKey = getEvolutionApiKey();

  const response = await fetch(`${apiUrl}${path}`, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      apikey: apiKey,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store",
  });

  const responseText = await response.text();
  const responseBody = parseJsonSafely(responseText);

  if (!response.ok) {
    throw new Error(getErrorMessageFromResponse(responseBody));
  }

  return responseBody as T;
}

function isBase64Image(value: string) {
  return (
    value.startsWith("data:image/") ||
    value.startsWith("iVBOR") ||
    value.startsWith("/9j/")
  );
}

function normalizeQrCodeValue(value: string | null | undefined) {
  if (!value) return null;

  const cleanValue = value.trim();

  if (!cleanValue) return null;

  if (cleanValue.startsWith("data:image/")) {
    return cleanValue;
  }

  if (isBase64Image(cleanValue)) {
    return `data:image/png;base64,${cleanValue}`;
  }

  return cleanValue;
}

export function isWhatsAppIntegrationEnabled() {
  return process.env.WHATSAPP_INTEGRATION_ENABLED === "true";
}

export function normalizeWhatsAppNumber(value: string) {
  const digits = value.replace(/\D/g, "");

  if (!digits) return "";

  if (digits.startsWith("55")) {
    return digits;
  }

  return `55${digits}`;
}

export function isValidWhatsAppNumber(value: string) {
  const digits = normalizeWhatsAppNumber(value);

  return digits.length >= 12 && digits.length <= 14;
}

export function getEvolutionStateLabel(
  response: EvolutionConnectionStateResponse,
) {
  return (
    response.instance?.state ||
    response.connectionState ||
    response.state ||
    response.status ||
    "unknown"
  );
}

export function mapEvolutionStateToMenuziStatus(state: string) {
  const normalizedState = state.toLowerCase();

  if (
    normalizedState === "open" ||
    normalizedState === "connected" ||
    normalizedState === "connect"
  ) {
    return "connected";
  }

  if (
    normalizedState === "connecting" ||
    normalizedState === "qrcode" ||
    normalizedState === "qr"
  ) {
    return "connecting";
  }

  if (
    normalizedState === "close" ||
    normalizedState === "closed" ||
    normalizedState === "disconnected"
  ) {
    return "disconnected";
  }

  return "error";
}

export function extractEvolutionQrCode(response: unknown) {
  if (!response || typeof response !== "object") return null;

  const data = response as EvolutionQrCodeResponse;

  return (
    normalizeQrCodeValue(data.qrcode?.base64) ||
    normalizeQrCodeValue(data.qrcode?.code) ||
    normalizeQrCodeValue(data.qrCode) ||
    normalizeQrCodeValue(data.qr) ||
    normalizeQrCodeValue(data.base64) ||
    normalizeQrCodeValue(data.code) ||
    null
  );
}

export function extractEvolutionPairingCode(response: unknown) {
  if (!response || typeof response !== "object") return null;

  const data = response as EvolutionQrCodeResponse;

  return data.qrcode?.pairingCode || data.pairingCode || null;
}

export async function createEvolutionInstance({
  instanceName,
  phone,
}: CreateEvolutionInstanceParams) {
  const number = phone ? normalizeWhatsAppNumber(phone) : "";

  return evolutionRequest<unknown>("/instance/create", {
    method: "POST",
    body: {
      instanceName,
      integration: "WHATSAPP-BAILEYS",
      qrcode: false,
      number: number || undefined,
      rejectCall: true,
      msgCall:
        "Olá! Este número é utilizado para atendimento e notificações do restaurante.",
      groupsIgnore: true,
      alwaysOnline: false,
      readMessages: false,
      readStatus: false,
      syncFullHistory: false,
    },
  });
}

export async function connectEvolutionInstance(
  instanceName: string,
  phone?: string | null,
) {
  const number = phone ? normalizeWhatsAppNumber(phone) : "";
  const query = number ? `?number=${encodeURIComponent(number)}` : "";

  return evolutionRequest<unknown>(
    `/instance/connect/${encodeURIComponent(instanceName)}${query}`,
  );
}

export async function restartEvolutionInstance(instanceName: string) {
  return evolutionRequest<unknown>(
    `/instance/restart/${encodeURIComponent(instanceName)}`,
    {
      method: "PUT",
    },
  );
}

export async function logoutEvolutionInstance(instanceName: string) {
  return evolutionRequest<unknown>(
    `/instance/logout/${encodeURIComponent(instanceName)}`,
    {
      method: "DELETE",
    },
  );
}

export async function getEvolutionConnectionState(instanceName: string) {
  return evolutionRequest<EvolutionConnectionStateResponse>(
    `/instance/connectionState/${encodeURIComponent(instanceName)}`,
  );
}

export async function sendEvolutionTextMessage({
  instanceName,
  number,
  text,
}: SendEvolutionTextMessageParams) {
  return evolutionRequest<unknown>(
    `/message/sendText/${encodeURIComponent(instanceName)}`,
    {
      method: "POST",
      body: {
        number,
        text,
      },
    },
  );
}