import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { query } from '../config/db.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';

// Dashboard summary cards + chart datasets.
export const dashboard = asyncHandler(async (_req, res) => {
  const [revenue, customers, products, orders, pending, lowStock] = await Promise.all([
    query("SELECT COALESCE(SUM(total),0)::numeric(14,2) AS v FROM orders WHERE payment_status = 'paid'"),
    query('SELECT COUNT(*)::int AS v FROM customers'),
    query('SELECT COUNT(*)::int AS v FROM products'),
    query('SELECT COUNT(*)::int AS v FROM orders'),
    query("SELECT COUNT(*)::int AS v FROM orders WHERE order_status = 'pending'"),
    query('SELECT COUNT(*)::int AS v FROM inventory WHERE quantity_on_hand <= minimum_stock'),
  ]);

  const dailySales = await query(
    `SELECT to_char(created_at::date, 'YYYY-MM-DD') AS date, COALESCE(SUM(total),0)::numeric(14,2) AS total
     FROM orders WHERE created_at > now() - interval '14 days'
     GROUP BY created_at::date ORDER BY created_at::date`);

  const monthlySales = await query(
    `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COALESCE(SUM(total),0)::numeric(14,2) AS total
     FROM orders WHERE created_at > now() - interval '12 months'
     GROUP BY date_trunc('month', created_at) ORDER BY date_trunc('month', created_at)`);

  const ordersByStatus = await query(
    `SELECT order_status AS status, COUNT(*)::int AS count FROM orders GROUP BY order_status`);

  const bestSellers = await query(
    `SELECT oi.product_name AS name, SUM(oi.quantity)::int AS qty, SUM(oi.line_total)::numeric(14,2) AS revenue
     FROM order_items oi GROUP BY oi.product_name ORDER BY qty DESC LIMIT 5`);

  const customerGrowth = await query(
    `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, COUNT(*)::int AS count
     FROM customers WHERE created_at > now() - interval '12 months'
     GROUP BY date_trunc('month', created_at) ORDER BY date_trunc('month', created_at)`);

  const recentOrders = await query(
    `SELECT o.id, o.order_number, o.total, o.order_status, o.created_at, c.full_name AS customer_name
     FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
     ORDER BY o.created_at DESC LIMIT 8`);

  res.json({
    data: {
      cards: {
        total_revenue: Number(revenue.rows[0].v),
        total_customers: customers.rows[0].v,
        total_products: products.rows[0].v,
        total_orders: orders.rows[0].v,
        pending_orders: pending.rows[0].v,
        low_stock_alerts: lowStock.rows[0].v,
      },
      daily_sales: dailySales.rows,
      monthly_sales: monthlySales.rows,
      orders_by_status: ordersByStatus.rows,
      best_sellers: bestSellers.rows,
      customer_growth: customerGrowth.rows,
      recent_orders: recentOrders.rows,
    },
  });
});

// Sales report data (date range optional).
async function fetchSalesRows(from, to) {
  const params = [];
  const conds = ["o.payment_status = 'paid'"];
  if (from) { params.push(from); conds.push(`o.created_at >= $${params.length}`); }
  if (to) { params.push(to); conds.push(`o.created_at <= $${params.length}`); }
  const { rows } = await query(
    `SELECT o.order_number, c.full_name AS customer, o.total, o.payment_method, o.order_status,
            to_char(o.created_at, 'YYYY-MM-DD') AS date
     FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
     WHERE ${conds.join(' AND ')} ORDER BY o.created_at DESC`,
    params,
  );
  return rows;
}

export const salesReport = asyncHandler(async (req, res) => {
  const rows = await fetchSalesRows(req.query.from, req.query.to);
  const total = rows.reduce((s, r) => s + Number(r.total), 0);
  res.json({ data: rows, total });
});

export const exportSalesExcel = asyncHandler(async (req, res) => {
  const rows = await fetchSalesRows(req.query.from, req.query.to);
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Sales');
  ws.columns = [
    { header: 'Order #', key: 'order_number', width: 22 },
    { header: 'Customer', key: 'customer', width: 28 },
    { header: 'Date', key: 'date', width: 14 },
    { header: 'Payment', key: 'payment_method', width: 16 },
    { header: 'Status', key: 'order_status', width: 14 },
    { header: 'Total (RWF)', key: 'total', width: 16 },
  ];
  ws.getRow(1).font = { bold: true };
  rows.forEach((r) => ws.addRow(r));
  ws.addRow({});
  ws.addRow({ customer: 'TOTAL', total: rows.reduce((s, r) => s + Number(r.total), 0) }).font = { bold: true };

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="sales-report.xlsx"');
  await wb.xlsx.write(res);
  res.end();
});

export const exportSalesPdf = asyncHandler(async (req, res) => {
  const rows = await fetchSalesRows(req.query.from, req.query.to);
  const total = rows.reduce((s, r) => s + Number(r.total), 0);
  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename="sales-report.pdf"');
  doc.pipe(res);

  doc.fontSize(18).fillColor('#6F4E37').text('Impexcor Coffee — Sales Report', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).fillColor('#000').text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
  doc.moveDown();

  doc.fontSize(10);
  rows.forEach((r) => {
    doc.text(`${r.date}  ${r.order_number}  ${r.customer || '-'}  ${r.payment_method || '-'}  ${r.order_status}  ${Number(r.total).toLocaleString()} RWF`);
  });
  doc.moveDown();
  doc.fontSize(12).fillColor('#6F4E37').text(`Total Revenue: ${total.toLocaleString()} RWF`, { align: 'right' });
  doc.end();
});

// Invoice PDF for a single order.
export const orderInvoicePdf = asyncHandler(async (req, res) => {
  const { rows } = await query(
    `SELECT o.*, c.full_name AS customer_name, c.email AS customer_email, c.phone AS customer_phone
     FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE o.id = $1`, [req.params.id]);
  const order = rows[0];
  if (!order) throw ApiError.notFound('Order not found');
  const items = await query('SELECT * FROM order_items WHERE order_id = $1', [order.id]);

  const qrDataUrl = await QRCode.toDataURL(order.order_number);
  const qrBuffer = Buffer.from(qrDataUrl.split(',')[1], 'base64');

  const doc = new PDFDocument({ margin: 40, size: 'A4' });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="invoice-${order.order_number}.pdf"`);
  doc.pipe(res);

  doc.fontSize(20).fillColor('#6F4E37').text('IMPEXCOR COFFEE', 40, 40);
  doc.fontSize(10).fillColor('#000').text('Specialty Coffee — Rwanda', 40, 65);
  doc.image(qrBuffer, 470, 40, { width: 80 });
  doc.moveDown(3);

  doc.fontSize(14).text(`Invoice — ${order.order_number}`);
  doc.fontSize(10).text(`Date: ${new Date(order.created_at).toLocaleDateString()}`);
  doc.text(`Customer: ${order.customer_name || '-'} (${order.customer_email || '-'})`);
  doc.text(`Shipping: ${order.shipping_address || '-'}`);
  doc.text(`Payment: ${order.payment_method} — ${order.payment_status}`);
  doc.moveDown();

  doc.font('Helvetica-Bold').text('Item                         Qty     Unit         Total');
  doc.font('Helvetica');
  items.rows.forEach((it) => {
    doc.text(`${(it.product_name || '').padEnd(28).slice(0, 28)} ${String(it.quantity).padStart(3)}   ${Number(it.unit_price).toLocaleString().padStart(10)}   ${Number(it.line_total).toLocaleString().padStart(10)}`);
  });
  doc.moveDown();
  doc.text(`Subtotal: ${Number(order.subtotal).toLocaleString()} RWF`, { align: 'right' });
  doc.text(`Discount: ${Number(order.discount).toLocaleString()} RWF`, { align: 'right' });
  doc.font('Helvetica-Bold').text(`Total: ${Number(order.total).toLocaleString()} RWF`, { align: 'right' });
  doc.end();
});

// QR code (PNG) for an order number.
export const orderQrCode = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT order_number FROM orders WHERE id = $1', [req.params.id]);
  if (!rows[0]) throw ApiError.notFound('Order not found');
  const png = await QRCode.toBuffer(rows[0].order_number, { width: 240 });
  res.setHeader('Content-Type', 'image/png');
  res.send(png);
});

// Audit log viewer.
export const listAuditLogs = asyncHandler(async (_req, res) => {
  const { rows } = await query(
    `SELECT a.*, u.full_name AS user_name FROM audit_logs a
     LEFT JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT 200`);
  res.json({ data: rows });
});
