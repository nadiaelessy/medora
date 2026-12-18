<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Blocks users of suspended hospitals, hospitals whose subscription ended, and deactivated accounts on every request. */
class ActiveHospital
{
    public function handle(Request $r, Closure $next)
    {
        $u = $r->user();
        if ($u && $u->hospital && $u->hospital->subscription_expired) {
            auth()->logout();
            return response()->json(['message' => 'انتهى اشتراك مستشفاكم بتاريخ ' . $u->hospital->subscription_ends_at->format('Y-m-d') . '. يرجى التواصل مع إدارة منصة ميدورا لتجديد الاشتراك.', 'code' => 'SUBSCRIPTION_EXPIRED'], 403);
        }
        if ($u && (!$u->is_active || ($u->hospital && $u->hospital->status !== 'ACTIVE'))) {
            auth()->logout();
            return response()->json(['message' => 'الحساب أو المستشفى معطّل'], 403);
        }
        return $next($r);
    }
}
