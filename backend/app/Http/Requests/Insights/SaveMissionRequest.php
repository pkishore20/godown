<?php

namespace App\Http\Requests\Insights;

use Illuminate\Foundation\Http\FormRequest;

class SaveMissionRequest extends FormRequest
{
    /** @return array<string, mixed> */
    public function rules(): array
    {
        $id = $this->route('id');

        return [
            'title' => ($id ? 'sometimes' : 'required').'|string|max:190',
            'assignee_id' => 'nullable|integer',
            'due_date' => 'nullable|date_format:Y-m-d',
            'target' => 'integer|min:1|max:100000',
            'progress' => 'integer|min:0|max:100000',
        ];
    }
}
