const { query } = require('../config/database');

module.exports.getSaleOrderSummary = function getSaleOrderSummary(filters = {}) {
  const {
    startDate = null,
    endDate = null,
    productType = null,
    gender = null,
    status = null,
    ageGroup = null,
    sortBy = 'latest',
  } = filters;

  const sql = `
    SELECT * FROM public.get_sale_order_summary(
      $1::DATE,
      $2::DATE,
      $3::TEXT,
      $4::TEXT,
      $5::TEXT,
      $6::TEXT,
      $7::TEXT
    )
  `;

  return query(sql, [
    startDate || null,
    endDate || null,
    productType || null,
    gender || null,
    status || null,
    ageGroup || null,
    sortBy || 'latest',
  ]).then((result) => result.rows);
};