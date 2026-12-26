<?php

namespace App\Http\Controllers\Api\V1\Payments;

use App\Http\Controllers\Controller;
use App\Http\Requests\Payments\CollectionWebhookRequest;
use App\Http\Requests\Payments\MatchCollectionRequest;
use App\Models\Collection;
use App\Models\Company;
use App\Models\Document;
use App\Services\Payments\CollectionService;
use App\Services\Payments\PaymentLinkService;
use App\Support\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class CollectionController extends Controller
{
    public function setup()
    {
        return ['webhook_path' => "/api/v1/webhooks/collections/{$this->companyId()}", 'secret' => CollectionService::webhookSecret($this->companyId())];
    }

    public function index(Request $request)
    {
        return Collection::orderByDesc('date')->orderByDesc('id')->paginate($this->perPage($request));
    }

    public function match(MatchCollectionRequest $request, int $id, CollectionService $service)
    {
        $data = $request->validated();

        return $service->match(Collection::findOrFail($id), Document::findOrFail($data['document_id']));
    }

    public function createLink(int $documentId, PaymentLinkService $links)
    {
        return $links->open(Document::where('type', 'invoice')->findOrFail($documentId));
    }

    /** Public: what a customer sees when they open a payment link. */
    public function publicLink(string $token, PaymentLinkService $links)
    {
        return $links->show($token);
    }

    /** Bank or gateway callback; the request class checks its signature. */
    public function webhook(CollectionWebhookRequest $request, int $company, Tenant $tenant, CollectionService $service)
    {
        $data = $request->validated();
        Company::findOrFail($company);

        return $tenant->run($company, fn () => ['status' => $service->receive($data['reference'], (float) $data['amount'], Carbon::parse($data['date'] ?? now())->toDateString(), $data['narration'] ?? null)->status]);
    }
}
