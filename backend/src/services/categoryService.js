const { query } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

async function listCategories({ search = '' } = {}) {
  const params = [];
  let where = '';
  if (search.trim()) {
    params.push(`%${search.trim()}%`);
    where = `WHERE c.name ILIKE $1 OR COALESCE(c.description, '') ILIKE $1`;
  }

  const { rows } = await query(
    `SELECT c.id, c.name, c.description, c.created_at, c.updated_at,
            COUNT(m.id)::int AS medicine_count,
            COALESCE(SUM(mis.total_quantity), 0)::int AS total_units
     FROM categories c
     LEFT JOIN medicines m ON m.category_id = c.id
     LEFT JOIN medicine_inventory_summary mis ON mis.medicine_id = m.id
     ${where}
     GROUP BY c.id
     ORDER BY c.name ASC`,
    params
  );
  return rows;
}

async function getCategoryMedicines(id) {
  const cat = await query('SELECT * FROM categories WHERE id = $1', [id]);
  if (cat.rows.length === 0) {
    throw new AppError('Category not found.', 404);
  }
  const meds = await query(
    `SELECT * FROM medicine_inventory_summary WHERE category_id = $1 ORDER BY medicine_name ASC`,
    [id]
  );
  return { category: cat.rows[0], medicines: meds.rows };
}

async function createCategory({ name, description }) {
  const { rows } = await query(
    `INSERT INTO categories (name, description)
     VALUES ($1, $2)
     RETURNING id, name, description, created_at, updated_at`,
    [name.trim(), description ? description.trim() : null]
  );
  return rows[0];
}

async function updateCategory(id, { name, description }) {
  const { rows } = await query(
    `UPDATE categories
     SET name = $1, description = $2
     WHERE id = $3
     RETURNING id, name, description, created_at, updated_at`,
    [name.trim(), description ? description.trim() : null, id]
  );
  if (rows.length === 0) {
    throw new AppError('Category not found.', 404);
  }
  return rows[0];
}

async function deleteCategory(id) {
  const check = await query(
    'SELECT COUNT(*)::int AS cnt FROM medicines WHERE category_id = $1',
    [id]
  );
  if (check.rows[0].cnt > 0) {
    throw new AppError(
      `Cannot delete this category because ${check.rows[0].cnt} medicine(s) are assigned to it.`,
      409
    );
  }
  const { rowCount } = await query('DELETE FROM categories WHERE id = $1', [id]);
  if (rowCount === 0) {
    throw new AppError('Category not found.', 404);
  }
  return { message: 'Category deleted successfully.' };
}

module.exports = {
  listCategories,
  getCategoryMedicines,
  createCategory,
  updateCategory,
  deleteCategory,
};
