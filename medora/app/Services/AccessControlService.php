<?php
namespace App\Services;

use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Role default permissions + per-user exceptions (FR-05, FR-09, FR-10).
 *
 * A user's own exception (grant or revoke) always wins; if there is none, the permission carried by the role applies.
 * Both answers come from ONE query (two LEFT JOINs), so checking every permission of a user costs the same as
 * checking a single one. The earlier version ran about 40 queries per user, which made the users page take seconds.
 */
class AccessControlService
{
    /** Every permission (or just $code) with `granted` = 1/0 for this user. */
    private function resolve(User $u, ?string $code = null): Collection
    {
        return DB::table('permissions as p')
            ->leftJoin('user_permissions as up', fn ($j) => $j->on('up.permission_id', '=', 'p.permission_id')->where('up.user_id', '=', $u->user_id))
            ->leftJoin('role_permissions as rp', fn ($j) => $j->on('rp.permission_id', '=', 'p.permission_id')->where('rp.role_id', '=', $u->role_id))
            ->when($code !== null, fn ($q) => $q->where('p.code', '=', $code))
            ->orderBy('p.code')
            ->selectRaw('p.code, COALESCE(up.is_granted, rp.role_id IS NOT NULL) AS granted')
            ->get();
    }

    public function has(User $u, string $code): bool
    {
        if (!$u->is_active) return false;
        $row = $this->resolve($u, $code)->first();
        return $row !== null && (bool) $row->granted;
    }

    public function codesFor(User $u): array
    {
        if (!$u->is_active) return [];
        return $this->resolve($u)->filter(fn ($r) => (bool) $r->granted)->pluck('code')->values()->all();
    }
}
