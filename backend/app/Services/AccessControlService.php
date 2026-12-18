<?php
namespace App\Services;

use App\Models\Permission;
use App\Models\User;

/** Role default permissions + per-user exceptions (FR-05, FR-09, FR-10). */
class AccessControlService
{
    public function has(User $u, string $code): bool
    {
        if (!$u->is_active) return false;
        $perm = Permission::where('code', $code)->first();
        if (!$perm) return false;
        $ov = $u->permissionOverrides()->where('permissions.permission_id', $perm->permission_id)->first();
        if ($ov) return (bool) $ov->pivot->is_granted;
        return $u->role->permissions()->where('permissions.permission_id', $perm->permission_id)->exists();
    }

    public function codesFor(User $u): array
    {
        return Permission::pluck('code')->filter(fn ($c) => $this->has($u, $c))->values()->all();
    }
}
