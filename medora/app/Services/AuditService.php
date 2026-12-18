<?php
namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Support\Facades\Auth;

class AuditService
{
    public function log(string $action, ?string $entity = null, ?int $userId = null, ?int $hospitalId = null): void
    {
        $u = Auth::user();
        AuditLog::create([
            'user_id' => $userId ?? $u?->user_id,
            'hospital_id' => $hospitalId ?? $u?->hospital_id,
            'action' => $action,
            'entity' => $entity,
            'ip_address' => request()?->ip(),
        ]);
    }
}
