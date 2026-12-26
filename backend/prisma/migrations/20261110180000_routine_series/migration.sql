-- Liga os trechos de uma mesma repetição. Só adiciona uma coluna opcional; nenhum dado é apagado.
-- AlterTable
ALTER TABLE "Routine" ADD COLUMN     "seriesId" TEXT;

-- CreateIndex
CREATE INDEX "Routine_userId_seriesId_idx" ON "Routine"("userId", "seriesId");
