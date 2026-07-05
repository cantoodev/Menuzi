"use client";

import { useCallback, useEffect, useState, type ElementType } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  History,
  Info,
  Link2,
  LogOut,
  MessageCircle,
  Plug,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Settings2,
  Smartphone,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { ContentCard } from "@/components/layout/content-card";
import { EmptyState } from "@/components/layout/empty-state";
import { PageHeader } from "@/components/layout/page-header";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type WarmupStatus =
  | "not_started"
  | "warming_up"
  | "completed"
  | "paused"
  | "restricted";

type WarmupChecklist = {
  businessProfileCompleted: boolean;
  businessPhotoLogoConfigured: boolean;
  businessNameDescriptionConfigured: boolean;
  manualConversationsDone: boolean;
  onlyOrderMessages: boolean;
  noPromotionalMessages: boolean;
};

type WhatsAppInstance = {
  id: string;
  company_id: string;
  instance_name: string;
  phone: string | null;
  status: string;
  last_qr_code?: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
  last_error: string | null;
  warmup_status?: WarmupStatus | null;
  warmup_started_at?: string | null;
  warmup_completed_at?: string | null;
  warmup_checklist?: Partial<WarmupChecklist> | null;
  daily_message_limit?: number | null;
  last_test_sent_at?: string | null;
  created_at: string;
  updated_at: string;
};

type WhatsAppSettings = {
  id: string;
  company_id: string;
  enabled: boolean;
  send_on_order_accepted: boolean;
  send_on_order_preparing: boolean;
  send_on_order_ready: boolean;
  send_on_order_out_for_delivery: boolean;
  send_on_order_finished: boolean;
  send_on_payment_confirmed: boolean;
  monthly_message_limit: number;
  greeting_enabled: boolean;
  greeting_message: string | null;
  greeting_send_menu_link: boolean;
  created_at: string;
  updated_at: string;
};

type WhatsAppLog = {
  id: string;
  event_type: string;
  to_phone: string;
  message: string;
  status: string;
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
};

type WhatsAppUsage = {
  available: boolean;
  plan_type: string;
  plan_label: string;
  monthly_limit: number;
  used: number;
  remaining: number;
  blocked_reason: string | null;
};

type OverviewResponse = {
  success?: boolean;
  instance: WhatsAppInstance | null;
  settings: WhatsAppSettings;
  usage?: WhatsAppUsage;
  logs: WhatsAppLog[];
  error?: string;
};

type InstanceActionResponse = {
  success?: boolean;
  instance?: WhatsAppInstance;
  qrCode?: string | null;
  pairingCode?: string | null;
  status?: string;
  provider_state?: string;
  error?: string;
};

const defaultSettings: WhatsAppSettings = {
  id: "",
  company_id: "",
  enabled: false,
  send_on_order_accepted: true,
  send_on_order_preparing: true,
  send_on_order_ready: true,
  send_on_order_out_for_delivery: true,
  send_on_order_finished: false,
  send_on_payment_confirmed: false,
  monthly_message_limit: 500,
  greeting_enabled: false,
  greeting_message: null,
  greeting_send_menu_link: true,
  created_at: "",
  updated_at: "",
};

const WHATSAPP_PRO_ACTIVE_TOAST =
  "WhatsApp integrado disponível apenas no plano Pro ativo.";

const WHATSAPP_PRO_ACTIVE_BLOCKED_MESSAGE =
  "WhatsApp integrado disponível apenas para empresas com plano Pro ativo. Durante o teste grátis, os demais recursos Pro ficam liberados, mas o WhatsApp exige assinatura ativa.";

const SAFE_TEST_DEFAULT_MESSAGE =
  "Olá! Esta é uma mensagem de teste do restaurante pelo Menuzi.\n\nQuando seu pedido for atualizado, você poderá receber avisos por aqui.";

const DEFAULT_GREETING_MESSAGE =
  "Olá! Seja bem-vindo ao {{restaurante}} 👋\n\nPara fazer seu pedido, acesse nosso cardápio digital:\n{{cardapio_link}}\n\nSe precisar de ajuda, nossa equipe já te responde por aqui.";


const defaultWarmupChecklist: WarmupChecklist = {
  businessProfileCompleted: false,
  businessPhotoLogoConfigured: false,
  businessNameDescriptionConfigured: false,
  manualConversationsDone: false,
  onlyOrderMessages: false,
  noPromotionalMessages: false,
};

const warmupChecklistItems: Array<{
  key: keyof WarmupChecklist;
  label: string;
  description: string;
}> = [
  {
    key: "businessProfileCompleted",
    label: "Perfil comercial completo",
    description: "O WhatsApp Business possui categoria, horário, endereço e descrição preenchidos.",
  },
  {
    key: "businessPhotoLogoConfigured",
    label: "Foto ou logo configurada",
    description: "O número usa uma imagem reconhecível do restaurante.",
  },
  {
    key: "businessNameDescriptionConfigured",
    label: "Nome e descrição conferidos",
    description: "O cliente consegue identificar claramente quem está enviando a mensagem.",
  },
  {
    key: "manualConversationsDone",
    label: "Conversas manuais realizadas",
    description: "O número já conversou manualmente com clientes reais antes das automações.",
  },
  {
    key: "onlyOrderMessages",
    label: "Uso apenas para pedidos",
    description: "As automações serão usadas somente para atualizações transacionais de pedidos.",
  },
  {
    key: "noPromotionalMessages",
    label: "Sem mensagens promocionais",
    description: "Não serão enviados cupons, campanhas ou disparos em massa por esta conexão.",
  },
];

function normalizeWarmupChecklist(
  value: Partial<WarmupChecklist> | null | undefined,
): WarmupChecklist {
  return {
    ...defaultWarmupChecklist,
    ...(value || {}),
  };
}

function getWarmupStatusLabel(status: WarmupStatus | null | undefined) {
  if (status === "completed") return "Aquecimento concluído";
  if (status === "warming_up") return "Em aquecimento";
  if (status === "paused") return "Aquecimento pausado";
  if (status === "restricted") return "Uso restrito";

  return "Aquecimento pendente";
}

function getWarmupStatusDescription(status: WarmupStatus | null | undefined) {
  if (status === "completed") {
    return "As automações de pedidos estão liberadas para esta conexão.";
  }

  if (status === "paused") {
    return "As automações estão pausadas por segurança. Revise a conexão antes de liberar novamente.";
  }

  if (status === "restricted") {
    return "A conexão foi marcada como restrita. As automações permanecem bloqueadas.";
  }

  return "Antes de liberar automações, confirme as boas práticas para reduzir risco de restrição do número.";
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return "-";

  return new Date(value).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getStatusLabel(status: string | null | undefined) {
  if (status === "connected") return "Conectado";
  if (status === "connecting") return "Conectando";
  if (status === "qrcode") return "Aguardando QR Code";
  if (status === "created") return "Criado";
  if (status === "disconnected") return "Desconectado";
  if (status === "error") return "Erro";

  return "Não configurado";
}

function getStatusDescription(status: string | null | undefined) {
  if (status === "connected") {
    return "O WhatsApp está conectado e pronto para enviar notificações.";
  }

  if (status === "qrcode" || status === "connecting") {
    return "Escaneie o QR Code pelo WhatsApp Business para concluir a conexão.";
  }

  if (status === "disconnected") {
    return "O WhatsApp está desconectado. Gere um novo QR Code para reconectar.";
  }

  if (status === "error") {
    return "Encontramos um erro na conexão. Tente reconectar a instância.";
  }

  return "Crie a conexão para vincular o WhatsApp desta empresa.";
}

function getStatusClasses(status: string | null | undefined) {
  if (status === "connected") {
    return "border-green-200 bg-green-50 text-green-700 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "connecting" || status === "qrcode" || status === "created") {
    return "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400";
  }

  if (status === "error") {
    return "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400";
  }

  return "border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300";
}

function WhatsAppStatusIcon({
  status,
}: {
  status: string | null | undefined;
}) {
  if (status === "connected") {
    return <CheckCircle2 className="h-5 w-5" />;
  }

  if (status === "error") {
    return <XCircle className="h-5 w-5" />;
  }

  if (status === "disconnected") {
    return <WifiOff className="h-5 w-5" />;
  }

  if (status === "qrcode" || status === "connecting") {
    return <QrCode className="h-5 w-5" />;
  }

  return <Clock className="h-5 w-5" />;
}

function getLogStatusClasses(status: string) {
  if (status === "sent") {
    return "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400";
  }

  if (status === "failed") {
    return "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400";
  }

  if (status === "skipped") {
    return "bg-yellow-50 text-yellow-700 dark:bg-yellow-500/10 dark:text-yellow-400";
  }

  return "bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300";
}

function getLogStatusLabel(status: string) {
  if (status === "sent") return "Enviado";
  if (status === "failed") return "Falhou";
  if (status === "skipped") return "Ignorado";

  return "Pendente";
}

function isQrCodeImage(value: string | null | undefined) {
  return Boolean(value?.startsWith("data:image/"));
}

function getUsagePercentage(usage: WhatsAppUsage | null) {
  if (!usage || usage.monthly_limit <= 0) return 0;

  return Math.min(Math.round((usage.used / usage.monthly_limit) * 100), 100);
}

export default function WhatsAppSettingsPage() {
  const [instance, setInstance] = useState<WhatsAppInstance | null>(null);
  const [settings, setSettings] = useState<WhatsAppSettings>(defaultSettings);
  const [usage, setUsage] = useState<WhatsAppUsage | null>(null);
  const [logs, setLogs] = useState<WhatsAppLog[]>([]);

  const [phone, setPhone] = useState("");
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);

  const [testPhone, setTestPhone] = useState("");
  const [testMessage, setTestMessage] = useState(SAFE_TEST_DEFAULT_MESSAGE);
  const [safeTestConfirmed, setSafeTestConfirmed] = useState(false);

  const [createConnectionModalOpen, setCreateConnectionModalOpen] =
    useState(false);
  const [qrCodeModalOpen, setQrCodeModalOpen] = useState(false);
  const [testMessageModalOpen, setTestMessageModalOpen] = useState(false);
  const [disconnectModalOpen, setDisconnectModalOpen] = useState(false);
  const [warmupModalOpen, setWarmupModalOpen] = useState(false);
  const [securityTipsModalOpen, setSecurityTipsModalOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [creatingConnection, setCreatingConnection] = useState(false);
  const [generatingQrCode, setGeneratingQrCode] = useState(false);
  const [restartingConnection, setRestartingConnection] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [completingWarmup, setCompletingWarmup] = useState(false);
  const [warmupChecklist, setWarmupChecklist] = useState<WarmupChecklist>(
    defaultWarmupChecklist,
  );

  const whatsappLocked = usage ? !usage.available : false;
  const warmupStatus = instance?.warmup_status || "not_started";
  const warmupCompleted = warmupStatus === "completed";
  const warmupBlocked =
    Boolean(instance) && usage?.available === true && !warmupCompleted;
  const automationsBlocked = whatsappLocked || warmupBlocked;
  const warmupChecklistCompleted = warmupChecklistItems.every((item) => {
    return warmupChecklist[item.key];
  });
  const warmupChecklistCompletedCount = warmupChecklistItems.filter((item) => {
    return warmupChecklist[item.key];
  }).length;
  const warmupChecklistTotal = warmupChecklistItems.length;
  const warmupProgressPercentage = Math.round(
    (warmupChecklistCompletedCount / warmupChecklistTotal) * 100,
  );
  const usagePercentage = getUsagePercentage(usage);

  const mergeInstance = useCallback(
    (nextInstance: WhatsAppInstance | null | undefined) => {
      if (nextInstance === undefined) return;

      setInstance((currentInstance) => {
        if (!nextInstance) return null;
        if (!currentInstance) return nextInstance;

        return {
          ...currentInstance,
          ...nextInstance,
        };
      });
    },
    [],
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);

    try {
      const response = await fetch("/api/whatsapp/overview", {
        cache: "no-store",
      });

      const result = (await response.json()) as OverviewResponse;

      if (!response.ok) {
        toast.error(result.error || "Erro ao carregar WhatsApp.");
        setLoading(false);
        return;
      }

      const normalizedSettings = result.settings
        ? {
            ...result.settings,
            send_on_order_finished: Boolean(result.settings.send_on_order_finished),
            send_on_payment_confirmed: false,
            greeting_enabled: Boolean(result.settings.greeting_enabled),
            greeting_message:
              result.settings.greeting_message || DEFAULT_GREETING_MESSAGE,
            greeting_send_menu_link:
              result.settings.greeting_send_menu_link !== false,
          }
        : defaultSettings;

      mergeInstance(result.instance);
      setSettings(normalizedSettings);
      setUsage(result.usage || null);
      setLogs(result.logs || []);

      if (result.instance) {
        setPhone(result.instance.phone || "");
        setQrCode(result.instance.last_qr_code || null);
        setWarmupChecklist(
          normalizeWarmupChecklist(result.instance.warmup_checklist),
        );
      } else {
        setWarmupChecklist(defaultWarmupChecklist);
      }

      setLoading(false);
    } catch {
      toast.error("Erro ao carregar WhatsApp.");
      setLoading(false);
    }
  }, [mergeInstance]);

  const refreshStatus = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!instance) return;

      if (!options?.silent) {
        setCheckingStatus(true);
      }

      try {
        const response = await fetch("/api/whatsapp/instance/status", {
          cache: "no-store",
        });

        const result = (await response.json()) as InstanceActionResponse;

        if (!response.ok) {
          if (!options?.silent) {
            toast.error(result.error || "Erro ao consultar status.");
          }

          setCheckingStatus(false);
          return;
        }

        if (result.instance) {
          mergeInstance(result.instance);

          if (result.instance.status === "connected") {
            setQrCode(null);
            setPairingCode(null);
            setQrCodeModalOpen(false);
          } else {
            setQrCode(result.instance.last_qr_code || qrCode);
          }
        }

        if (!options?.silent) {
          toast.success(
            `Status atualizado: ${getStatusLabel(
              result.instance?.status || result.status,
            )}`,
          );
        }
      } catch {
        if (!options?.silent) {
          toast.error("Erro ao consultar status.");
        }
      } finally {
        setCheckingStatus(false);
      }
    },
    [instance, mergeInstance, qrCode],
  );

  async function handleCreateConnection() {
    if (whatsappLocked) {
      toast.warning(WHATSAPP_PRO_ACTIVE_TOAST);
      return;
    }

    setCreatingConnection(true);

    const response = await fetch("/api/whatsapp/instance/create", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        phone,
      }),
    });

    const result = (await response.json()) as InstanceActionResponse;

    if (!response.ok) {
      toast.error(result.error || "Erro ao criar conexão WhatsApp.");
      setCreatingConnection(false);
      return;
    }

    if (result.instance) {
      mergeInstance(result.instance);
      setPhone(result.instance.phone || phone);
    }

    setQrCode(result.qrCode || result.instance?.last_qr_code || null);
    setPairingCode(result.pairingCode || null);
    setCreateConnectionModalOpen(false);

    if (result.qrCode || result.pairingCode) {
      setQrCodeModalOpen(true);
    }

    if (result.instance?.status === "connected") {
      toast.success("WhatsApp já está conectado.");
    } else {
      toast.success("Conexão criada. Escaneie o QR Code para conectar.");
    }

    await loadOverview();
    setCreatingConnection(false);
  }

  async function handleGenerateQrCode() {
    if (whatsappLocked) {
      toast.warning(WHATSAPP_PRO_ACTIVE_TOAST);
      return;
    }

    if (!instance) {
      toast.warning("Crie uma conexão WhatsApp primeiro.");
      return;
    }

    setGeneratingQrCode(true);

    const response = await fetch("/api/whatsapp/instance/connect", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const result = (await response.json()) as InstanceActionResponse;

    if (!response.ok) {
      toast.error(result.error || "Erro ao gerar QR Code.");
      setGeneratingQrCode(false);
      return;
    }

    if (result.instance) {
      mergeInstance(result.instance);
    }

    setQrCode(result.qrCode || result.instance?.last_qr_code || null);
    setPairingCode(result.pairingCode || null);
    setQrCodeModalOpen(true);

    toast.success("QR Code gerado.");
    setGeneratingQrCode(false);
  }

  async function handleRestartConnection() {
    if (whatsappLocked) {
      toast.warning(WHATSAPP_PRO_ACTIVE_TOAST);
      return;
    }

    if (!instance) {
      toast.warning("Crie uma conexão WhatsApp primeiro.");
      return;
    }

    setRestartingConnection(true);

    const response = await fetch("/api/whatsapp/instance/restart", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const result = (await response.json()) as InstanceActionResponse;

    if (!response.ok) {
      toast.error(result.error || "Erro ao reconectar WhatsApp.");
      setRestartingConnection(false);
      return;
    }

    if (result.instance) {
      mergeInstance(result.instance);
    }

    setQrCode(result.qrCode || result.instance?.last_qr_code || null);
    setPairingCode(result.pairingCode || null);
    setQrCodeModalOpen(true);

    toast.success("Reconexão iniciada.");
    setRestartingConnection(false);
  }

  async function handleDisconnect() {
    if (!instance) {
      toast.warning("Nenhuma conexão WhatsApp encontrada.");
      return;
    }

    setDisconnecting(true);

    const response = await fetch("/api/whatsapp/instance/logout", {
      method: "DELETE",
    });

    const result = (await response.json()) as InstanceActionResponse;

    if (!response.ok) {
      toast.error(result.error || "Erro ao desconectar WhatsApp.");
      setDisconnecting(false);
      return;
    }

    if (result.instance) {
      mergeInstance(result.instance);
    }

    setQrCode(null);
    setPairingCode(null);
    setDisconnectModalOpen(false);

    toast.success("WhatsApp desconectado.");
    setDisconnecting(false);
  }

  async function handleSendTest() {
    if (whatsappLocked) {
      toast.warning(WHATSAPP_PRO_ACTIVE_TOAST);
      return;
    }

    if (!instance?.instance_name) {
      toast.warning("Conecte uma instância antes do teste.");
      return;
    }

    if (instance.status !== "connected") {
      toast.warning("O WhatsApp precisa estar conectado para enviar teste.");
      return;
    }

    if (!testPhone.trim()) {
      toast.warning("Informe o WhatsApp para teste.");
      return;
    }

    if (!safeTestConfirmed) {
      toast.warning(
        "Confirme que este número já conversou com o WhatsApp da empresa antes de enviar o teste.",
      );
      return;
    }

    setSendingTest(true);

    const response = await fetch("/api/whatsapp/send-test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        instanceName: instance.instance_name,
        number: testPhone,
        message: testMessage,
        safeTestConfirmed,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      toast.error(result.error || "Erro ao enviar teste.");
      await loadOverview();
      setSendingTest(false);
      return;
    }

    toast.success("Mensagem de teste enviada.");
    setSafeTestConfirmed(false);
    setTestMessageModalOpen(false);
    await loadOverview();
    setSendingTest(false);
  }

  async function handleSaveSettings() {
    if (whatsappLocked) {
      toast.warning(WHATSAPP_PRO_ACTIVE_TOAST);
      return;
    }


    setSavingSettings(true);

    const payload: WhatsAppSettings = {
      ...settings,
      send_on_payment_confirmed: false,
    };

    const response = await fetch("/api/whatsapp/settings", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      toast.error(result.error || "Erro ao salvar automações.");
      setSavingSettings(false);
      return;
    }

    toast.success("Configurações salvas com sucesso.");
    setSettings({
      ...result.settings,
      send_on_order_finished: Boolean(result.settings.send_on_order_finished),
      send_on_payment_confirmed: false,
      greeting_enabled: Boolean(result.settings.greeting_enabled),
      greeting_message: result.settings.greeting_message || DEFAULT_GREETING_MESSAGE,
      greeting_send_menu_link: result.settings.greeting_send_menu_link !== false,
    });
    setSavingSettings(false);
  }

  function updateSetting<K extends keyof WhatsAppSettings>(
    key: K,
    value: WhatsAppSettings[K],
  ) {
    setSettings((currentSettings) => ({
      ...currentSettings,
      [key]: value,
    }));
  }

  function updateWarmupChecklist(key: keyof WarmupChecklist, checked: boolean) {
    setWarmupChecklist((currentChecklist) => ({
      ...currentChecklist,
      [key]: checked,
    }));
  }

  async function handleCompleteWarmup() {
    if (whatsappLocked) {
      toast.warning(WHATSAPP_PRO_ACTIVE_TOAST);
      return;
    }

    if (!instance) {
      toast.warning("Crie e conecte uma instância WhatsApp primeiro.");
      return;
    }

    if (!warmupChecklistCompleted) {
      toast.warning("Conclua todos os itens do checklist antes de liberar as automações.");
      return;
    }

    setCompletingWarmup(true);

    const response = await fetch("/api/whatsapp/instance/warmup/complete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        checklist: warmupChecklist,
      }),
    });

    const result = (await response.json()) as InstanceActionResponse;

    if (!response.ok) {
      toast.error(result.error || "Erro ao concluir aquecimento.");
      setCompletingWarmup(false);
      return;
    }

    if (result.instance) {
      mergeInstance(result.instance);
      setWarmupChecklist(
        normalizeWarmupChecklist(result.instance.warmup_checklist),
      );
    }

    toast.success("Aquecimento concluído. Automações liberadas.");
    setWarmupModalOpen(false);
    await loadOverview();
    setCompletingWarmup(false);
  }

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadOverview();
    }, 0);

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [loadOverview]);

  useEffect(() => {
    if (!instance) return;

    const intervalTime = instance.status === "connected" ? 15000 : 5000;

    const intervalId = window.setInterval(() => {
      void refreshStatus({ silent: true });
    }, intervalTime);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [instance, refreshStatus]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="WhatsApp"
        description="Disponível para empresas com plano Pro ativo. Conecte o WhatsApp da loja e automatize notificações essenciais do pedido."
      />

      {whatsappLocked && (
        <div className="rounded-3xl border border-orange-200 bg-orange-50 p-5 dark:border-orange-500/20 dark:bg-orange-500/10">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="flex items-center gap-2 text-sm font-bold text-orange-700 dark:text-orange-400">
                <AlertTriangle className="h-4 w-4" />
                WhatsApp integrado indisponível no plano atual
              </p>

              <p className="mt-1 text-sm leading-6 text-orange-700/80 dark:text-orange-300">
                {usage?.blocked_reason || WHATSAPP_PRO_ACTIVE_BLOCKED_MESSAGE}
              </p>
            </div>

            <a
              href="/upgrade"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Ver planos
            </a>
          </div>
        </div>
      )}

      {warmupBlocked && (
        <div className="rounded-3xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-500/20 dark:bg-blue-500/10">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-sm font-bold text-blue-700 dark:text-blue-400">
                <AlertTriangle className="h-4 w-4" />
                {getWarmupStatusLabel(warmupStatus)}
              </p>

              <p className="mt-1 max-w-3xl text-sm leading-6 text-blue-700/80 dark:text-blue-300">
                {getWarmupStatusDescription(warmupStatus)}
              </p>

              <div className="mt-4 max-w-xl">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-blue-700/80 dark:text-blue-300">
                  <span>Checklist de segurança</span>
                  <span>
                    {warmupChecklistCompletedCount}/{warmupChecklistTotal}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-blue-100 dark:bg-blue-500/10">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all"
                    style={{ width: `${warmupProgressPercentage}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
              <button
                type="button"
                onClick={() => setWarmupModalOpen(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700"
              >
                <CheckCircle2 className="h-4 w-4" />
                Abrir checklist
              </button>

              <button
                type="button"
                onClick={() => setSecurityTipsModalOpen(true)}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-white/80 px-4 text-sm font-semibold text-blue-700 transition hover:bg-white dark:border-blue-500/20 dark:bg-neutral-950/40 dark:text-blue-300 dark:hover:bg-neutral-950/70"
              >
                <Info className="h-4 w-4" />
                Boas práticas
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <ContentCard
            title="Conexão com WhatsApp"
            description="Gerencie a conexão da empresa sem sair do painel. Recurso liberado apenas no plano Pro ativo."
          >
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-950">
                <div className="flex items-start gap-4">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${getStatusClasses(
                      instance?.status,
                    )}`}
                  >
                    <WhatsAppStatusIcon status={instance?.status} />
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-semibold text-neutral-950 dark:text-neutral-50">
                        {loading
                          ? "Carregando..."
                          : getStatusLabel(instance?.status)}
                      </h2>

                      {instance?.status === "connected" && (
                        <span className="inline-flex rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700 dark:bg-green-500/10 dark:text-green-400">
                          Online
                        </span>
                      )}

                      {usage && (
                        <span className="inline-flex rounded-full bg-neutral-100 px-3 py-1 text-xs font-semibold text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                          {usage.plan_label}
                        </span>
                      )}
                    </div>

                    <p className="mt-1 max-w-2xl text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                      {getStatusDescription(instance?.status)}
                    </p>

                    {instance?.last_error && (
                      <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-400">
                        {instance.last_error}
                      </p>
                    )}

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <InfoBox
                        label="Instância"
                        value={instance?.instance_name || "Não criada"}
                      />

                      <InfoBox
                        label="Número conectado"
                        value={instance?.phone || "Não informado"}
                      />

                      <InfoBox
                        label="Conectado em"
                        value={formatDateTime(instance?.connected_at)}
                      />

                      <InfoBox
                        label="Atualizado em"
                        value={formatDateTime(instance?.updated_at)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-950">
                <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Ações rápidas
                </p>

                <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                  Use os botões abaixo para abrir as configurações de conexão.
                </p>

                <div className="mt-4 grid gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateConnectionModalOpen(true)}
                    disabled={whatsappLocked}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <Link2 className="h-4 w-4" />
                    {instance ? "Atualizar conexão" : "Criar conexão"}
                  </button>

                  <button
                    type="button"
                    onClick={handleGenerateQrCode}
                    disabled={generatingQrCode || !instance || whatsappLocked}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    <QrCode className="h-4 w-4" />
                    {generatingQrCode ? "Gerando..." : "QR Code"}
                  </button>

                  <button
                    type="button"
                    onClick={handleRestartConnection}
                    disabled={
                      restartingConnection || !instance || whatsappLocked
                    }
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    <RotateCcw
                      className={`h-4 w-4 ${
                        restartingConnection ? "animate-spin" : ""
                      }`}
                    />
                    {restartingConnection ? "Reconectando..." : "Reconectar"}
                  </button>

                  <button
                    type="button"
                    onClick={() => refreshStatus({ silent: false })}
                    disabled={checkingStatus || !instance}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800"
                  >
                    <RefreshCw
                      className={`h-4 w-4 ${
                        checkingStatus ? "animate-spin" : ""
                      }`}
                    />
                    Status
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSafeTestConfirmed(false);
                      setTestMessageModalOpen(true);
                    }}
                    disabled={
                      instance?.status !== "connected" || whatsappLocked
                    }
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 text-sm font-semibold text-green-700 transition hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-green-500/20 dark:bg-green-500/10 dark:text-green-400 dark:hover:bg-green-500/20"
                  >
                    <Send className="h-4 w-4" />
                    Teste seguro
                  </button>

                  {instance && (
                    <button
                      type="button"
                      onClick={() => setDisconnectModalOpen(true)}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 text-sm font-semibold text-red-700 transition hover:bg-red-100 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400 dark:hover:bg-red-500/20"
                    >
                      <LogOut className="h-4 w-4" />
                      Desconectar
                    </button>
                  )}
                </div>
              </div>
            </div>
          </ContentCard>

          <ContentCard
            title="Automações"
            description="Escolha os principais momentos do pedido que podem enviar WhatsApp automaticamente."
          >
            <div className="space-y-4">
              <label
                className={`flex items-center justify-between gap-4 rounded-2xl border p-4 ${
                  automationsBlocked
                    ? "border-neutral-200 bg-neutral-50 opacity-60 dark:border-neutral-800 dark:bg-neutral-950"
                    : "border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
                }`}
              >
                <div>
                  <p className="font-semibold text-neutral-950 dark:text-neutral-50">
                    Ativar automações
                  </p>

                  <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                    Quando ativo, o Menuzi enviará notificações conforme o fluxo
                    operacional do pedido.
                  </p>
                </div>

                <input
                  type="checkbox"
                  checked={settings.enabled}
                  disabled={automationsBlocked}
                  onChange={(event) =>
                    updateSetting("enabled", event.target.checked)
                  }
                  className="h-5 w-5 rounded border-neutral-300 accent-orange-500 disabled:cursor-not-allowed"
                />
              </label>

              {automationsBlocked && (
                <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
                  <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                    Automações bloqueadas
                  </p>

                  <p className="mt-1 text-sm leading-6 text-orange-700/80 dark:text-orange-300">
                    {whatsappLocked
                      ? "Ative uma assinatura Pro para liberar as mensagens automáticas de WhatsApp. O teste grátis não libera este recurso."
                      : "Conclua o aquecimento do número para liberar as mensagens automáticas de WhatsApp."}
                  </p>
                </div>
              )}

              <DisclosureSection
                title="Eventos automáticos"
                description="Configure somente os avisos realmente necessários para o cliente."
                defaultOpen
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <AutomationCheckbox
                    label="Pedido aceito"
                    description="Confirma que o restaurante aceitou o pedido."
                    checked={settings.send_on_order_accepted}
                    disabled={automationsBlocked}
                    onChange={(checked) =>
                      updateSetting("send_on_order_accepted", checked)
                    }
                  />

                  <AutomationCheckbox
                    label="Em preparo"
                    description="Avisa quando a cozinha iniciar o preparo."
                    checked={settings.send_on_order_preparing}
                    disabled={automationsBlocked}
                    onChange={(checked) =>
                      updateSetting("send_on_order_preparing", checked)
                    }
                  />

                  <AutomationCheckbox
                    label="Pedido pronto"
                    description="Avisa quando o pedido estiver pronto."
                    checked={settings.send_on_order_ready}
                    disabled={automationsBlocked}
                    onChange={(checked) =>
                      updateSetting("send_on_order_ready", checked)
                    }
                  />

                  <AutomationCheckbox
                    label="Saiu para entrega"
                    description="Avisa quando o pedido sair para entrega."
                    checked={settings.send_on_order_out_for_delivery}
                    disabled={automationsBlocked}
                    onChange={(checked) =>
                      updateSetting("send_on_order_out_for_delivery", checked)
                    }
                  />

                  <AutomationCheckbox
                    label="Pedido finalizado"
                    description="Envia agradecimento com link de avaliação."
                    checked={settings.send_on_order_finished}
                    disabled={automationsBlocked}
                    onChange={(checked) =>
                      updateSetting("send_on_order_finished", checked)
                    }
                  />
                </div>
              </DisclosureSection>

              <DisclosureSection
                title="Saudação automática"
                description="Responde a primeira mensagem do cliente no dia com o link do cardápio."
                defaultOpen={false}
              >
                <div className="space-y-4">
                  <label
                    className={`flex items-center justify-between gap-4 rounded-2xl border p-4 ${
                      whatsappLocked
                        ? "border-neutral-200 bg-neutral-50 opacity-60 dark:border-neutral-800 dark:bg-neutral-950"
                        : "border-neutral-200 bg-neutral-50 dark:border-neutral-800 dark:bg-neutral-950"
                    }`}
                  >
                    <span>
                      <span className="block text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        Ativar saudação automática
                      </span>

                      <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                        Quando um cliente chamar o WhatsApp da loja, o Menuzi
                        responde uma vez por dia com o cardápio digital.
                      </span>
                    </span>

                    <input
                      type="checkbox"
                      checked={settings.greeting_enabled}
                      disabled={whatsappLocked}
                      onChange={(event) =>
                        updateSetting("greeting_enabled", event.target.checked)
                      }
                      className="h-5 w-5 rounded border-neutral-300 accent-orange-500 disabled:cursor-not-allowed"
                    />
                  </label>

                  {warmupBlocked && !whatsappLocked && (
                    <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 text-sm leading-6 text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/10 dark:text-blue-300">
                      A saudação pode ser configurada agora, mas só será enviada
                      depois que o aquecimento do número estiver concluído.
                    </div>
                  )}

                  <label className="flex items-start gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                    <input
                      type="checkbox"
                      checked={settings.greeting_send_menu_link}
                      disabled={whatsappLocked}
                      onChange={(event) =>
                        updateSetting(
                          "greeting_send_menu_link",
                          event.target.checked,
                        )
                      }
                      className="mt-1 h-5 w-5 rounded border-neutral-300 accent-orange-500 disabled:cursor-not-allowed"
                    />

                    <span>
                      <span className="block text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                        Incluir link do cardápio digital
                      </span>

                      <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                        O Menuzi usa a variável {"{{cardapio_link}}"} ou adiciona
                        o link ao final da mensagem automaticamente.
                      </span>
                    </span>
                  </label>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                      Mensagem de saudação
                    </label>

                    <textarea
                      value={settings.greeting_message || DEFAULT_GREETING_MESSAGE}
                      disabled={whatsappLocked}
                      onChange={(event) =>
                        updateSetting("greeting_message", event.target.value)
                      }
                      rows={6}
                      className="w-full resize-none rounded-2xl border border-neutral-300 bg-white px-3 py-3 text-sm leading-6 text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                    />

                    <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                      Variáveis disponíveis: {"{{restaurante}}"}, {"{{cardapio_link}}"}, {"{{cliente}}"} e {"{{primeiro_nome}}"}.
                    </p>
                  </div>
                </div>
              </DisclosureSection>

              <DisclosureSection
                title="Mensagens padrão"
                description="Modelos transacionais usados pelo Menuzi."
                defaultOpen={false}
              >
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Padrão atual
                  </p>

                  <p className="mt-1 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
                    O Menuzi usa mensagens transacionais para cada etapa do pedido.
                    No evento de pedido finalizado, o sistema também pode enviar
                    o link de avaliação verificada para o cliente.
                  </p>
                </div>
              </DisclosureSection>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={savingSettings || whatsappLocked}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {savingSettings ? "Salvando..." : "Salvar configurações"}
                </button>
              </div>
            </div>
          </ContentCard>
        </div>

        <div className="space-y-4 xl:sticky xl:top-28 xl:self-start">
          <ContentCard title="Uso do mês">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    {usage?.plan_label || "Plano"}
                  </p>

                  <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    Controle mensal das mensagens enviadas automaticamente no plano Pro.
                  </p>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    usage?.available
                      ? "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400"
                      : "bg-orange-50 text-orange-700 dark:bg-orange-500/10 dark:text-orange-400"
                  }`}
                >
                  {usage?.available ? "Liberado" : "Bloqueado"}
                </span>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                  <span>Usadas</span>

                  <span>
                    {usage ? `${usage.used}/${usage.monthly_limit}` : "0/0"}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800">
                  <div
                    className="h-full rounded-full bg-orange-500 transition-all"
                    style={{ width: `${usagePercentage}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <UsageBox label="Limite" value={usage?.monthly_limit || 0} />
                <UsageBox label="Usadas" value={usage?.used || 0} />
                <UsageBox label="Restam" value={usage?.remaining || 0} />
              </div>
            </div>
          </ContentCard>

          <DisclosureSection
            title="Boas práticas"
            description="Orientações rápidas para reduzir risco de restrição."
            defaultOpen={false}
          >
            <div className="space-y-3">
              <SafetyTip
                title="Use apenas para pedidos"
                description="Evite promoções, cupons e disparos em massa nesta conexão."
              />

              <SafetyTip
                title="Teste com número conhecido"
                description="Envie teste apenas para quem já conversou com o WhatsApp da empresa."
              />

              <SafetyTip
                title="Perfil comercial completo"
                description="Foto, nome, descrição e endereço ajudam o cliente a reconhecer a loja."
              />

              <button
                type="button"
                onClick={() => setSecurityTipsModalOpen(true)}
                className="mt-1 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
              >
                <Info className="h-4 w-4" />
                Ver detalhes
              </button>
            </div>
          </DisclosureSection>

          <DisclosureSection
            title="Resumo da integração"
            description="Dados técnicos da conexão atual."
            defaultOpen={false}
          >
            <div className="space-y-3">
              <SummaryItem
                icon={Plug}
                label="Instância"
                value={instance?.instance_name || "Não vinculada"}
              />

              <SummaryItem
                icon={Smartphone}
                label="Número"
                value={instance?.phone || "Não informado"}
              />

              <SummaryItem
                icon={instance?.status === "connected" ? Wifi : WifiOff}
                label="Conexão"
                value={getStatusLabel(instance?.status)}
              />

              <SummaryItem
                icon={MessageCircle}
                label="Automação"
                value={
                  warmupBlocked
                    ? "Bloqueada no aquecimento"
                    : settings.enabled
                      ? "Ativa"
                      : "Desativada"
                }
              />

              <SummaryItem
                icon={AlertTriangle}
                label="Aquecimento"
                value={getWarmupStatusLabel(warmupStatus)}
              />

              <SummaryItem
                icon={Settings2}
                label="Última atualização"
                value={formatDateTime(instance?.updated_at)}
              />
            </div>
          </DisclosureSection>

          <DisclosureSection
            title="Últimos envios"
            description="Histórico recente de mensagens automáticas."
            defaultOpen={false}
          >
            {logs.length === 0 ? (
              <EmptyState
                icon={History}
                title="Nenhum envio registrado"
                description="As mensagens de teste e automações aparecerão aqui."
              />
            ) : (
              <div className="space-y-3">
                {logs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getLogStatusClasses(
                          log.status,
                        )}`}
                      >
                        {getLogStatusLabel(log.status)}
                      </span>

                      <span className="text-[11px] text-neutral-400 dark:text-neutral-500">
                        {formatDateTime(log.created_at)}
                      </span>
                    </div>

                    <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-neutral-400 dark:text-neutral-500">
                      {log.to_phone}
                    </p>

                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-neutral-600 dark:text-neutral-300">
                      {log.message}
                    </p>

                    {log.error_message && (
                      <p className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-500/10 dark:text-red-400">
                        {log.error_message}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </DisclosureSection>
        </div>
      </div>

      <Dialog
        open={createConnectionModalOpen}
        onOpenChange={setCreateConnectionModalOpen}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Conectar WhatsApp</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Informe o número da empresa. O Menuzi cria ou reutiliza a
              instância vinculada a esta empresa.
            </DialogDescription>
          </DialogHeader>

          {whatsappLocked ? (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
              <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                Recurso bloqueado
              </p>

              <p className="mt-1 text-sm leading-6 text-orange-700/80 dark:text-orange-300">
                O WhatsApp integrado está disponível apenas para empresas com
                plano Pro ativo. Durante o teste grátis, este recurso permanece
                bloqueado.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Número da empresa
                </label>

                <input
                  type="text"
                  placeholder="Ex: 31999999999 ou 5531999999999"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />

                <p className="mt-2 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                  Recomendado: usar um número com WhatsApp Business configurado
                  para o restaurante.
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={() => setCreateConnectionModalOpen(false)}
              disabled={creatingConnection}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleCreateConnection}
              disabled={creatingConnection || whatsappLocked}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Link2 className="h-4 w-4" />
              {creatingConnection ? "Criando..." : "Criar conexão"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={qrCodeModalOpen} onOpenChange={setQrCodeModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>QR Code do WhatsApp</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Abra o WhatsApp Business no celular, vá em Aparelhos conectados e
              escaneie o QR Code.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {qrCode && isQrCodeImage(qrCode) ? (
              <div className="flex justify-center rounded-2xl border border-neutral-200 bg-neutral-50 p-5 dark:border-neutral-800 dark:bg-neutral-900">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrCode}
                  alt="QR Code do WhatsApp"
                  className="h-64 w-64 rounded-xl object-contain"
                />
              </div>
            ) : qrCode ? (
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-700 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-300">
                {qrCode}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-6 text-center dark:border-neutral-700 dark:bg-neutral-900">
                <QrCode className="mx-auto h-8 w-8 text-neutral-400" />

                <p className="mt-2 text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                  Nenhum QR Code ativo
                </p>

                <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                  Clique em gerar QR Code para iniciar a conexão.
                </p>
              </div>
            )}

            {pairingCode && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 dark:border-blue-500/20 dark:bg-blue-500/10">
                <p className="text-xs text-blue-700/70 dark:text-blue-300">
                  Código de pareamento
                </p>

                <p className="mt-1 font-mono text-lg font-bold tracking-wider text-blue-700 dark:text-blue-400">
                  {pairingCode}
                </p>
              </div>
            )}
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={handleGenerateQrCode}
              disabled={generatingQrCode || !instance || whatsappLocked}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              <QrCode className="h-4 w-4" />
              {generatingQrCode ? "Gerando..." : "Gerar novo QR Code"}
            </button>

            <button
              type="button"
              onClick={() => refreshStatus({ silent: false })}
              disabled={checkingStatus || !instance}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${checkingStatus ? "animate-spin" : ""}`}
              />
              Verificar status
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={testMessageModalOpen}
        onOpenChange={(open) => {
          setTestMessageModalOpen(open);

          if (!open) {
            setSafeTestConfirmed(false);
          }
        }}
      >
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Enviar teste seguro</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Envie uma mensagem apenas para um número que já conversou com o
              WhatsApp da empresa.
            </DialogDescription>
          </DialogHeader>

          {whatsappLocked ? (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 dark:border-orange-500/20 dark:bg-orange-500/10">
              <p className="text-sm font-semibold text-orange-700 dark:text-orange-400">
                Recurso bloqueado
              </p>

              <p className="mt-1 text-sm leading-6 text-orange-700/80 dark:text-orange-300">
                O envio via WhatsApp está disponível apenas para empresas com
                plano Pro ativo. Durante o teste grátis, este recurso permanece
                bloqueado.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-500/20 dark:bg-yellow-500/10">
                <div className="flex gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-yellow-700 dark:text-yellow-400" />

                  <div>
                    <p className="text-sm font-semibold text-yellow-800 dark:text-yellow-300">
                      Teste com cuidado
                    </p>

                    <p className="mt-1 text-sm leading-6 text-yellow-800/80 dark:text-yellow-200">
                      Recomendado testar apenas com um número que já conversou
                      manualmente com este WhatsApp. Evite números aleatórios,
                      WhatsApp recém-criado ou mensagens genéricas repetidas.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  WhatsApp de destino
                </label>

                <input
                  type="text"
                  placeholder="Ex: 31999999999"
                  value={testPhone}
                  onChange={(event) => setTestPhone(event.target.value)}
                  className="h-11 w-full rounded-xl border border-neutral-300 bg-white px-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-neutral-700 dark:text-neutral-300">
                  Mensagem
                </label>

                <textarea
                  value={testMessage}
                  onChange={(event) => setTestMessage(event.target.value)}
                  rows={4}
                  className="w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-3 text-sm text-neutral-950 outline-none transition placeholder:text-neutral-400 focus:border-orange-500 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50 dark:placeholder:text-neutral-500"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-900">
                <input
                  type="checkbox"
                  checked={safeTestConfirmed}
                  onChange={(event) => setSafeTestConfirmed(event.target.checked)}
                  className="mt-1 h-5 w-5 rounded border-neutral-300 accent-orange-500"
                />

                <span>
                  <span className="block text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                    Confirmo que este número já conversou com o WhatsApp da empresa.
                  </span>

                  <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                    Essa confirmação ajuda a evitar testes artificiais que podem
                    aumentar o risco de restrição do número.
                  </span>
                </span>
              </label>
            </div>
          )}

          <DialogFooter>
            <button
              type="button"
              onClick={() => setTestMessageModalOpen(false)}
              disabled={sendingTest}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleSendTest}
              disabled={
                sendingTest ||
                instance?.status !== "connected" ||
                whatsappLocked ||
                !safeTestConfirmed
              }
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {sendingTest ? "Enviando..." : "Enviar teste seguro"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={warmupModalOpen} onOpenChange={setWarmupModalOpen}>
        <DialogContent className="max-w-2xl border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Checklist de aquecimento</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Confirme as boas práticas antes de liberar as automações de WhatsApp desta empresa.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/20 dark:bg-blue-500/10">
              <div className="flex items-center justify-between gap-4 text-sm font-semibold text-blue-700 dark:text-blue-300">
                <span>Progresso do aquecimento</span>
                <span>
                  {warmupChecklistCompletedCount}/{warmupChecklistTotal}
                </span>
              </div>

              <div className="mt-3 h-2 overflow-hidden rounded-full bg-blue-100 dark:bg-blue-500/10">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all"
                  style={{ width: `${warmupProgressPercentage}%` }}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {warmupChecklistItems.map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-start gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-900 dark:hover:bg-neutral-800"
                >
                  <input
                    type="checkbox"
                    checked={warmupChecklist[item.key]}
                    onChange={(event) =>
                      updateWarmupChecklist(item.key, event.target.checked)
                    }
                    className="mt-0.5 h-5 w-5 rounded border-neutral-300 accent-blue-600"
                  />

                  <span>
                    <span className="block text-sm font-semibold text-neutral-950 dark:text-neutral-50">
                      {item.label}
                    </span>

                    <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
                      {item.description}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setWarmupModalOpen(false)}
              disabled={completingWarmup}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Fechar
            </button>

            <button
              type="button"
              onClick={handleCompleteWarmup}
              disabled={!warmupChecklistCompleted || completingWarmup}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {completingWarmup ? "Liberando..." : "Liberar automações"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={securityTipsModalOpen} onOpenChange={setSecurityTipsModalOpen}>
        <DialogContent className="max-w-xl border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Boas práticas de segurança</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              Recomendações para usar notificações transacionais com menos risco operacional.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <SafetyTip
              title="Use o WhatsApp Business completo"
              description="Configure foto, nome, categoria, endereço, descrição e horário para deixar a loja reconhecível."
            />

            <SafetyTip
              title="Evite testes artificiais"
              description="Teste apenas com números que já conversaram manualmente com a empresa."
            />

            <SafetyTip
              title="Não envie promoções"
              description="Mantenha esta integração apenas para status de pedido: aceito, preparo, pronto, entrega e finalização."
            />

            <SafetyTip
              title="Respeite opt-in do cliente"
              description="O Menuzi só deve enviar automações quando o cliente aceitar receber atualizações no checkout."
            />
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setSecurityTipsModalOpen(false)}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-orange-500 px-4 text-sm font-semibold text-white transition hover:bg-orange-600"
            >
              Entendi
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={disconnectModalOpen} onOpenChange={setDisconnectModalOpen}>
        <DialogContent className="border-neutral-200 bg-white text-neutral-950 dark:border-neutral-800 dark:bg-neutral-950 dark:text-neutral-50">
          <DialogHeader>
            <DialogTitle>Desconectar WhatsApp</DialogTitle>

            <DialogDescription className="text-neutral-500 dark:text-neutral-400">
              O envio automático de mensagens ficará indisponível até uma nova
              conexão ser realizada.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-400">
            Tem certeza que deseja desconectar esta instância?
          </div>

          <DialogFooter>
            <button
              type="button"
              onClick={() => setDisconnectModalOpen(false)}
              disabled={disconnecting}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-300 bg-white px-4 text-sm font-medium text-neutral-700 transition hover:bg-neutral-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-300 dark:hover:bg-neutral-800"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleDisconnect}
              disabled={disconnecting}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogOut className="h-4 w-4" />
              {disconnecting ? "Desconectando..." : "Desconectar"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SafetyTip({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <p className="text-sm font-semibold text-neutral-950 dark:text-neutral-50">
        {title}
      </p>

      <p className="mt-1 text-xs leading-5 text-neutral-500 dark:text-neutral-400">
        {description}
      </p>
    </div>
  );
}

function InfoBox({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white px-3 py-2 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
      <p className="text-xs text-neutral-500 dark:text-neutral-400">{label}</p>

      <p className="mt-1 truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
        {value}
      </p>
    </div>
  );
}

function UsageBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-center dark:border-neutral-800 dark:bg-neutral-950">
      <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
        {label}
      </p>

      <p className="mt-1 text-sm font-bold text-neutral-950 dark:text-neutral-50">
        {value}
      </p>
    </div>
  );
}

function AutomationCheckbox({
  label,
  description,
  checked,
  disabled = false,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start justify-between gap-4 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 transition hover:bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-950 dark:hover:bg-neutral-900 ${
        disabled ? "cursor-not-allowed opacity-60" : ""
      }`}
    >
      <span>
        <span className="block text-sm font-semibold text-neutral-950 dark:text-neutral-50">
          {label}
        </span>

        <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
          {description}
        </span>
      </span>

      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 h-5 w-5 rounded border-neutral-300 accent-orange-500 disabled:cursor-not-allowed"
      />
    </label>
  );
}

function DisclosureSection({
  title,
  description,
  children,
  defaultOpen = false,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
      <button
        type="button"
        onClick={() => setOpen((currentValue) => !currentValue)}
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition hover:bg-neutral-50 dark:hover:bg-neutral-950"
      >
        <span>
          <span className="block text-sm font-semibold text-neutral-950 dark:text-neutral-50">
            {title}
          </span>

          {description && (
            <span className="mt-1 block text-xs leading-5 text-neutral-500 dark:text-neutral-400">
              {description}
            </span>
          )}
        </span>

        <ChevronDown
          className={`h-4 w-4 shrink-0 text-neutral-400 transition ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="border-t border-neutral-200 p-5 dark:border-neutral-800">
          {children}
        </div>
      )}
    </div>
  );
}

function SummaryItem({
  icon: Icon,
  label,
  value,
}: {
  icon: ElementType;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-orange-500 ring-1 ring-neutral-200 dark:bg-neutral-900 dark:ring-neutral-800">
        <Icon className="h-5 w-5" />
      </div>

      <div className="min-w-0">
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {label}
        </p>

        <p className="truncate text-sm font-semibold text-neutral-950 dark:text-neutral-50">
          {value}
        </p>
      </div>
    </div>
  );
}