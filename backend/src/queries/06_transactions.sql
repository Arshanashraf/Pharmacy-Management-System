-- ============================================================================
-- ADBMS Demonstration 06: Transactions & Row-Level Locking
-- Demonstrates: BEGIN, COMMIT, ROLLBACK, SELECT ... FOR UPDATE
-- These exact patterns are implemented in:
--   - backend/src/services/saleService.js
--   - backend/src/services/purchaseService.js
--   - backend/src/services/inventoryService.js
-- ============================================================================

-- 1. Example: Safe POS Sale Transaction (atomic deduction + audit movement)
BEGIN;

-- Lock the target batch row to prevent concurrent overselling race conditions
SELECT id, batch_number, quantity, selling_price, purchase_price, expiry_date
FROM medicine_batches
WHERE id = 1
FOR UPDATE;

-- Application verifies:
--   a) expiry_date > CURRENT_DATE  (otherwise ROLLBACK)
--   b) quantity >= requested_qty   (otherwise ROLLBACK)

INSERT INTO sales (invoice_number, customer_id, user_id, subtotal, discount, total_amount, payment_method, status)
VALUES ('INV-DEMO-9001', 1, 1, 19.98, 0.00, 19.98, 'card', 'completed');

-- Deduct stock atomically
UPDATE medicine_batches
SET quantity = quantity - 2
WHERE id = 1 AND quantity >= 2 AND expiry_date > CURRENT_DATE;

INSERT INTO inventory_movements (
    medicine_batch_id, movement_type, quantity, previous_quantity, new_quantity,
    reason, reference_type, user_id
)
VALUES (1, 'sale', 2, 14, 12, 'Demo transactional POS sale', 'sale', 1);

-- Use ROLLBACK for dry-run testing, or COMMIT to persist:
ROLLBACK;

-- 2. Example: Inventory Adjustment Transaction
BEGIN;

SELECT id, quantity FROM medicine_batches WHERE id = 2 FOR UPDATE;

UPDATE medicine_batches
SET quantity = quantity - 1
WHERE id = 2 AND quantity >= 1;

INSERT INTO inventory_movements (
    medicine_batch_id, movement_type, quantity, previous_quantity, new_quantity,
    reason, reference_type, user_id
)
VALUES (2, 'adjustment_out', 1, 85, 84, 'Damaged packaging write-off', 'adjustment', 1);

ROLLBACK;
