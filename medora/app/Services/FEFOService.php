<?php
namespace App\Services;

use App\Exceptions\InsufficientStock;
use App\Models\DepartmentStock;
use Illuminate\Support\Carbon;

/** First Expired, First Out (FR-20, FR-28). */
class FEFOService
{
    /** Non-expired batches of an item in a department, earliest expiry first. */
    public function batches(int $itemId, int $departmentId, bool $lock = false)
    {
        $q = DepartmentStock::query()
            ->join('batches', 'batches.batch_id', '=', 'department_stock.batch_id')
            ->where('batches.item_id', $itemId)
            ->where('department_stock.department_id', $departmentId)
            ->where('department_stock.quantity', '>', 0)
            ->whereDate('batches.expiry_date', '>=', Carbon::today())
            ->orderBy('batches.expiry_date')->orderBy('batches.batch_id')
            ->select('department_stock.*', 'batches.expiry_date', 'batches.batch_number');
        if ($lock) $q->lockForUpdate();
        return $q->get();
    }

    /** @return array<int,array{stock:DepartmentStock,take:int}> */
    public function allocate(int $itemId, int $departmentId, int $qty): array
    {
        $rows = $this->batches($itemId, $departmentId, true);
        $available = (int) $rows->sum('quantity');
        if ($qty <= 0 || $available < $qty) throw new InsufficientStock($available, $qty);
        $left = $qty; $out = [];
        foreach ($rows as $r) {
            if ($left <= 0) break;
            $take = min($left, (int) $r->quantity);
            $out[] = ['stock' => $r, 'take' => $take];
            $left -= $take;
        }
        return $out;
    }
}
