<?php

namespace App\Http\Controllers\Api\V1\Insights;

use App\Http\Controllers\Controller;
use App\Http\Requests\Insights\DecideRequest;
use App\Http\Requests\Insights\SaveMissionRequest;
use App\Http\Requests\Insights\ShowDayCloseRequest;
use App\Http\Requests\Insights\StoreDayCloseRequest;
use App\Models\Branch;
use App\Models\Decision;
use App\Models\Mission;
use App\Models\User;
use App\Services\Accounts\DayCloseService;
use App\Services\Insights\InsightService;
use Illuminate\Http\Request;

class InsightController extends Controller
{
    public function __construct(private InsightService $insights) {}

    public function decisions()
    {
        return $this->insights->decisions();
    }

    public function decide(DecideRequest $request)
    {
        $data = $request->validated();
        Decision::updateOrCreate(['key' => $data['key']], ['state' => $data['state'], 'user_id' => $request->user()->id])->touch();

        return response()->noContent();
    }

    public function trust()
    {
        return $this->insights->trustScore();
    }

    public function leaks(Request $request)
    {
        $leaks = $this->insights->leaks();
        // A loss against cost gives the cost away.
        if (! $request->user()->allows('costs.view')) {
            $leaks['below_cost'] = [];
        }

        return $leaks;
    }

    public function dayClose(ShowDayCloseRequest $request, DayCloseService $days)
    {
        $data = $request->validated();
        Branch::findOrFail($data['branch_id']);

        return $days->show($data['branch_id'], $data['date'] ?? now()->toDateString());
    }

    public function closeDay(StoreDayCloseRequest $request, DayCloseService $days)
    {
        $data = $request->validated();
        Branch::findOrFail($data['branch_id']);

        return response()->json($days->close($data), 201);
    }

    public function missions()
    {
        return Mission::with('assignee:id,name')->orderByRaw('progress >= target')->orderByRaw('due_date is null')->orderBy('due_date')->limit(200)->get();
    }

    /** Names only: managers assign missions without the right to manage users. */
    public function assignees()
    {
        return User::forCompany($this->companyId())->where('is_active', true)->orderBy('name')->get(['id', 'name']);
    }

    public function saveMission(SaveMissionRequest $request, ?int $id = null)
    {
        $data = $request->validated();
        $mission = $id ? Mission::findOrFail($id) : new Mission;
        // Staff may report progress; only approvers define or reassign missions.
        if (! $request->user()->allows('approve')) {
            abort_unless($id && array_keys($data) === ['progress'], 403, 'Your role does not allow this.');
        }
        if (! empty($data['assignee_id'])) {
            User::forCompany($this->companyId())->findOrFail($data['assignee_id']);
        }
        $mission->fill($data)->save();

        return response()->json($mission, $id ? 200 : 201);
    }
}
