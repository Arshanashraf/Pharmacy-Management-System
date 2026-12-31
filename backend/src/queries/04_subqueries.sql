-- ============================================================================
-- ADBMS Demonstration 04: Subqueries (Scalar, Correlated, NOT EXISTS, IN)
-- ============================================================================

-- 1. Medicines priced above the overall average selling price (Scalar subquery)
SELECT
    m.name AS medicine_name,
    b.batch_number,
    b.selling_price,
    (SELECT ROUND(AVG(selling_price), 2) FROM medicine_batches) AS overall_avg_price,
    ROUND(b.selling_price - (SELECT AVG(selling_price) FROM medicine_batches), 2) AS diff_above_avg
FROM medicine_batches b
INNER JOIN medicines m ON m.id = b.medicine_id
WHERE b.selling_price > (SELECT AVG(selling_price) FROM medicine_batches)
ORDER BY b.selling_price DESC;

-- 2. Medicines with total stock below the average medicine stock level
SELECT
    mis.medicine_name,
    mis.category_name,
    mis.total_quantity,
    (SELECT ROUND(AVG(total_quantity), 1) FROM medicine_inventory_summary WHERE is_active = TRUE) AS avg_stock_per_medicine
FROM medicine_inventory_summary mis
WHERE mis.is_active = TRUE
  AND mis.total_quantity < (
      SELECT AVG(total_quantity)
      FROM medicine_inventory_summary
      WHERE is_active = TRUE
  )
ORDER BY mis.total_quantity ASC;

-- 3. Customers who have NEVER made a purchase (NOT EXISTS subquery)
SELECT
    c.id,
    c.full_name,
    c.phone,
    c.email,
    c.created_at::date AS registered_on
FROM customers c
WHERE NOT EXISTS (
    SELECT 1
    FROM sales s
    WHERE s.customer_id = c.id
      AND s.status = 'completed'
)
ORDER BY c.full_name ASC;

-- 4. Medicines that have NEVER been sold (NOT IN / NOT EXISTS subquery)
SELECT
    m.id,
    m.name AS medicine_name,
    m.generic_name,
    c.name AS category_name,
    mis.total_quantity,
    mis.expired_quantity
FROM medicines m
INNER JOIN categories c ON c.id = m.category_id
LEFT JOIN medicine_inventory_summary mis ON mis.medicine_id = m.id
WHERE m.is_active = TRUE
  AND NOT EXISTS (
      SELECT 1
      FROM sale_items si
      INNER JOIN medicine_batches b ON b.id = si.medicine_batch_id
      WHERE b.medicine_id = m.id
  )
ORDER BY m.name ASC;

-- 5. Suppliers with total purchase volume above average supplier spend
SELECT
    sp.id,
    sp.name AS supplier_name,
    SUM(p.total_amount) AS total_purchased
FROM suppliers sp
INNER JOIN purchases p ON p.supplier_id = sp.id AND p.status = 'confirmed'
GROUP BY sp.id, sp.name
HAVING SUM(p.total_amount) > (
    SELECT AVG(supplier_total)
    FROM (
        SELECT SUM(total_amount) AS supplier_total
        FROM purchases
        WHERE status = 'confirmed'
        GROUP BY supplier_id
    ) sub
)
ORDER BY total_purchased DESC;
