<?php

/**
 * Minimal schema validator replacing the Zod schemas used by the Node backend.
 *
 * A schema is an associative array of field => rules, where rules is an array
 * with any of:
 *   type      => 'string' | 'email' | 'int' | 'number' | 'boolean' | 'enum' | 'array'
 *   min, max  => length (string/array) or value (int/number)
 *   values    => allowed values for 'enum'
 *   optional  => true to allow the field to be absent
 *   nullable  => true to allow null
 *   default   => default value when absent
 *
 * Validation throws ApiError::badRequest('Validation failed', [{field,message}]).
 */
class Validator
{
    public static function validate(array $schema, array $data): array
    {
        $out = [];
        $errors = [];

        foreach ($schema as $field => $rules) {
            $present = array_key_exists($field, $data);
            $value = $present ? $data[$field] : null;

            if (!$present || $value === '' || $value === null) {
                if (array_key_exists('default', $rules)) {
                    $out[$field] = $rules['default'];
                    continue;
                }
                if (!empty($rules['optional']) || !empty($rules['nullable'])) {
                    if ($present && $value === null && !empty($rules['nullable'])) {
                        $out[$field] = null;
                    }
                    continue;
                }
                $errors[] = ['field' => $field, 'message' => 'Required'];
                continue;
            }

            $type = $rules['type'] ?? 'string';
            $err = null;
            $parsed = $value;

            switch ($type) {
                case 'string':
                    if (!is_string($value)) {
                        $parsed = is_scalar($value) ? (string) $value : null;
                    }
                    if (!is_string($parsed)) {
                        $err = 'Must be a string';
                        break;
                    }
                    $len = mb_strlen($parsed);
                    if (isset($rules['min']) && $len < $rules['min']) {
                        $err = "Must be at least {$rules['min']} characters";
                    } elseif (isset($rules['max']) && $len > $rules['max']) {
                        $err = "Must be at most {$rules['max']} characters";
                    }
                    break;

                case 'email':
                    if (!is_string($value) || !filter_var($value, FILTER_VALIDATE_EMAIL)) {
                        $err = 'Invalid email';
                    } else {
                        $parsed = $value;
                    }
                    break;

                case 'int':
                    if (!is_numeric($value) || (int) $value != (float) $value) {
                        $err = 'Must be an integer';
                        break;
                    }
                    $parsed = (int) $value;
                    if (isset($rules['min']) && $parsed < $rules['min']) {
                        $err = "Must be >= {$rules['min']}";
                    } elseif (isset($rules['max']) && $parsed > $rules['max']) {
                        $err = "Must be <= {$rules['max']}";
                    }
                    break;

                case 'number':
                    if (!is_numeric($value)) {
                        $err = 'Must be a number';
                        break;
                    }
                    $parsed = (float) $value;
                    if (isset($rules['min']) && $parsed < $rules['min']) {
                        $err = "Must be >= {$rules['min']}";
                    } elseif (isset($rules['max']) && $parsed > $rules['max']) {
                        $err = "Must be <= {$rules['max']}";
                    }
                    break;

                case 'boolean':
                    if (is_bool($value)) {
                        $parsed = $value;
                    } elseif (in_array($value, [0, 1, '0', '1', 'true', 'false'], true)) {
                        $parsed = in_array($value, [1, '1', 'true'], true);
                    } else {
                        $err = 'Must be a boolean';
                    }
                    break;

                case 'enum':
                    if (!in_array($value, $rules['values'], true)) {
                        $err = 'Invalid value';
                    }
                    break;

                case 'array':
                    if (!is_array($value)) {
                        $err = 'Must be an array';
                    } elseif (isset($rules['min']) && count($value) < $rules['min']) {
                        $err = "Must contain at least {$rules['min']} item(s)";
                    }
                    break;
            }

            if ($err !== null) {
                $errors[] = ['field' => $field, 'message' => $err];
            } else {
                $out[$field] = $parsed;
            }
        }

        if ($errors) {
            throw ApiError::badRequest('Validation failed', $errors);
        }
        return $out;
    }
}
