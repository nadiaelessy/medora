<?php
namespace App\Services;

use App\Exceptions\InsufficientStock;
use App\Models\Item;
use App\Models\StockMovement;
use App\Models\User;

/** Applies queued offline operations exactly once (FR-35..FR-37). Idempotent by client_uuid. */
class SyncService
{
    public function __construct(private StockService $stock, private AlertService $alerts) {}

    /** @return array<int,array{client_uuid:string,status:string,message?:string}> status: applied|duplicate|conflict|rejected */
    public function apply(User $u, array $ops): array
    {
        $acks = [];
        foreach ($ops as $op) {
            $uuid = (string) ($op['client_uuid'] ?? '');
            if (!preg_match('/^[0-9a-fA-F-]{36}$/', $uuid)) { $acks[] = ['client_uuid' => $uuid, 'status' => 'rejected', 'message' => 'معرّف غير صالح']; continue; }
            if (StockMovement::where('client_uuid', $uuid)->exists()) { $acks[] = ['client_uuid' => $uuid, 'status' => 'duplicate']; continue; }
            try {
                $type = $op['type'] ?? 'DISPENSE';
                $item = Item::findOrFail((int) $op['item_id']);
                if (!in_array($type, ['DISPENSE', 'EMERGENCY'], true)) throw new \InvalidArgumentException('نوع عملية غير مدعوم');
                if ($type === 'EMERGENCY' && !$item->is_emergency) throw new \InvalidArgumentException('الصنف ليس ضمن قائمة الطوارئ');
                $this->stock->dispense($u, $item, (int) $op['department_id'], (int) $op['quantity'], $type, $uuid);
                $acks[] = ['client_uuid' => $uuid, 'status' => 'applied'];
            } catch (InsufficientStock $e) {
                $this->alerts->notify($u->hospital_id, $u->user_id, 'SYNC', 'تعارض في المزامنة: ' . $e->getMessage());
                $acks[] = ['client_uuid' => $uuid, 'status' => 'conflict', 'message' => $e->getMessage()];
            } catch (\Throwable $e) {
                $acks[] = ['client_uuid' => $uuid, 'status' => 'rejected', 'message' => $e->getMessage()];
            }
        }
        return $acks;
    }
}
