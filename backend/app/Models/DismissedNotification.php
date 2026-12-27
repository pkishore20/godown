<?php

namespace App\Models;

use App\Traits\BelongsToCompany;
use Illuminate\Database\Eloquent\Model;

class DismissedNotification extends Model
{
    use BelongsToCompany;

    protected $guarded = ['id', 'company_id'];

    public const UPDATED_AT = null;
}
