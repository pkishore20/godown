<?php

namespace App\Models;

use App\Traits\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;

class Decision extends Model
{
    use BelongsToCompany;

    protected $guarded = ['id', 'company_id'];
}
