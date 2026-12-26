<?php

namespace App\Http\Requests\Payments;

use App\Services\Payments\CollectionService;
use Illuminate\Foundation\Http\FormRequest;

class CollectionWebhookRequest extends FormRequest
{
    /** The caller proves itself with an HMAC of the raw body. */
    public function authorize(): bool
    {
        abort_unless(config('services.collections.secret'), 503);
        $expected = hash_hmac('sha256', $this->getContent(), CollectionService::webhookSecret((int) $this->route('company')));
        abort_unless(hash_equals($expected, (string) $this->header('X-Signature')), 401, 'Bad signature.');

        return true;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'reference' => 'required|string|max:80',
            'amount' => 'required|numeric|gt:0|max:999999999',
            'date' => 'nullable|date',
            'narration' => 'nullable|string|max:255',
        ];
    }
}
