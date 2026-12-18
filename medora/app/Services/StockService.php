<?php
namespace App\Services;

use App\Exceptions\InsufficientStock;
use App\Models\Batch;
use App\Models\Department;
use App\Models\DepartmentStock;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Support\Facades\DB;

/** Every stock change is a movement recorded in the same transaction (design principle: movements, not overwriting). */
class StockService
{
    public function __construct(private FEFOService $fefo, private AlertService $alerts) {}

    /** Receive a new batch into a department (RECEIVE). */
    public function receive(User $u, Item $item, int $departmentId, int $qty, string $batchNumber, string $expiry, string $source = 'PURCHASE', ?int $donationId = null, ?string $uuid = null): StockMovement
    {
        if ($qty <= 0) throw new \InvalidArgumentException('الكمية يجب أن تكون أكبر من صفر');
        Department::findOrFail($departmentId); // hospital-scoped
        return DB::transaction(function () use ($u, $item, $departmentId, $qty, $batchNumber, $expiry, $source, $donationId, $uuid) {
            $batch = Batch::firstOrCreate(
                ['item_id' => $item->item_id, 'batch_number' => $batchNumber, 'expiry_date' => $expiry],
                ['source_type' => $source, 'donation_id' => $donationId, 'received_date' => now()->toDateString()]
            );
            $stock = DepartmentStock::firstOrCreate(['department_id' => $departmentId, 'batch_id' => $batch->batch_id], ['quantity' => 0]);
            DepartmentStock::where('stock_id', $stock->stock_id)->increment('quantity', $qty);
            $m = StockMovement::create([
                'user_id' => $u->user_id, 'item_id' => $item->item_id, 'batch_id' => $batch->batch_id,
                'destination_department_id' => $departmentId, 'movement_type' => 'RECEIVE', 'quantity' => $qty, 'client_uuid' => $uuid,
            ]);
            $this->alerts->check($item);
            return $m;
        });
    }

    /** Dispense by FEFO. $type: DISPENSE | EMERGENCY. Returns movements (one per batch used). */
    public function dispense(User $u, Item $item, int $departmentId, int $qty, string $type = 'DISPENSE', ?string $uuid = null): array
    {
        Department::findOrFail($departmentId);
        return DB::transaction(function () use ($u, $item, $departmentId, $qty, $type, $uuid) {
            $out = [];
            foreach ($this->fefo->allocate($item->item_id, $departmentId, $qty) as $i => $a) {
                $affected = DepartmentStock::where('stock_id', $a['stock']->stock_id)->where('quantity', '>=', $a['take'])->decrement('quantity', $a['take']);
                if (!$affected) throw new InsufficientStock(0, $qty); // guard: never negative
                $out[] = StockMovement::create([
                    'user_id' => $u->user_id, 'item_id' => $item->item_id, 'batch_id' => $a['stock']->batch_id,
                    'source_department_id' => $departmentId, 'movement_type' => $type, 'quantity' => $a['take'],
                    'client_uuid' => $i === 0 ? $uuid : null,
                ]);
            }
            $this->alerts->check($item);
            return $out;
        });
    }
}
