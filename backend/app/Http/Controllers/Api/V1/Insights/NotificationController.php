<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Http\Controllers\Controller;
use App\Services\Insights\NotificationService;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function __construct(private NotificationService $notifications) {}

    public function index(Request $request)
    {
        return ['rows' => $this->notifications->for($request->user())];
    }

    public function dismiss(Request $request)
    {
        $data = $request->validate(['keys' => 'required|array|max:1000', 'keys.*' => 'required|string|distinct|max:100']);
        $this->notifications->dismiss($request->user(), $data['keys']);

        return response()->noContent();
    }
}
