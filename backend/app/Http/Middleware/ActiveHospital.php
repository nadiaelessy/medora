<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Blocks users of suspended hospitals and deactivated accounts on every request. */
class ActiveHospital
{
    public function handle(Request $r, Closure $next)
    {
        $u = $r->user();
        if ($u && (!$u->is_active || ($u->hospital && $u->hospital->status !== 'ACTIVE'))) {
            auth()->logout();
            return response()->json(['message' => 'الحساب أو المستشفى معطّل'], 403);
        }
        return $next($r);
    }
}
