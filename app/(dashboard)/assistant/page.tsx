import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { isAiConfigured } from "@/lib/ai";
import { PageHeader } from "@/components/layout/page-header";
import { BotChat } from "@/components/bot/bot-chat";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Bot, Lock, Settings, Sparkles } from "lucide-react";

export default async function AssistantPage() {
  const session = await auth();
  const userId = session!.user!.id as string;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { botName: true },
  });
  const botName = user?.botName?.trim() || "Raysse Bot";
  const configured = isAiConfigured();

  return (
    <div className="space-y-6">
      <PageHeader
        title={botName}
        description="Converse com o assistente sobre sua carteira de clientes, contratos e lembretes."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] motion-stagger">
        <Card className="min-w-0">
          <CardContent className="pt-6">
            <BotChat botName={botName} configured={configured} />
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <Bot className="h-4 w-4 text-primary" aria-hidden="true" />
                {botName}
                <Badge variant={configured ? "secondary" : "outline"} className="ml-auto font-normal">
                  {configured ? "IA ativa" : "Configuração pendente"}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p className="flex items-start gap-2">
                <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Acesso somente leitura: o assistente consulta seus dados, mas não altera nada.
              </p>
              <p className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                Responde sobre clientes, contratos, vídeos e lembretes da sua carteira.
              </p>
              <Link
                href="/settings?tab=bot"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <Settings className="h-4 w-4" aria-hidden="true" />
                Configurar o bot
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
