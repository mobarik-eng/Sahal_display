import express from 'express';
import { getDb, todayDateStr } from '../db.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';

const router = express.Router();

function dayOnly(str) {
  return String(str || '').slice(0, 10);
}

router.get('/summary', requireAuth, requireAdmin, async (req, res) => {
  const { startDate, endDate } = req.query;
  const db = await getDb();

  const today = todayDateStr();
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);
  const currentMonth = today.slice(0, 7);

  const effectiveStart = startDate || new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  const effectiveEnd = endDate || today;

  const [completedSales, expenses, openDebts, products, brands, categories, users, saleItems] = await Promise.all([
    db.collection('sales').find({ status: 'completed' }).toArray(),
    db.collection('expenses').find({}).toArray(),
    db.collection('debts').find({ status: { $in: ['unpaid', 'partial'] } }).toArray(),
    db.collection('products').find({ is_active: 1 }).toArray(),
    db.collection('brands').find({}).toArray(),
    db.collection('categories').find({}).toArray(),
    db.collection('users').find({}).toArray(),
    db.collection('sale_items').find({}).toArray(),
  ]);

  const totals = {
    total_sales: 0,
    total_cost: 0,
    gross_profit: 0,
    total_collected: 0,
    total_credit_sales: 0,
    sales_count: completedSales.length,
  };
  const dailySales = { amount: 0, profit: 0, count: 0 };
  const weeklySales = { amount: 0, profit: 0, count: 0 };
  const monthlySales = { amount: 0, profit: 0, count: 0 };
  const customSales = { total_sales: 0, total_cost: 0, gross_profit: 0, total_collected: 0, total_credit: 0, sales_count: 0 };

  const chartMap = new Map();
  const customSaleIds = new Set();

  for (const s of completedSales) {
    const amt = Number(s.total_amount || 0);
    const cost = Number(s.total_cost || 0);
    const profit = Number(s.profit_amount || 0);
    const paid = Number(s.paid_amount || 0);
    const credit = Number(s.credit_amount || 0);
    const d = dayOnly(s.created_at);

    totals.total_sales += amt;
    totals.total_cost += cost;
    totals.gross_profit += profit;
    totals.total_collected += paid;
    totals.total_credit_sales += credit;

    if (d === today) {
      dailySales.amount += amt;
      dailySales.profit += profit;
      dailySales.count += 1;
    }
    if (d >= weekAgo) {
      weeklySales.amount += amt;
      weeklySales.profit += profit;
      weeklySales.count += 1;
    }
    if (d.slice(0, 7) === currentMonth) {
      monthlySales.amount += amt;
      monthlySales.profit += profit;
      monthlySales.count += 1;
    }
    if (d >= effectiveStart && d <= effectiveEnd) {
      customSales.total_sales += amt;
      customSales.total_cost += cost;
      customSales.gross_profit += profit;
      customSales.total_collected += paid;
      customSales.total_credit += credit;
      customSales.sales_count += 1;
      customSaleIds.add(s.id);

      const prevDay = chartMap.get(d) || { day: d, sales: 0, profit: 0 };
      prevDay.sales += amt;
      prevDay.profit += profit;
      chartMap.set(d, prevDay);
    }
  }

  const totalExpenses = expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const customExpenses = expenses
    .filter((e) => {
      const d = dayOnly(e.expense_date);
      return d >= effectiveStart && d <= effectiveEnd;
    })
    .reduce((acc, e) => acc + Number(e.amount || 0), 0);

  const customerDebts = openDebts
    .filter((d) => d.debt_type === 'customer')
    .reduce((acc, d) => acc + Number(d.remaining_amount || 0), 0);
  const supplierDebts = openDebts
    .filter((d) => d.debt_type === 'supplier')
    .reduce((acc, d) => acc + Number(d.remaining_amount || 0), 0);

  const stockStats = {
    total_products: products.length,
    total_units: products.reduce((acc, p) => acc + Number(p.quantity || 0), 0),
    stock_value: products.reduce((acc, p) => acc + Number(p.quantity || 0) * Number(p.purchase_price || 0), 0),
    out_of_stock_count: products.filter((p) => p.quantity === 0).length,
    low_stock_count: products.filter((p) => p.quantity > 0 && p.quantity <= p.min_stock).length,
  };

  const chartSeries = Array.from(chartMap.values()).sort((a, b) => a.day.localeCompare(b.day));

  const topMap = new Map();
  for (const si of saleItems) {
    if (!customSaleIds.has(si.sale_id)) continue;
    const key = `${si.product_id}::${si.product_name}`;
    const prev = topMap.get(key) || {
      product_id: si.product_id,
      product_name: si.product_name,
      total_qty: 0,
      total_revenue: 0,
      total_profit: 0,
    };
    prev.total_qty += Number(si.quantity || 0);
    prev.total_revenue += Number(si.line_total || 0);
    prev.total_profit += Number(si.line_profit || 0);
    topMap.set(key, prev);
  }
  const topProducts = Array.from(topMap.values())
    .sort((a, b) => b.total_revenue - a.total_revenue)
    .slice(0, 6);

  const userMap = new Map(users.map((u) => [u.id, u.full_name]));
  const recentSales = [...completedSales]
    .sort((a, b) => (b.created_at !== a.created_at ? b.created_at.localeCompare(a.created_at) : b.id - a.id))
    .slice(0, 8)
    .map((s) => ({
      id: s.id,
      invoice_number: s.invoice_number,
      customer_name: s.customer_name,
      total_amount: s.total_amount,
      profit_amount: s.profit_amount,
      payment_method: s.payment_method,
      created_at: s.created_at,
      seller_name: userMap.get(s.seller_id) || null,
    }));

  const brandMap = new Map(brands.map((b) => [b.id, b.name]));
  const catMap = new Map(categories.map((c) => [c.id, c.name]));
  const lowStockProducts = products
    .filter((p) => p.quantity <= p.min_stock)
    .sort((a, b) => (a.quantity !== b.quantity ? a.quantity - b.quantity : a.name.localeCompare(b.name)))
    .slice(0, 10)
    .map((p) => ({
      id: p.id,
      name: p.name,
      quantity: p.quantity,
      min_stock: p.min_stock,
      brand_name: brandMap.get(p.brand_id) || null,
      category_name: catMap.get(p.category_id) || null,
    }));

  res.json({
    totals: {
      total_sales: totals.total_sales,
      total_cost: totals.total_cost,
      gross_profit: totals.gross_profit,
      total_expenses: totalExpenses,
      net_profit: totals.gross_profit - totalExpenses,
      total_collected: totals.total_collected,
      total_credit_sales: totals.total_credit_sales,
      sales_count: totals.sales_count,
    },
    periods: {
      daily: dailySales,
      weekly: weeklySales,
      monthly: monthlySales,
    },
    debts: {
      customer_debts: customerDebts,
      supplier_debts: supplierDebts,
    },
    stock: stockStats,
    custom_report: {
      start_date: effectiveStart,
      end_date: effectiveEnd,
      total_sales: customSales.total_sales,
      total_cost: customSales.total_cost,
      gross_profit: customSales.gross_profit,
      total_expenses: customExpenses,
      net_profit: customSales.gross_profit - customExpenses,
      total_collected: customSales.total_collected,
      total_credit: customSales.total_credit,
      sales_count: customSales.sales_count,
      chart: chartSeries,
      top_products: topProducts,
    },
    recent_sales: recentSales,
    low_stock_products: lowStockProducts,
  });
});

export default router;
