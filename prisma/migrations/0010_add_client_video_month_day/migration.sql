-- Dia do mês escolhido para o vídeo mensal (1-31).
-- Nulo mantém o comportamento legado baseado em "lastVideoSentAt".
ALTER TABLE "Client" ADD COLUMN "videoMonthDay" INTEGER;
