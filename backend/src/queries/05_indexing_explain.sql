-- ============================================================================
-- ADBMS Demonstration 05: Indexing & EXPLAIN ANALYZE
-- Execute these queries inside psql or pgAdmin to inspect actual PostgreSQL
-- query execution plans on your dataset.
-- Note: On small seeded tables (~34–50 rows), PostgreSQL's planner may prefer
-- Seq Scan because reading 1 heap page is cheaper than traversing an index.
-- Disable sequential scans temporarily ONLY for demonstrating index usage:
--   SET enable_seqscan = off;
--   ... run EXPLAIN ANALYZE ...
--   SET enable_seqscan = on;
-- ============================================================================

-- Key Indexes created in database/migrations/002_indexes.sql:
--   idx_medicines_name          ON medicines (name)
--   idx_medicines_name_lower    ON medicines (LOWER(name))
--   idx_medicines_generic_name  ON medicines (generic_name)
--   idx_medicines_barcode       ON medicines (barcode)
--   idx_medicines_category_id   ON medicines (category_id)
--   idx_batches_expiry_date     ON medicine_batches (expiry_date)
--   idx_sales_sale_date         ON sales (sale_date DESC)
--   idx_purchases_supplier_id   ON purchases (supplier_id)

-- 1. List all indexes on MediFlow tables
SELECT
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 2. Barcode lookup (POS scanner query)
EXPLAIN ANALYZE
SELECT id, name, generic_name, barcode
FROM medicines
WHERE barcode = '890100100101';

-- 3. Case-insensitive medicine name lookup
EXPLAIN ANALYZE
SELECT id, name, generic_name
FROM medicines
WHERE LOWER(name) LIKE 'amox%';

-- 4. Expiring batches range scan
EXPLAIN ANALYZE
SELECT id, medicine_id, batch_number, quantity, expiry_date
FROM medicine_batches
WHERE expiry_date <= CURRENT_DATE + INTERVAL '60 days'
ORDER BY expiry_date ASC;

-- 5. Sales date range scan
EXPLAIN ANALYZE
SELECT invoice_number, sale_date, total_amount
FROM sales
WHERE sale_date >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY sale_date DESC;

-- 6. Supplier purchase history lookup
EXPLAIN ANALYZE
SELECT purchase_number, purchase_date, total_amount
FROM purchases
WHERE supplier_id = 1;
