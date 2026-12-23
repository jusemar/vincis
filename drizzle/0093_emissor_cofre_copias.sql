CREATE TABLE "emissor_cofre_copias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"chave" varchar(200) NOT NULL,
	"sha256" varchar(64) NOT NULL,
	"tamanho" integer NOT NULL,
	"abertura" varchar(16) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "emissor_cofre_copias_tamanho_valido" CHECK ("emissor_cofre_copias"."tamanho" > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "emissor_cofre_copias_sha256_unique" ON "emissor_cofre_copias" USING btree ("sha256");--> statement-breakpoint
CREATE INDEX "emissor_cofre_copias_created_idx" ON "emissor_cofre_copias" USING btree ("created_at");