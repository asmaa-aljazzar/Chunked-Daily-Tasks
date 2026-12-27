<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Plan;
use Illuminate\Http\Request;

class PlanController extends Controller
{
    public function index()
    {
        return Plan::query()
            ->orderByDesc('id')
            ->paginate(10);
    }

    public function options()
    {
        return Plan::query()
            ->where('price', '>', 0)
            ->orderBy('name')
            ->get(['id', 'name', 'is_active']);
    }

    public function store(Request $request)
    {
        $data = $request->validate($this->rules());
        $data['monthly_freezes'] ??= Plan::defaultMonthlyFreezes($data['name'], (float) $data['price']);
        $plan = Plan::create($data);

        return response()->json($plan->refresh(), 201);
    }

    // Laravel uses the ID from the URL to find the plan.
    // If the plan doesn't exist, Laravel returns a 404 before running this method.
    public function show(Plan $plan)
    {
        return response()->json($plan);
    }

    public function update(Request $request, Plan $plan)
    {
        $data = $request->validate($this->rules(partial: true));
        if (isset($data['features'])) $data['features'] = array_replace_recursive($plan->features ?? [], $data['features']);
        $plan->update($data);

        return response()->json($plan->refresh());
    }

    // partial: It means validate just the fields the admin sends.
    private function rules(bool $partial = false): array
    {
        //* Sometimes: 	Run the validation rules only if the request includes this field.
        // For example, when updating a plan, leaving out name is fine.
        // Sending "name": "" fails because you included the field but gave it an empty value.
        $presenceRules = $partial ? ['sometimes', 'required'] : ['required'];

        return [
            ...\App\Services\PlanEntitlements::rules(),
            'name' => [$presenceRules, 'string', 'max:255'],
            'price' => [$presenceRules, 'numeric', 'decimal:0,2', 'min:0', 'max:99999999.99'],
            'currency' => [$presenceRules, 'string', 'regex:/^[A-Z]{3}$/'],
            'billing_interval' => [$presenceRules, 'in:none,month,year'],
            'is_active' => ['sometimes', 'required', 'boolean'],
            'stripe_price_id' => ['sometimes', 'nullable', 'string', 'regex:/^price_[A-Za-z0-9]+$/', 'max:255', \Illuminate\Validation\Rule::unique('plans', 'stripe_price_id')->ignore(request()->route('plan'))],
            'monthly_freezes' => $partial ? ['sometimes', 'required', 'integer', 'between:0,30'] : ['nullable', 'integer', 'between:0,30'],
        ];
    }
}
