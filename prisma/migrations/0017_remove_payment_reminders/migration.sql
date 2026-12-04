-- Pagamentos de contrato deixaram de gerar lembretes.
-- Remove os lembretes antigos gerados automaticamente.
DELETE FROM "Reminder" WHERE "type" = 'payment';
