<?php

class CategoriesController
{
    public static array $categorySchema = [
        'name'        => ['type' => 'string', 'min' => 2],
        'description' => ['type' => 'string', 'optional' => true],
    ];

    public static function listCategories(Request $req): void
    {
        $rows = Database::query(
            'SELECT c.*, COUNT(p.id) AS product_count
             FROM categories c LEFT JOIN products p ON p.category_id = c.id
             GROUP BY c.id ORDER BY c.name'
        );
        Response::json(['data' => $rows]);
    }

    public static function createCategory(Request $req): void
    {
        $b = $req->body;
        $id = Database::insert(
            'INSERT INTO categories (name, slug, description) VALUES (?, ?, ?)',
            [$b['name'], slugify($b['name']), $b['description'] ?? null]
        );
        $row = Database::one('SELECT * FROM categories WHERE id = ?', [$id]);
        Response::json(['data' => $row], 201);
    }

    public static function updateCategory(Request $req): void
    {
        $b = $req->body;
        $name = $b['name'] ?? null;
        Database::execute(
            'UPDATE categories SET name = COALESCE(?, name), slug = COALESCE(?, slug),
               description = COALESCE(?, description) WHERE id = ?',
            [$name, $name ? slugify($name) : null, $b['description'] ?? null, $req->params['id']]
        );
        $row = Database::one('SELECT * FROM categories WHERE id = ?', [$req->params['id']]);
        if (!$row) {
            throw ApiError::notFound('Category not found');
        }
        Response::json(['data' => $row]);
    }

    public static function deleteCategory(Request $req): void
    {
        $count = Database::execute('DELETE FROM categories WHERE id = ?', [$req->params['id']]);
        if (!$count) {
            throw ApiError::notFound('Category not found');
        }
        Response::json(['message' => 'Category deleted']);
    }
}
