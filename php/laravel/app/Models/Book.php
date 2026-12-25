<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Book extends Model
{
    protected $table = 'books';

    public $timestamps = false;

    protected $fillable = [
        'title',
        'author',
    ];

    /**
     * SQLite would match "1.0" to 1.
     */
    public function resolveRouteBinding($value, $field = null)
    {
        return ctype_digit($value) ? parent::resolveRouteBinding($value, $field) : null;
    }
}
