<?php
namespace App\Http\Controllers;

use App\Support\Export;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** FR-31: audit trail of edits, deletions and administration (who, what, when, from where). */
class AuditController extends Controller
{
    public function index(Request $r)
    {
        $q = DB::table('audit_logs as a')->leftJoin('users as u', 'u.user_id', '=', 'a.user_id')
            ->where('a.hospital_id', $r->user()->hospital_id)
            ->when($r->query('from'), fn ($w, $v) => $w->whereDate('a.created_at', '>=', $v))
            ->when($r->query('to'), fn ($w, $v) => $w->whereDate('a.created_at', '<=', $v))
            ->when($r->query('user_id'), fn ($w, $v) => $w->where('a.user_id', $v))
            ->when($r->query('action'), fn ($w, $v) => $w->where('a.action', 'like', "$v%"))
            ->orderByDesc('a.log_id')->select('a.log_id', 'a.created_at', 'u.full_name as user', 'a.action', 'a.entity', 'a.ip_address');
        if ($r->query('format')) {
            $rows = $q->get()->map(fn ($x) => [(string) $x->created_at, $x->user, $x->action, $x->entity, $x->ip_address])->all();
            return Export::respond($r, 'audit', 'سجل التدقيق', ['time', 'user', 'action', 'entity', 'ip'], $rows);
        }
        return $q->paginate(50);
    }
}
