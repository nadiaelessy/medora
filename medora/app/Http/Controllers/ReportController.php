<?php
namespace App\Http\Controllers;

use App\Models\DonationShipment;
use App\Models\StockMovement;
use App\Services\AlertService;
use App\Support\Export;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * FR-31..FR-34. Every report: JSON (default), ?format=csv|xlsx|html (html = print-ready page, "Save as PDF" in the browser).
 * Types: stock, expiry, expired, low-stock, movements, donations, donations-by-donor.
 */
class ReportController extends Controller
{
    public static function csv(string $name, array $head, array $rows) { return Export::csv($name, $head, $rows); }

    private function rows($q, array $cols)
    {
        return $q->get($cols)->map(fn ($x) => array_values((array) $x))->all();
    }

    public function show(Request $r, string $type)
    {
        $from = $r->query('from'); $to = $r->query('to'); $hid = $r->user()->hospital_id;
        $stockQ = fn () => DB::table('department_stock as s')->join('batches as b', 'b.batch_id', '=', 's.batch_id')->join('items as i', 'i.item_id', '=', 'b.item_id')
            ->where('i.hospital_id', $hid)->where('s.quantity', '>', 0);
        switch ($type) {
            case 'stock':
                $rows = $this->rows($stockQ()->join('departments as d', 'd.department_id', '=', 's.department_id')->orderBy('i.name')->orderBy('b.expiry_date'),
                    ['i.name', 'd.name as department', 'b.batch_number', 'b.expiry_date', 's.quantity']);
                return Export::respond($r, 'stock', 'تقرير المخزون المتبقي', ['item', 'department', 'batch', 'expiry_date', 'quantity'], $rows);
            case 'expiry':
                $rows = $this->rows($stockQ()->whereDate('b.expiry_date', '<=', now()->addDays(AlertService::NEAR_DAYS))->orderBy('b.expiry_date'),
                    ['i.name', 'b.batch_number', 'b.expiry_date', 's.quantity']);
                $rows = array_map(function ($x) { $d = (int) Carbon::today()->diffInDays(Carbon::parse($x[2]), false); return [$x[0], $x[1], $x[2], $d, $x[3]]; }, $rows);
                return Export::respond($r, 'expiry', 'الأصناف قريبة الانتهاء والمنتهية', ['item', 'batch', 'expiry_date', 'days_left', 'quantity'], $rows);
            case 'expired':
                $rows = $this->rows($stockQ()->whereDate('b.expiry_date', '<', Carbon::today())->orderBy('b.expiry_date'),
                    ['i.name', 'b.batch_number', 'b.expiry_date', 's.quantity']);
                return Export::respond($r, 'expired', 'الأصناف المنتهية الصلاحية', ['item', 'batch', 'expiry_date', 'quantity'], $rows);
            case 'low-stock':
                $alerts = app(AlertService::class); $rows = [];
                foreach (\App\Models\Item::orderBy('name')->get() as $i) {
                    $t = $alerts->totalQty($i->item_id);
                    if ($i->min_threshold > 0 && $t <= $i->min_threshold) $rows[] = [$i->name, $t, $i->min_threshold, $i->min_threshold - $t];
                }
                return Export::respond($r, 'low-stock', 'الأصناف المنخفضة', ['item', 'quantity', 'min', 'missing'], $rows);
            case 'movements':
                $rows = StockMovement::with('item:item_id,name', 'user:user_id,full_name')
                    ->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to))
                    ->when($r->query('type'), fn ($q, $v) => $q->where('movement_type', $v))
                    ->orderByDesc('movement_id')->get()->map(fn ($m) => [(string) $m->created_at, $m->movement_type, $m->item->name, $m->quantity, $m->user->full_name])->all();
                return Export::respond($r, 'movements', 'سجل حركة المخزون', ['time', 'type', 'item', 'quantity', 'user'], $rows);
            case 'donations':
                $rows = DonationShipment::when($from, fn ($q) => $q->whereDate('arrival_date', '>=', $from))->when($to, fn ($q) => $q->whereDate('arrival_date', '<=', $to))
                    ->when($r->query('status'), fn ($q, $v) => $q->where('status', $v))
                    ->orderByDesc('donation_id')->get()->map(fn ($s) => [$s->donation_id, $s->donor_organization, (string) $s->arrival_date, $s->status])->all();
                return Export::respond($r, 'donations', 'تقرير التبرعات', ['id', 'donor', 'arrival_date', 'status'], $rows);
            case 'donations-by-donor': // FR-27: confirmed donations tracked separately by source
                $rows = DB::table('donation_items as di')->join('donation_shipments as s', 's.donation_id', '=', 'di.donation_id')->join('items as i', 'i.item_id', '=', 'di.item_id')
                    ->where('s.hospital_id', $hid)->where('s.status', 'CONFIRMED')
                    ->when($from, fn ($q) => $q->whereDate('s.arrival_date', '>=', $from))->when($to, fn ($q) => $q->whereDate('s.arrival_date', '<=', $to))
                    ->groupBy('s.donor_organization', 'i.name')->orderBy('s.donor_organization')->orderBy('i.name')
                    ->selectRaw('s.donor_organization as donor, i.name as item, SUM(di.quantity) as quantity, COUNT(DISTINCT s.donation_id) as shipments')->get()
                    ->map(fn ($x) => [$x->donor, $x->item, (int) $x->quantity, (int) $x->shipments])->all();
                return Export::respond($r, 'donations-by-donor', 'التبرعات حسب الجهة المانحة', ['donor', 'item', 'quantity', 'shipments'], $rows);
        }
        abort(404);
    }
}
