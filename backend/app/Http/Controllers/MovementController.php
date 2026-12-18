<?php
namespace App\Http\Controllers;

use App\Models\StockMovement;
use Illuminate\Http\Request;

/** FR-31, FR-32: stock movement log with filters. */
class MovementController extends Controller
{
    public function index(Request $r)
    {
        return StockMovement::with('item:item_id,name', 'user:user_id,full_name')
            ->when($r->query('from'), fn ($q, $v) => $q->whereDate('created_at', '>=', $v))
            ->when($r->query('to'), fn ($q, $v) => $q->whereDate('created_at', '<=', $v))
            ->when($r->query('user_id'), fn ($q, $v) => $q->where('user_id', $v))
            ->when($r->query('department_id'), fn ($q, $v) => $q->where(fn ($w) => $w->where('source_department_id', $v)->orWhere('destination_department_id', $v)))
            ->when($r->query('type'), fn ($q, $v) => $q->where('movement_type', $v))
            ->orderByDesc('movement_id')->paginate(50);
    }
}
