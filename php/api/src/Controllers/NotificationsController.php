<?php

class NotificationsController
{
    public static function listNotifications(Request $req): void
    {
        $rows = Database::query(
            'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
            [$req->user['id']]
        );
        $unread = 0;
        foreach ($rows as $n) {
            if (!$n['is_read']) {
                $unread++;
            }
        }
        Response::json(['data' => $rows, 'unread' => $unread]);
    }

    public static function markRead(Request $req): void
    {
        Database::execute('UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?', [$req->params['id'], $req->user['id']]);
        Response::json(['message' => 'Marked as read']);
    }

    public static function markAllRead(Request $req): void
    {
        Database::execute('UPDATE notifications SET is_read = TRUE WHERE user_id = ?', [$req->user['id']]);
        Response::json(['message' => 'All marked as read']);
    }
}
