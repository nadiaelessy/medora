<?php
namespace App\Http\Controllers;

use App\Models\Item;
use App\Services\AlertService;
use App\Services\AuditService;
use App\Services\StockService;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/** FR-14..FR-23: items, search/filter, barcode, import/export. */
class InventoryController extends Controller
{
    private function row(Item $i, ?int $dept = null): array
    {
        $q = DB::table('department_stock')->join('batches', 'batches.batch_id', '=', 'department_stock.batch_id')
            ->where('batches.item_id', $i->item_id)->where('department_stock.quantity', '>', 0);
        if ($dept) $q->where('department_stock.department_id', $dept);
        $total = (int) (clone $q)->sum('department_stock.quantity');
        $exp = (clone $q)->min('batches.expiry_date');
        $status = 'ok';
        if ($exp && Carbon::parse($exp)->lt(Carbon::today())) $status = 'expired';
        elseif ($i->min_threshold > 0 && $total <= $i->min_threshold) $status = 'low';
        elseif ($exp && Carbon::parse($exp)->lte(Carbon::today()->addDays(AlertService::NEAR_DAYS))) $status = 'near_expiry';
        return ['item_id' => $i->item_id, 'name' => $i->name, 'barcode' => $i->barcode, 'category' => $i->category, 'unit' => $i->unit,
            'min_threshold' => $i->min_threshold, 'is_emergency' => $i->is_emergency, 'quantity' => $total, 'earliest_expiry' => $exp, 'status' => $status];
    }

    public function index(Request $r)
    {
        $q = Item::query()->orderBy('name');
        if ($s = $r->query('q')) $q->where(fn ($w) => $w->where('name', 'like', "%$s%")->orWhere('barcode', 'like', "%$s%")
            ->orWhereExists(fn ($e) => $e->from('department_stock as ds')->join('batches as b', 'b.batch_id', '=', 'ds.batch_id')->join('departments as d', 'd.department_id', '=', 'ds.department_id')
                ->whereColumn('b.item_id', 'items.item_id')->where('ds.quantity', '>', 0)->where('d.name', 'like', "%$s%")));
        if ($c = $r->query('category')) $q->where('category', $c);
        $dept = $r->integer('department_id') ?: null;
        $rows = $q->get()->map(fn ($i) => $this->row($i, $dept));
        if ($st = $r->query('status')) $rows = $rows->where('status', $st);
        if ($f = $r->query('expiry_from')) $rows = $rows->filter(fn ($x) => $x['earliest_expiry'] && $x['earliest_expiry'] >= $f);
        if ($t = $r->query('expiry_to')) $rows = $rows->filter(fn ($x) => $x['earliest_expiry'] && $x['earliest_expiry'] <= $t);
        if ($dept) $rows = $rows->filter(fn ($x) => $x['quantity'] > 0);
        return $rows->values();
    }

    public function show(int $id)
    {
        $i = Item::findOrFail($id);
        $stock = DB::table('department_stock')->join('batches', 'batches.batch_id', '=', 'department_stock.batch_id')
            ->join('departments', 'departments.department_id', '=', 'department_stock.department_id')
            ->where('batches.item_id', $id)->where('department_stock.quantity', '>', 0)
            ->orderBy('batches.expiry_date')
            ->get(['departments.name as department', 'department_stock.department_id', 'batches.batch_number', 'batches.expiry_date', 'department_stock.quantity']);
        return $this->row($i) + ['stock_by_department' => $stock];
    }

    public function barcode(string $code)
    {
        $i = Item::where('barcode', $code)->first();
        if (!$i) return response()->json(['found' => false, 'message' => 'الصنف غير موجود'], 404);
        return ['found' => true, 'item' => $this->show($i->item_id)];
    }

    public function store(Request $r, StockService $stock, AuditService $audit)
    {
        $hid = $r->user()->hospital_id;
        $d = $r->validate([
            'name' => 'required|string|max:150',
            'barcode' => ['required', 'string', 'max:60', Rule::unique('items', 'barcode')->where('hospital_id', $hid)],
            'category' => 'nullable|string|max:60', 'unit' => 'nullable|string|max:30',
            'min_threshold' => 'nullable|integer|min:0', 'is_emergency' => 'nullable|boolean',
            'initial' => 'nullable|array', 'initial.department_id' => 'required_with:initial|integer', 'initial.quantity' => 'required_with:initial|integer|min:1',
            'initial.batch_number' => 'required_with:initial|string|max:60', 'initial.expiry_date' => 'required_with:initial|date',
        ]);
        $item = DB::transaction(function () use ($d, $r, $stock) {
            $item = Item::create(collect($d)->only(['name', 'barcode', 'category', 'unit', 'min_threshold', 'is_emergency'])->all());
            if (!empty($d['initial'])) $stock->receive($r->user(), $item, $d['initial']['department_id'], $d['initial']['quantity'], $d['initial']['batch_number'], $d['initial']['expiry_date']);
            return $item;
        });
        $audit->log('ITEM_CREATED', 'item:' . $item->item_id);
        return response()->json($this->row($item), 201);
    }

    /** FR-21: record received supplies. Body: { department_id, quantity, batch_number, expiry_date, source? } */
    public function receive(Request $r, int $id, StockService $stock, AuditService $audit)
    {
        $i = Item::findOrFail($id);
        $d = $r->validate(['department_id' => 'required|integer', 'quantity' => 'required|integer|min:1', 'batch_number' => 'required|string|max:60',
            'expiry_date' => 'required|date|after_or_equal:today', 'client_uuid' => 'nullable|uuid|unique:stock_movements,client_uuid']);
        $m = $stock->receive($r->user(), $i, $d['department_id'], $d['quantity'], $d['batch_number'], $d['expiry_date'], 'PURCHASE', null, $d['client_uuid'] ?? null);
        $audit->log('STOCK_RECEIVED', 'item:' . $id);
        return response()->json($this->row($i) + ['movement_id' => $m->movement_id], 201);
    }

    public function update(Request $r, int $id, AuditService $audit)
    {
        $i = Item::findOrFail($id);
        $d = $r->validate([
            'name' => 'sometimes|string|max:150',
            'barcode' => ['sometimes', 'string', 'max:60', Rule::unique('items', 'barcode')->where('hospital_id', $i->hospital_id)->ignore($id, 'item_id')],
            'category' => 'nullable|string|max:60', 'unit' => 'sometimes|string|max:30',
            'min_threshold' => 'sometimes|integer|min:0', 'is_emergency' => 'sometimes|boolean']);
        $i->update($d); $audit->log('ITEM_UPDATED', 'item:' . $id);
        return $this->row($i);
    }

    public function destroy(int $id, AuditService $audit)
    {
        $i = Item::findOrFail($id);
        if (DB::table('stock_movements')->where('item_id', $id)->exists())
            return response()->json(['message' => 'لا يمكن حذف صنف له حركات مخزون (تُحفظ الحركات دائماً)'], 422);
        $i->delete(); $audit->log('ITEM_DELETED', 'item:' . $id);
        return ['ok' => true];
    }

    /** CSV: name,barcode,category,unit,min_threshold,is_emergency */
    public function import(Request $r, AuditService $audit)
    {
        $r->validate(['file' => 'required|file|mimes:csv,txt|max:2048']);
        $h = fopen($r->file('file')->getRealPath(), 'r'); $head = array_map('trim', fgetcsv($h) ?: []);
        $made = 0; $skipped = [];
        while (($row = fgetcsv($h)) !== false) {
            $x = array_combine($head, array_pad($row, count($head), null));
            if (empty($x['name']) || empty($x['barcode'])) { $skipped[] = $x['barcode'] ?? '?'; continue; }
            if (Item::where('barcode', $x['barcode'])->exists()) { $skipped[] = $x['barcode']; continue; }
            Item::create(['name' => $x['name'], 'barcode' => $x['barcode'], 'category' => $x['category'] ?? null, 'unit' => $x['unit'] ?: 'box',
                'min_threshold' => (int) ($x['min_threshold'] ?? 0), 'is_emergency' => in_array(strtolower((string) ($x['is_emergency'] ?? '')), ['1', 'true', 'yes'])]);
            $made++;
        }
        fclose($h); $audit->log('ITEMS_IMPORTED', "count:$made");
        return ['imported' => $made, 'skipped' => $skipped];
    }

    /** FR-22: ?format=csv (default) | xlsx | html (printable) | json */
    public function export(Request $r)
    {
        $rows = Item::orderBy('name')->get()->map(fn ($i) => $this->row($i))
            ->map(fn ($x) => [$x['name'], $x['barcode'], $x['category'], $x['unit'], $x['min_threshold'], $x['quantity'], $x['earliest_expiry'], $x['status']])->all();
        $r->query->set('format', $r->query('format', 'csv'));
        return \App\Support\Export::respond($r, 'inventory', 'الجرد', ['name', 'barcode', 'category', 'unit', 'min_threshold', 'quantity', 'earliest_expiry', 'status'], $rows);
    }
}
