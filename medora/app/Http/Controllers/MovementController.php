<?php
namespace App\Http\Controllers;

use App\Models\StockMovement;
use Illuminate\Http\Request;

/** FR-31, FR-32: stock movement log with filters. */
class MovementController extends Controller
{
    public function index(Request $r)
    {
        $q = StockMovement::with('item:item_id,name', 'user:user_id,full_name')
            ->when($r->query('from'), fn ($q, $v) => $q->whereDate('created_at', '>=', $v))
            ->when($r->query('to'), fn ($q, $v) => $q->whereDate('created_at', '<=', $v))
            ->when($r->query('user_id'), fn ($q, $v) => $q->where('user_id', $v))
            ->when($r->query('department_id'), fn ($q, $v) => $q->where(fn ($w) => $w->where('source_department_id', $v)->orWhere('destination_department_id', $v)))
            ->when($r->query('type'), fn ($q, $v) => $q->where('movement_type', $v))
            ->orderByDesc('movement_id');
        if ($r->query('format')) { // FR-32: print / light export of the filtered log
            $rows = $q->get()->map(fn ($m) => [(string) $m->created_at, $m->movement_type, $m->item->name, $m->quantity, $m->user->full_name])->all();
            return \App\Support\Export::respond($r, 'movements', 'سجل حركة المخزون', ['time', 'type', 'item', 'quantity', 'user'], $rows);
        }
        return $q->paginate(50);
    }
}
