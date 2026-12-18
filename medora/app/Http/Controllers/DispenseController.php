<?php
namespace App\Http\Controllers;

use App\Exceptions\InsufficientStock;
use App\Models\Item;
use App\Services\FEFOService;
use App\Services\StockService;
use Illuminate\Http\Request;

/** FR-20, FR-24, FR-25, FR-28. */
class DispenseController extends Controller
{
    /** Suggest batches in FEFO order for an item in a department. */
    public function batches(Request $r, FEFOService $fefo)
    {
        $d = $r->validate(['item_id' => 'required|integer', 'department_id' => 'required|integer']);
        Item::findOrFail($d['item_id']);
        \App\Models\Department::findOrFail($d['department_id']); // hospital-scoped: foreign department => 404
        return $fefo->batches($d['item_id'], $d['department_id'])->map(function ($b) {
            $days = (int) \Illuminate\Support\Carbon::today()->diffInDays(\Illuminate\Support\Carbon::parse($b->expiry_date), false);
            return ['batch_number' => $b->batch_number, 'expiry_date' => $b->expiry_date, 'quantity' => $b->quantity,
                'days_left' => $days, 'expiring_soon' => $days <= \App\Services\AlertService::NEAR_DAYS]; // FR-28 warning flag
        })->values();
    }

    public function store(Request $r, StockService $stock)
    {
        $d = $r->validate(['item_id' => 'required|integer', 'department_id' => 'required|integer', 'quantity' => 'required|integer|min:1', 'client_uuid' => 'nullable|uuid|unique:stock_movements,client_uuid']);
        try {
            $m = $stock->dispense($r->user(), Item::findOrFail($d['item_id']), $d['department_id'], $d['quantity'], 'DISPENSE', $d['client_uuid'] ?? null);
        } catch (InsufficientStock $e) { return response()->json(['message' => $e->getMessage(), 'available' => $e->available], 422); }
        return response()->json(['movements' => collect($m)->pluck('movement_id')], 201);
    }

    public function emergencyList() { return Item::where('is_emergency', true)->orderBy('name')->get(['item_id', 'name', 'unit']); }

    /** Body: { department_id, lines:[{item_id,quantity}], client_uuid? } */
    public function emergency(Request $r, StockService $stock)
    {
        $d = $r->validate(['department_id' => 'required|integer', 'lines' => 'required|array|min:1', 'lines.*.item_id' => 'required|integer', 'lines.*.quantity' => 'required|integer|min:1']);
        try {
            \DB::transaction(function () use ($d, $r, $stock) {
                foreach ($d['lines'] as $l) {
                    $item = Item::where('is_emergency', true)->findOrFail($l['item_id']);
                    $stock->dispense($r->user(), $item, $d['department_id'], $l['quantity'], 'EMERGENCY');
                }
            });
        } catch (InsufficientStock $e) { return response()->json(['message' => $e->getMessage(), 'available' => $e->available], 422); }
        return response()->json(['ok' => true], 201);
    }
}
