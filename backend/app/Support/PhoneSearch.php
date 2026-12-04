<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;

class PhoneSearch
{
    public static function addTo(Builder $query, string $column, string $search): void
    {
        $digits = preg_replace('/\D+/', '', $search) ?? '';
        if (strlen($digits) < 4) {
            return;
        }

        $terms = [$digits];
        if (str_starts_with($digits, '0') && strlen($digits) >= 7) {
            $terms[] = substr($digits, 1);
        }

        $normalizedColumn = "REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(COALESCE({$column}, ''), '+', ''), ' ', ''), '-', ''), '(', ''), ')', '')";
        foreach (array_unique($terms) as $term) {
            $query->orWhereRaw("{$normalizedColumn} LIKE ?", ['%'.$term.'%']);
        }
    }
}
