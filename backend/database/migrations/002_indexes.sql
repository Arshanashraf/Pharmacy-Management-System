-- ============================================================================
-- Migration 002: Strategic Indexes for Query Performance
-- ============================================================================

-- Frequently searched medicine columns
CREATE INDEX IF NOT EXISTS idx_medicines_name ON medicines (name);
CREATE INDEX IF NOT EXISTS idx_medicines_name_lower ON medicines (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_medicines_generic_name ON medicines (generic_name);
CREATE INDEX IF NOT EXISTS idx_medicines_generic_lower ON medicines (LOWER(generic_name));
CREATE INDEX IF NOT EXISTS idx_medicines_barcode ON medicines (barcode);
CREATE INDEX IF NOT EXISTS idx_medicines_category_id ON medicines (category_id);
CREATE INDEX IF NOT EXISTS idx_medicines_manufacturer_id ON medicines (manufacturer_id);

-- Batch lookup and expiry monitoring
CREATE INDEX IF NOT EXISTS idx_batches_expiry_date ON medicine_batches (expiry_date);
CREATE INDEX IF NOT EXISTS idx_batches_medicine_id ON medicine_batches (medicine_id);
CREATE INDEX IF NOT EXISTS idx_batches_quantity ON medicine_batches (quantity);

-- Sales & Purchase reporting and joins
CREATE INDEX IF NOT EXISTS idx_sales_sale_date ON sales (sale_date DESC);
CREATE INDEX IF NOT EXISTS idx_sales_customer_id ON sales (customer_id);
CREATE INDEX IF NOT EXISTS idx_sales_user_id ON sales (user_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_sale_id ON sale_items (sale_id);
CREATE INDEX IF NOT EXISTS idx_sale_items_batch_id ON sale_items (medicine_batch_id);

CREATE INDEX IF NOT EXISTS idx_purchases_supplier_id ON purchases (supplier_id);
CREATE INDEX IF NOT EXISTS idx_purchases_purchase_date ON purchases (purchase_date DESC);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase_id ON purchase_items (purchase_id);
CREATE INDEX IF NOT EXISTS idx_purchase_items_batch_id ON purchase_items (medicine_batch_id);

-- Inventory movement timeline
CREATE INDEX IF NOT EXISTS idx_movements_batch_created
    ON inventory_movements (medicine_batch_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_movements_type ON inventory_movements (movement_type);
