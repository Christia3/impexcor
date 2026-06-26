<?php

/**
 * Reports & analytics — dashboard, sales report, Excel/PDF exports, order
 * invoice (PDF with embedded QR), order QR (PNG) and the audit-log viewer.
 * Direct port of the Node reports.controller.js, adapted to MySQL.
 */
class ReportsController
{
    public static function dashboard(Request $req): void
    {
        $revenue = Database::one("SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE payment_status = 'paid'");
        $customers = Database::one('SELECT COUNT(*) AS v FROM customers');
        $products = Database::one('SELECT COUNT(*) AS v FROM products');
        $orders = Database::one('SELECT COUNT(*) AS v FROM orders');
        $pending = Database::one("SELECT COUNT(*) AS v FROM orders WHERE order_status = 'pending'");
        $lowStock = Database::one('SELECT COUNT(*) AS v FROM inventory WHERE quantity_on_hand <= minimum_stock');

        $dailySales = Database::query(
            "SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS date, COALESCE(SUM(total),0) AS total
             FROM orders WHERE created_at > NOW() - INTERVAL 14 DAY
             GROUP BY DATE(created_at) ORDER BY DATE(created_at)"
        );

        $monthlySales = Database::query(
            "SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COALESCE(SUM(total),0) AS total
             FROM orders WHERE created_at > NOW() - INTERVAL 12 MONTH
             GROUP BY DATE_FORMAT(created_at, '%Y-%m') ORDER BY month"
        );

        $ordersByStatus = Database::query(
            'SELECT order_status AS status, COUNT(*) AS count FROM orders GROUP BY order_status'
        );

        $bestSellers = Database::query(
            'SELECT oi.product_name AS name, SUM(oi.quantity) AS qty, SUM(oi.line_total) AS revenue
             FROM order_items oi GROUP BY oi.product_name ORDER BY qty DESC LIMIT 5'
        );

        $customerGrowth = Database::query(
            "SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS count
             FROM customers WHERE created_at > NOW() - INTERVAL 12 MONTH
             GROUP BY DATE_FORMAT(created_at, '%Y-%m') ORDER BY month"
        );

        $recentOrders = Database::query(
            'SELECT o.id, o.order_number, o.total, o.order_status, o.created_at, c.full_name AS customer_name
             FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
             ORDER BY o.created_at DESC LIMIT 8'
        );

        foreach ($bestSellers as &$b) {
            $b['qty'] = (int) $b['qty'];
        }
        unset($b);

        Response::json([
            'data' => [
                'cards' => [
                    'total_revenue'    => (float) $revenue['v'],
                    'total_customers'  => (int) $customers['v'],
                    'total_products'   => (int) $products['v'],
                    'total_orders'     => (int) $orders['v'],
                    'pending_orders'   => (int) $pending['v'],
                    'low_stock_alerts' => (int) $lowStock['v'],
                ],
                'daily_sales'      => $dailySales,
                'monthly_sales'    => $monthlySales,
                'orders_by_status' => $ordersByStatus,
                'best_sellers'     => $bestSellers,
                'customer_growth'  => $customerGrowth,
                'recent_orders'    => $recentOrders,
            ],
        ]);
    }

    /** @return array<int,array<string,mixed>> */
    private static function fetchSalesRows(?string $from, ?string $to): array
    {
        $params = [];
        $conds = ["o.payment_status = 'paid'"];
        if ($from) {
            $params[] = $from;
            $conds[] = 'o.created_at >= ?';
        }
        if ($to) {
            $params[] = $to;
            $conds[] = 'o.created_at <= ?';
        }
        return Database::query(
            "SELECT o.order_number, c.full_name AS customer, o.total, o.payment_method, o.order_status,
                    DATE_FORMAT(o.created_at, '%Y-%m-%d') AS date
             FROM orders o LEFT JOIN customers c ON c.id = o.customer_id
             WHERE " . implode(' AND ', $conds) . ' ORDER BY o.created_at DESC',
            $params
        );
    }

    public static function salesReport(Request $req): void
    {
        $rows = self::fetchSalesRows($req->query['from'] ?? null, $req->query['to'] ?? null);
        $total = 0.0;
        foreach ($rows as $r) {
            $total += (float) $r['total'];
        }
        Response::json(['data' => $rows, 'total' => $total]);
    }

    public static function exportSalesExcel(Request $req): void
    {
        $rows = self::fetchSalesRows($req->query['from'] ?? null, $req->query['to'] ?? null);
        $xlsx = new ExcelExport('Sales');
        $xlsx->headerRow(['Order #', 'Customer', 'Date', 'Payment', 'Status', 'Total (RWF)']);
        $total = 0.0;
        foreach ($rows as $r) {
            $total += (float) $r['total'];
            $xlsx->row(
                [$r['order_number'], $r['customer'], $r['date'], $r['payment_method'], $r['order_status'], (float) $r['total']],
                [5 => 'number']
            );
        }
        $xlsx->row([]);
        $xlsx->row(['', 'TOTAL', '', '', '', $total], [5 => 'number'], 1);

        Response::file(
            $xlsx->output(),
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'sales-report.xlsx'
        );
    }

    public static function exportSalesPdf(Request $req): void
    {
        $rows = self::fetchSalesRows($req->query['from'] ?? null, $req->query['to'] ?? null);
        $total = 0.0;
        foreach ($rows as $r) {
            $total += (float) $r['total'];
        }

        $brown = [0x6F, 0x4E, 0x37];
        $pdf = new PdfGenerator();
        $pdf->text(40, 40, 18, 'Impexcor Coffee - Sales Report', true, $brown);
        $pdf->text(40, 66, 10, 'Generated: ' . date('Y-m-d H:i'), false);
        $pdf->line(40, 88, 555, 88, 0.5, $brown);

        $y = 104.0;
        $pdf->text(40, $y, 10, 'Date', true);
        $pdf->text(110, $y, 10, 'Order #', true);
        $pdf->text(230, $y, 10, 'Customer', true);
        $pdf->text(360, $y, 10, 'Status', true);
        $pdf->textRight(555, $y, 10, 'Total (RWF)', true);
        $y += 16;

        foreach ($rows as $r) {
            if ($y > 800) {
                $pdf->newPage();
                $y = 50.0;
            }
            $pdf->text(40, $y, 9, (string) $r['date']);
            $pdf->text(110, $y, 9, (string) $r['order_number']);
            $pdf->text(230, $y, 9, mb_substr((string) ($r['customer'] ?? '-'), 0, 24));
            $pdf->text(360, $y, 9, (string) $r['order_status']);
            $pdf->textRight(555, $y, 9, number_format((float) $r['total']));
            $y += 14;
        }

        $y += 10;
        $pdf->line(360, $y, 555, $y, 0.5, $brown);
        $pdf->textRight(555, $y + 6, 12, 'Total Revenue: ' . number_format($total) . ' RWF', true, $brown);

        Response::file($pdf->output(), 'application/pdf', 'sales-report.pdf');
    }

    public static function orderInvoicePdf(Request $req): void
    {
        $order = Database::one(
            'SELECT o.*, c.full_name AS customer_name, c.email AS customer_email, c.phone AS customer_phone
             FROM orders o LEFT JOIN customers c ON c.id = o.customer_id WHERE o.id = ?',
            [$req->params['id']]
        );
        if (!$order) {
            throw ApiError::notFound('Order not found');
        }
        $items = Database::query('SELECT * FROM order_items WHERE order_id = ?', [$order['id']]);

        $brown = [0x6F, 0x4E, 0x37];
        $pdf = new PdfGenerator();
        $pdf->text(40, 40, 20, 'IMPEXCOR COFFEE', true, $brown);
        $pdf->text(40, 66, 10, 'Specialty Coffee - Rwanda');
        $pdf->qrMatrix(QrCode::matrix($order['order_number']), 470, 40, 2.4);

        $pdf->text(40, 110, 14, 'Invoice - ' . $order['order_number'], true);
        $pdf->text(40, 132, 10, 'Date: ' . date('Y-m-d', strtotime($order['created_at'])));
        $pdf->text(40, 146, 10, 'Customer: ' . ($order['customer_name'] ?? '-') . ' (' . ($order['customer_email'] ?? '-') . ')');
        $pdf->text(40, 160, 10, 'Shipping: ' . ($order['shipping_address'] ?? '-'));
        $pdf->text(40, 174, 10, 'Payment: ' . $order['payment_method'] . ' - ' . $order['payment_status']);

        $y = 200.0;
        $pdf->line(40, $y - 4, 555, $y - 4, 0.5, $brown);
        $pdf->text(40, $y, 10, 'Item', true);
        $pdf->textRight(360, $y, 10, 'Qty', true);
        $pdf->textRight(460, $y, 10, 'Unit', true);
        $pdf->textRight(555, $y, 10, 'Total', true);
        $y += 16;

        foreach ($items as $it) {
            if ($y > 760) {
                $pdf->newPage();
                $y = 50.0;
            }
            $pdf->text(40, $y, 9, mb_substr((string) ($it['product_name'] ?? ''), 0, 40));
            $pdf->textRight(360, $y, 9, (string) $it['quantity']);
            $pdf->textRight(460, $y, 9, number_format((float) $it['unit_price']));
            $pdf->textRight(555, $y, 9, number_format((float) $it['line_total']));
            $y += 14;
        }

        $y += 10;
        $pdf->line(360, $y, 555, $y, 0.5, $brown);
        $y += 8;
        $pdf->textRight(555, $y, 10, 'Subtotal: ' . number_format((float) $order['subtotal']) . ' RWF');
        $y += 14;
        $pdf->textRight(555, $y, 10, 'Discount: ' . number_format((float) $order['discount']) . ' RWF');
        $y += 16;
        $pdf->textRight(555, $y, 12, 'Total: ' . number_format((float) $order['total']) . ' RWF', true, $brown);

        Response::file($pdf->output(), 'application/pdf', 'invoice-' . $order['order_number'] . '.pdf');
    }

    public static function orderQrCode(Request $req): void
    {
        $order = Database::one('SELECT order_number FROM orders WHERE id = ?', [$req->params['id']]);
        if (!$order) {
            throw ApiError::notFound('Order not found');
        }
        Response::file(QrCode::png($order['order_number'], 6, 4), 'image/png');
    }

    public static function listAuditLogs(Request $req): void
    {
        $rows = Database::query(
            'SELECT a.*, u.full_name AS user_name FROM audit_logs a
             LEFT JOIN users u ON u.id = a.user_id ORDER BY a.created_at DESC LIMIT 200'
        );
        Response::json(['data' => $rows]);
    }
}
