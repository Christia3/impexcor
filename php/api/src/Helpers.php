<?php

/**
 * Shared helpers: audit logging, notifications and small utilities — direct
 * ports of the Node utils (audit.js, notify.js).
 */

/** Best-effort audit logging; never blocks the request flow. */
function logAudit(array $opts): void
{
    try {
        Database::execute(
            'INSERT INTO audit_logs (user_id, action, entity, entity_id, metadata, ip_address)
             VALUES (?, ?, ?, ?, ?, ?)',
            [
                $opts['userId'] ?? null,
                $opts['action'],
                $opts['entity'] ?? null,
                isset($opts['entityId']) && $opts['entityId'] !== null ? (string) $opts['entityId'] : null,
                isset($opts['metadata']) && $opts['metadata'] !== null ? json_encode($opts['metadata']) : null,
                $opts['ip'] ?? null,
            ]
        );
    } catch (Throwable $e) {
        error_log('Failed to write audit log: ' . $e->getMessage());
    }
}

/** Creates an in-app notification. Email delivery is stubbed (logged). */
function notify(array $opts): void
{
    try {
        Database::execute(
            'INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)',
            [
                $opts['userId'] ?? null,
                $opts['type'],
                $opts['title'],
                $opts['message'] ?? null,
            ]
        );
    } catch (Throwable $e) {
        error_log('Failed to create notification: ' . $e->getMessage());
    }
}

/** Notify every user holding one of the given roles. */
function notifyRoles(array $roleNames, array $payload): void
{
    $placeholders = implode(',', array_fill(0, count($roleNames), '?'));
    $rows = Database::query(
        "SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name IN ($placeholders)",
        $roleNames
    );
    foreach ($rows as $u) {
        notify(array_merge(['userId' => $u['id']], $payload));
    }
}

function sendEmailStub(string $to, string $subject, string $body): void
{
    error_log("[email] to=$to subject=\"$subject\"\n$body\n");
}

function slugify(string $text): string
{
    $text = strtolower(trim($text));
    $text = preg_replace('/[^a-z0-9]+/', '-', $text);
    return trim($text, '-');
}

function clientUrl(): string
{
    return $GLOBALS['config']['client_url'] ?? '';
}
