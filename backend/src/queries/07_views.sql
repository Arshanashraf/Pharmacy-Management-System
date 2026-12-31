-- ============================================================================
-- ADBMS Demonstration 07: PostgreSQL Views
-- Created in database/migrations/003_views.sql
-- ============================================================================

-- 1. View: medicine_inventory_summary
-- Purpose: Consolidates batch-level quantities, values, and prices per medicine,
--          separating sellable (non-expired) stock from expired stock.
SELECT * FROM medicine_inventory_summary ORDER BY medicine_name ASC LIMIT 15;

-- 2. View: low_stock_medicines
-- Purpose: Surfaces active medicines whose sellable stock is at or below reorder_level,
--          classifying each as 'low_stock' or 'out_of_stock'.
SELECT * FROM low_stock_medicines;

-- 3. View: monthly_sales_summary
-- Purpose: Pre-aggregated monthly sales metrics including revenue, COGS,
--          discounts, average order value, and estimated gross profit.
SELECT * FROM monthly_sales_summary;
