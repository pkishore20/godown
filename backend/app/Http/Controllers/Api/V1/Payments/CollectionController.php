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
use Illuminate\Database\Eloquent\Builder;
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
        $query = $this->sorted($this->filtered($request)->orderByDesc('date')->orderByDesc('id'), $request,
            ['reference' => 'reference', 'date' => 'date', 'narration' => 'narration', 'amount' => 'amount', 'status' => 'status']);

        if ($this->wantsFile($request, 'accounts')) {
            return $this->file('collections', $query->lazy()->map(fn (Collection $c) => array_intersect_key($c->toArray(), array_flip(['reference', 'date', 'narration', 'amount', 'status']))));
        }

        return $query->paginate($this->perPage($request));
    }

    public function summary(Request $request)
    {
        $query = $this->filtered($request);

        return [
            'count' => (clone $query)->count(),
            'total' => round((float) (clone $query)->sum('amount'), 2),
            'matched' => round((float) (clone $query)->where('status', 'matched')->sum('amount'), 2),
            'unmatched' => round((float) $query->where('status', 'unmatched')->sum('amount'), 2),
        ];
    }

    /** @return Builder<Collection> */
    private function filtered(Request $request): Builder
    {
        return $this->period(Collection::query(), $request)
            ->when($request->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($request->query('q'), fn ($q, $t) => $q->where(fn ($w) => $w->whereLike('reference', $this->like($t))->orWhereLike('narration', $this->like($t))));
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
