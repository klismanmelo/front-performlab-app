-- Tela de boas-vindas (perfil + treinos padrão) para contas novas.
-- Quem já existia não passa por ela: fica marcado como concluído.
ALTER TABLE "users" ADD COLUMN     "onboardedAt" TIMESTAMP(3);

UPDATE "users" SET "onboardedAt" = "createdAt";
