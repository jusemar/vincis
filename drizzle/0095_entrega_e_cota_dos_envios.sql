ALTER TABLE "notificacao_envios" ADD COLUMN "entrega" varchar(12);--> statement-breakpoint
ALTER TABLE "notificacao_envios" ADD COLUMN "entrega_em" timestamp;--> statement-breakpoint
ALTER TABLE "notificacao_envios" ADD COLUMN "mensagens" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "notificacao_envios" ADD CONSTRAINT "notificacao_envios_entrega_valida" CHECK ("notificacao_envios"."entrega" is null or "notificacao_envios"."entrega" in ('atrasada', 'entregue', 'devolvida', 'falhou', 'reclamada'));