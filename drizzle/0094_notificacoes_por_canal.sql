CREATE TABLE "notificacao_envios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"destinatario_id" uuid NOT NULL,
	"evento" varchar(40) NOT NULL,
	"canal" varchar(20) NOT NULL,
	"recurso_id" uuid NOT NULL,
	"status" varchar(12) DEFAULT 'pendente' NOT NULL,
	"motivo" varchar(40),
	"tentativas" integer DEFAULT 0 NOT NULL,
	"primeira_tentativa_em" timestamp,
	"ultima_tentativa_em" timestamp,
	"proxima_tentativa_em" timestamp DEFAULT now() NOT NULL,
	"enviado_em" timestamp,
	"provedor_id" varchar(100),
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "notificacao_envios_status_valido" CHECK ("notificacao_envios"."status" in ('pendente', 'enviando', 'enviado', 'falhou', 'cancelado'))
);
--> statement-breakpoint
CREATE TABLE "notificacao_preferencias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" uuid NOT NULL,
	"evento" varchar(40) NOT NULL,
	"canal" varchar(20) NOT NULL,
	"ativo" boolean NOT NULL,
	"origem" varchar(20) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notificacao_envios" ADD CONSTRAINT "notificacao_envios_destinatario_id_usuarios_id_fk" FOREIGN KEY ("destinatario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacao_preferencias" ADD CONSTRAINT "notificacao_preferencias_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notificacao_envios_fato_unico" ON "notificacao_envios" USING btree ("destinatario_id","evento","canal","recurso_id");--> statement-breakpoint
CREATE INDEX "notificacao_envios_fila_idx" ON "notificacao_envios" USING btree ("canal","status","proxima_tentativa_em");--> statement-breakpoint
CREATE INDEX "notificacao_envios_ritmo_idx" ON "notificacao_envios" USING btree ("canal","ultima_tentativa_em");--> statement-breakpoint
CREATE UNIQUE INDEX "notificacao_preferencias_unica" ON "notificacao_preferencias" USING btree ("usuario_id","evento","canal");