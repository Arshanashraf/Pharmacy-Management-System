const { query } = require('../config/db');
const { AppError } = require('../middleware/errorHandler');

async function listManufacturers() {
  const { rows } = await query(
    `SELECT mf.id, mf.name, mf.country, mf.website, mf.created_at,
            COUNT(m.id)::int AS medicine_count
     FROM manufacturers mf
     LEFT JOIN medicines m ON m.manufacturer_id = mf.id
     GROUP BY mf.id
     ORDER BY mf.name ASC`
  );
  return rows;
}

async function createManufacturer({ name, country, website }) {
  const { rows } = await query(
    `INSERT INTO manufacturers (name, country, website)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [name.trim(), country ? country.trim() : null, website ? website.trim() : null]
  );
  return rows[0];
}

async function deleteManufacturer(id) {
  const check = await query(
    'SELECT COUNT(*)::int AS cnt FROM medicines WHERE manufacturer_id = $1',
    [id]
  );
  if (check.rows[0].cnt > 0) {
    throw new AppError('Cannot delete manufacturer linked to existing medicines.', 409);
  }
  const { rowCount } = await query('DELETE FROM manufacturers WHERE id = $1', [id]);
  if (rowCount === 0) throw new AppError('Manufacturer not found.', 404);
  return { message: 'Manufacturer deleted successfully.' };
}

module.exports = { listManufacturers, createManufacturer, deleteManufacturer };
