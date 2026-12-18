<?php
namespace App\Http\Controllers;

use App\Models\Batch;
use App\Models\DonationShipment;
use App\Models\Item;
use App\Models\Department;
use App\Models\StockMovement;
use App\Services\AlertService;
use Illuminate\Support\Carbon;

class DashboardController extends Controller
{
    public function show(AlertService $alerts)
    {
        $items = Item::all(); $low = [];
        foreach ($items as $i) { $t = $alerts->totalQty($i->item_id); if ($i->min_threshold > 0 && $t <= $i->min_threshold) $low[] = ['item_id' => $i->item_id, 'name' => $i->name, 'quantity' => $t, 'min' => $i->min_threshold]; }
        $ids = $items->pluck('item_id');
        $stocked = fn () => Batch::whereIn('item_id', $ids)->whereExists(fn ($q) => $q->from('department_stock')->whereColumn('department_stock.batch_id', 'batches.batch_id')->where('quantity', '>', 0));

        // stock movements per month for the last 12 months (oldest first) + the 6 latest movements
        $start = Carbon::today()->startOfMonth()->subMonths(11);
        $monthly = []; for ($m = 0; $m < 12; $m++) $monthly[$start->copy()->addMonths($m)->format('Y-m')] = 0;
        foreach (StockMovement::where('created_at', '>=', $start)->pluck('created_at') as $c) { $k = Carbon::parse($c)->format('Y-m'); if (isset($monthly[$k])) $monthly[$k]++; }
        $recent = StockMovement::with('item:item_id,name', 'user:user_id,full_name')->orderByDesc('movement_id')->limit(6)->get()
            ->map(fn ($x) => ['type' => $x->movement_type, 'item' => $x->item?->name, 'user' => $x->user?->full_name, 'quantity' => $x->quantity, 'at' => (string) $x->created_at])->all();

        return [
            'total_items' => $items->count(),
            'near_expiry' => $stocked()->whereBetween('expiry_date', [Carbon::today(), Carbon::today()->addDays(AlertService::NEAR_DAYS)])->count(),
            'expired' => $stocked()->where('expiry_date', '<', Carbon::today())->count(),
            'active_departments' => Department::where('is_visible', true)->count(),
            'pending_donations' => DonationShipment::where('status', 'PENDING')->count(),
            'low_stock' => $low,
            'monthly' => collect($monthly)->map(fn ($n, $k) => ['month' => $k, 'count' => $n])->values()->all(),
            'recent' => $recent,
            'movements_total' => StockMovement::count(),
        ];
    }
}
