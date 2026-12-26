<?php

namespace App\Models;

use App\Models\Concerns\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;

class DayClose extends Model
{
    use BelongsToCompany;

    protected $guarded = ['id', 'company_id'];

    protected $casts = ['expected_cash' => 'float', 'counted_cash' => 'float', 'variance' => 'float', 'date' => 'date:Y-m-d'];
}
