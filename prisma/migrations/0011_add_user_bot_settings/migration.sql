-- Configurações do assistente (Raysse Bot) por usuário.
ALTER TABLE "User" ADD COLUMN "botName" TEXT NOT NULL DEFAULT 'Raysse Bot';
ALTER TABLE "User" ADD COLUMN "botInstructions" TEXT;
ALTER TABLE "User" ADD COLUMN "botWidgetEnabled" BOOLEAN NOT NULL DEFAULT true;
