<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;

class ItemUnit extends Model
{
    use BelongsToCompany;

    protected $guarded = ['id', 'company_id'];

    public $timestamps = false;

    protected $casts = ['factor' => 'float'];
}
