<?php
namespace App\Services;

use App\Models\AppNotification;
use App\Models\Item;
use App\Models\Batch;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/** Low-stock and near-expiry alerts (FR-12, FR-13). */
class AlertService
{
    const NEAR_DAYS = 30;

    public function totalQty(int $itemId): int
    {
        return (int) DB::table('department_stock')->join('batches', 'batches.batch_id', '=', 'department_stock.batch_id')
            ->where('batches.item_id', $itemId)->sum('department_stock.quantity');
    }

    public function check(Item $item): void
    {
        $total = $this->totalQty($item->item_id);
        if ($item->min_threshold > 0 && $total <= $item->min_threshold) {
            $this->once($item->hospital_id, 'LOW_STOCK', "انخفاض المخزون: {$item->name} (المتبقي $total)");
        }
        $near = Batch::where('item_id', $item->item_id)
            ->whereBetween('expiry_date', [Carbon::today(), Carbon::today()->addDays(self::NEAR_DAYS)])
            ->whereExists(fn ($q) => $q->from('department_stock')->whereColumn('department_stock.batch_id', 'batches.batch_id')->where('quantity', '>', 0))
            ->count();
        if ($near > 0) $this->once($item->hospital_id, 'NEAR_EXPIRY', "اقتراب انتهاء الصلاحية: {$item->name}");
    }

    private function once(int $hospitalId, string $type, string $msg): void
    {
        $exists = AppNotification::withoutGlobalScopes()->where(['hospital_id' => $hospitalId, 'type' => $type, 'message' => $msg, 'is_read' => false])->exists();
        if (!$exists) AppNotification::withoutGlobalScopes()->create(['hospital_id' => $hospitalId, 'user_id' => null, 'type' => $type, 'message' => $msg]);
    }

    public function notify(int $hospitalId, ?int $userId, string $type, string $msg): void
    {
        AppNotification::withoutGlobalScopes()->create(['hospital_id' => $hospitalId, 'user_id' => $userId, 'type' => $type, 'message' => $msg]);
    }
}
