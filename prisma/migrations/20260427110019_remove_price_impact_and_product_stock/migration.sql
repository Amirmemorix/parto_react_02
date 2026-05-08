/*
  Warnings:

  - You are about to drop the column `priceImpact` on the `ProductRecipe` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ProductRecipe" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "productId" INTEGER NOT NULL,
    "inventoryItemId" INTEGER NOT NULL,
    "requiredAmount" BIGINT NOT NULL,
    "isOverhead" BOOLEAN NOT NULL DEFAULT false,
    "isOptional" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ProductRecipe_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "ProductRecipe_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ProductRecipe" ("id", "inventoryItemId", "isOptional", "isOverhead", "productId", "requiredAmount") SELECT "id", "inventoryItemId", "isOptional", "isOverhead", "productId", "requiredAmount" FROM "ProductRecipe";
DROP TABLE "ProductRecipe";
ALTER TABLE "new_ProductRecipe" RENAME TO "ProductRecipe";
CREATE UNIQUE INDEX "ProductRecipe_productId_inventoryItemId_key" ON "ProductRecipe"("productId", "inventoryItemId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
