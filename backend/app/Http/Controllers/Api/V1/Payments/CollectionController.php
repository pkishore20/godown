<?php

namespace App\Http\Controllers\Api\V1\Payments;

use App\Http\Controllers\Controller;
use App\Models\Collection;
use App\Models\Company;
use App\Models\Document;
use App\Models\PaymentLink;
use App\Services\Payments\CollectionService;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

class CollectionController extends Controller
{
    public static function webhookSecret(int $companyId): string
    {
        return hash_hmac('sha256', "company:{$companyId}", (string) config('services.collections.secret'));
    }

    public function setup()
    {
        return ['webhook_path' => "/api/v1/webhooks/collections/{$this->companyId()}", 'secret' => self::webhookSecret($this->companyId())];
    }

    public function index(Request $request)
    {
        return Collection::orderByDesc('date')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function match(Request $request, int $id, CollectionService $service)
    {
        $data = $request->validate(['document_id' => 'required|integer']);

        return $service->match(Collection::findOrFail($id), Document::findOrFail($data['document_id']));
    }

    public function createLink(int $documentId)
    {
        $doc = Document::where('type', 'invoice')->findOrFail($documentId);
        abort_if($doc->balance <= 0, 422, 'Nothing is due on this invoice.');
        $link = PaymentLink::where('document_id', $doc->id)->where('status', 'open')->where('expires_at', '>', now())->first()
            ?? PaymentLink::create(['document_id' => $doc->id, 'amount' => $doc->balance, 'token' => Str::random(40), 'expires_at' => now()->addDays(15)]);

        return ['token' => $link->token, 'path' => "/pay/{$link->token}", 'amount' => $doc->balance, 'upi' => $this->upi($doc, $link)];
    }

    /** Public: what a customer sees when they open a payment link. */
    public function publicLink(string $token, Tenant $tenant)
    {
        // The unguessable token is the credential, so this one lookup crosses tenants.
        $link = PaymentLink::withoutGlobalScope('company')->where('token', $token)->where('expires_at', '>', now())->firstOrFail();

        return $tenant->run($link->company_id, function () use ($link) {
            $doc = $link->document;
            abort_if($doc->status === 'cancelled', 404);

            return ['company' => Company::findOrFail($link->company_id)->name, 'number' => $doc->number, 'amount' => $doc->balance,
                'paid' => $doc->balance <= 0, 'upi' => $doc->balance > 0 ? $this->upi($doc, $link) : null];
        });
    }

    /** Bank or gateway callback, authenticated by HMAC of the raw body. */
    public function webhook(Request $request, int $company, Tenant $tenant, CollectionService $service)
    {
        abort_unless(config('services.collections.secret'), 503);
        $expected = hash_hmac('sha256', $request->getContent(), self::webhookSecret($company));
        abort_unless(hash_equals($expected, (string) $request->header('X-Signature')), 401, 'Bad signature.');
        $data = $request->validate(['reference' => 'required|string|max:80', 'amount' => 'required|numeric|gt:0|max:999999999', 'date' => 'nullable|date', 'narration' => 'nullable|string|max:255']);
        Company::findOrFail($company);

        return $tenant->run($company, fn () => ['status' => $service->receive($data['reference'], (float) $data['amount'], Carbon::parse($data['date'] ?? now())->toDateString(), $data['narration'] ?? null)->status]);
    }

    private function upi(Document $doc, PaymentLink $link): ?string
    {
        $company = Company::findOrFail($doc->company_id);
        $id = $company->setting('upi_id');

        return $id ? 'upi://pay?'.http_build_query(['pa' => $id, 'pn' => $company->name, 'am' => number_format($doc->balance, 2, '.', ''), 'cu' => 'INR', 'tn' => $doc->number.' '.substr($link->token, 0, 12)], '', '&', PHP_QUERY_RFC3986) : null;
    }
}
