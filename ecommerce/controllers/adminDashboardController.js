const adminDashboardModel = require('../models/adminDashboardModel');

module.exports.getSaleOrderSummary = async function (req, res) {
  try {
    const {
      startDate,
      endDate,
      productType,
      gender,
      status,
      ageGroup,
      sortBy,
    } = req.query;

    const rows = await adminDashboardModel.getSaleOrderSummary({
      startDate,
      endDate,
      productType,
      gender,
      status,
      ageGroup,
      sortBy,
    });

    const summary =
      rows.length > 0
        ? {
            totalOrders: Number(rows[0].total_orders ?? rows[0].totalOrders ?? 0),
            totalRevenue: Number(rows[0].total_revenue ?? rows[0].totalRevenue ?? 0),
            totalCustomers: Number(rows[0].total_customers ?? rows[0].totalCustomers ?? 0),
            avgOrderValue: Number(rows[0].avg_order_value ?? rows[0].avgOrderValue ?? 0),
          }
        : {
            totalOrders: 0,
            totalRevenue: 0,
            totalCustomers: 0,
            avgOrderValue: 0,
          };

    return res.status(200).json({
      success: true,
      summary,
      rows,
    });
  } catch (err) {
    console.error('Error fetching sale order summary:', err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Failed to retrieve sales order summary.',
    });
  }
};