-- Discounts (docs/DATA-MODEL.md, D56): a percent on a product or on a whole brand. Additive.
-- AlterTable
ALTER TABLE "brands" ADD COLUMN     "discount_percent" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "discount_percent" INTEGER;

-- Raw CHECKs (docs/DATA-MODEL.md §2): whole percents up to 90.
ALTER TABLE "brands" ADD CONSTRAINT "brands_discount_percent_range" CHECK ("discount_percent" BETWEEN 0 AND 90);
ALTER TABLE "products" ADD CONSTRAINT "products_discount_percent_range" CHECK ("discount_percent" BETWEEN 0 AND 90);
