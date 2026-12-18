<?php
namespace App\Http\Controllers;

use App\Models\Batch;
use App\Models\DonationShipment;
use App\Models\Item;
use App\Models\Department;
use App\Services\AlertService;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    public function show(AlertService $alerts)
    {
        $items = Item::all(); $low = []; 
        foreach ($items as $i) { $t = $alerts->totalQty($i->item_id); if ($i->min_threshold > 0 && $t <= $i->min_threshold) $low[] = ['item_id' => $i->item_id, 'name' => $i->name, 'quantity' => $t, 'min' => $i->min_threshold]; }
        $ids = $items->pluck('item_id');
        $stocked = fn () => Batch::whereIn('item_id', $ids)->whereExists(fn ($q) => $q->from('department_stock')->whereColumn('department_stock.batch_id', 'batches.batch_id')->where('quantity', '>', 0));
        return [
            'total_items' => $items->count(),
            'near_expiry' => $stocked()->whereBetween('expiry_date', [Carbon::today(), Carbon::today()->addDays(AlertService::NEAR_DAYS)])->count(),
            'expired' => $stocked()->where('expiry_date', '<', Carbon::today())->count(),
            'active_departments' => Department::where('is_visible', true)->count(),
            'pending_donations' => DonationShipment::where('status', 'PENDING')->count(),
            'low_stock' => $low,
        ];
    }
}
