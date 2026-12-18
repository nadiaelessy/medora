<?php
namespace App\Http\Controllers;

use App\Models\DonationShipment;
use App\Models\StockMovement;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** FR-31..FR-34. CSV/JSON here; PDF/Excel rendering can be added with barryvdh/laravel-dompdf and maatwebsite/excel. */
class ReportController extends Controller
{
    public static function csv(string $name, array $head, array $rows)
    {
        return response()->streamDownload(function () use ($head, $rows) {
            $o = fopen('php://output', 'w'); fwrite($o, "\xEF\xBB\xBF"); fputcsv($o, $head);
            foreach ($rows as $r) fputcsv($o, $r); fclose($o);
        }, $name, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    private function out(Request $r, string $name, array $head, array $rows)
    {
        return $r->query('format') === 'csv' ? self::csv("$name.csv", $head, $rows) : response()->json(['columns' => $head, 'rows' => $rows]);
    }

    public function show(Request $r, string $type)
    {
        $from = $r->query('from'); $to = $r->query('to');
        $hid = $r->user()->hospital_id;
        switch ($type) {
            case 'stock':
                $rows = DB::table('department_stock as s')->join('batches as b', 'b.batch_id', '=', 's.batch_id')->join('items as i', 'i.item_id', '=', 'b.item_id')
                    ->join('departments as d', 'd.department_id', '=', 's.department_id')->where('i.hospital_id', $hid)->where('s.quantity', '>', 0)
                    ->orderBy('i.name')->get(['i.name', 'd.name as department', 'b.batch_number', 'b.expiry_date', 's.quantity'])->map(fn ($x) => array_values((array) $x))->all();
                return $this->out($r, 'stock', ['item', 'department', 'batch', 'expiry_date', 'quantity'], $rows);
            case 'expiry':
                $rows = DB::table('department_stock as s')->join('batches as b', 'b.batch_id', '=', 's.batch_id')->join('items as i', 'i.item_id', '=', 'b.item_id')
                    ->where('i.hospital_id', $hid)->where('s.quantity', '>', 0)->whereDate('b.expiry_date', '<=', now()->addDays(30))->orderBy('b.expiry_date')
                    ->get(['i.name', 'b.batch_number', 'b.expiry_date', 's.quantity'])->map(fn ($x) => array_values((array) $x))->all();
                return $this->out($r, 'expiry', ['item', 'batch', 'expiry_date', 'quantity'], $rows);
            case 'movements':
                $rows = StockMovement::with('item:item_id,name', 'user:user_id,full_name')->when($from, fn ($q) => $q->whereDate('created_at', '>=', $from))->when($to, fn ($q) => $q->whereDate('created_at', '<=', $to))
                    ->orderByDesc('movement_id')->get()->map(fn ($m) => [$m->created_at, $m->movement_type, $m->item->name, $m->quantity, $m->user->full_name])->all();
                return $this->out($r, 'movements', ['time', 'type', 'item', 'quantity', 'user'], $rows);
            case 'donations':
                $rows = DonationShipment::when($from, fn ($q) => $q->whereDate('arrival_date', '>=', $from))->when($to, fn ($q) => $q->whereDate('arrival_date', '<=', $to))
                    ->get()->map(fn ($s) => [$s->donation_id, $s->donor_organization, $s->arrival_date, $s->status])->all();
                return $this->out($r, 'donations', ['id', 'donor', 'arrival_date', 'status'], $rows);
        }
        abort(404);
    }
}
