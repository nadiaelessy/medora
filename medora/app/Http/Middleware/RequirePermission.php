<?php
namespace App\Http\Middleware;

use App\Services\AccessControlService;
use Closure;
use Illuminate\Http\Request;

/** Use as: RequirePermission::class.':INVENTORY_EDIT' (FR-05, NFR-S3). */
class RequirePermission
{
    public function __construct(private AccessControlService $acl) {}
    public function handle(Request $r, Closure $next, string ...$codes)
    {
        $u = $r->user();
        if (!$u) return response()->json(['message' => 'غير مسجل الدخول'], 401);
        foreach ($codes as $c) if ($this->acl->has($u, $c)) return $next($r);
        return response()->json(['message' => 'ليس لديك صلاحية'], 403);
    }
}
