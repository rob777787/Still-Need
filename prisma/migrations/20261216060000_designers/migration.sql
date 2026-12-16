-- Still Need for web designers: typed answers, projects and launch dates.
CREATE TYPE "ItemKind" AS ENUM ('FILE', 'TEXT');
ALTER TYPE "ActivityKind" ADD VALUE 'CLIENT_ANSWERED';
ALTER TABLE "Item" ADD COLUMN "kind" "ItemKind" NOT NULL DEFAULT 'FILE',
                   ADD COLUMN "answer" TEXT,
                   ADD COLUMN "answeredAt" TIMESTAMP(3);
ALTER TABLE "Client" ADD COLUMN "project" TEXT,
                     ADD COLUMN "dueDate" TIMESTAMP(3);
