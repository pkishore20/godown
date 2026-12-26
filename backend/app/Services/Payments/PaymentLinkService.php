<?php

namespace App\Services\Payments;

use App\Models\Company;
use App\Models\Document;
use App\Models\PaymentLink;
use App\Support\Tenant;
use Illuminate\Support\Str;

/** Links a customer opens to pay an invoice by UPI. */
class PaymentLinkService
{
    public function __construct(private Tenant $tenant) {}

    /** @return array<string, mixed> */
    public function open(Document $doc): array
    {
        abort_if($doc->balance <= 0, 422, 'Nothing is due on this invoice.');
        $link = PaymentLink::where('document_id', $doc->id)->where('status', 'open')->where('expires_at', '>', now())->first()
            ?? PaymentLink::create(['document_id' => $doc->id, 'amount' => $doc->balance, 'token' => Str::random(40), 'expires_at' => now()->addDays(15)]);

        return ['token' => $link->token, 'path' => "/pay/{$link->token}", 'amount' => $doc->balance, 'upi' => $this->upi($doc, $link)];
    }

    /** @return array<string, mixed> */
    public function show(string $token): array
    {
        // The unguessable token is the credential, so this one lookup crosses tenants.
        $link = PaymentLink::withoutGlobalScope('company')->where('token', $token)->where('expires_at', '>', now())->firstOrFail();

        return $this->tenant->run($link->company_id, function () use ($link) {
            $doc = $link->document;
            abort_if($doc->status === 'cancelled', 404);

            return ['company' => Company::findOrFail($link->company_id)->name, 'number' => $doc->number, 'amount' => $doc->balance,
                'paid' => $doc->balance <= 0, 'upi' => $doc->balance > 0 ? $this->upi($doc, $link) : null];
        });
    }

    private function upi(Document $doc, PaymentLink $link): ?string
    {
        $company = Company::findOrFail($doc->company_id);
        $id = $company->setting('upi_id');

        return $id ? 'upi://pay?'.http_build_query(['pa' => $id, 'pn' => $company->name, 'am' => number_format($doc->balance, 2, '.', ''), 'cu' => 'INR', 'tn' => $doc->number.' '.substr($link->token, 0, 12)], '', '&', PHP_QUERY_RFC3986) : null;
    }
}
