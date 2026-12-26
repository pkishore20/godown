<?php

namespace App\Http\Requests\Settings;

use Illuminate\Foundation\Http\FormRequest;

class ImportFileRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'file' => 'required|file|max:2048|mimetypes:text/plain,text/csv,application/csv,application/vnd.ms-excel',
        ];
    }
}
