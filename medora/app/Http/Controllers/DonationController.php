<?php
namespace App\Http\Controllers;

use App\Models\DonationShipment;
use App\Models\Item;
use App\Services\AlertService;
use App\Services\AuditService;
use App\Services\StockService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** FR-26..FR-28: donation shipments stay PENDING until confirmed. */
class DonationController extends Controller
{
    public function index(Request $r)
    {
        return DonationShipment::with('lines')->when($r->query('status'), fn ($q, $s) => $q->where('status', $s))->orderByDesc('donation_id')->get();
    }

    public function store(Request $r, AuditService $audit)
    {
        $d = $r->validate(['donor_organization' => 'required|string|max:150', 'arrival_date' => 'required|date',
            'lines' => 'required|array|min:1', 'lines.*.item_id' => 'required|integer', 'lines.*.batch_number' => 'required|string|max:60',
            'lines.*.quantity' => 'required|integer|min:1', 'lines.*.expiry_date' => 'required|date']);
        $s = DB::transaction(function () use ($d, $r) {
            $s = DonationShipment::create(['received_by' => $r->user()->user_id, 'donor_organization' => $d['donor_organization'], 'arrival_date' => $d['arrival_date']]);
            foreach ($d['lines'] as $l) { Item::findOrFail($l['item_id']); $s->lines()->create($l); }
            return $s;
        });
        app(AlertService::class)->notify($r->user()->hospital_id, null, 'DONATION_PENDING', "شحنة تبرع بانتظار التأكيد من {$d['donor_organization']}");
        $audit->log('DONATION_REGISTERED', 'donation:' . $s->donation_id);
        return response()->json($s->load('lines'), 201);
    }

    /** Body: { department_id }. Expired lines are flagged and NOT added to stock. */
    public function confirm(Request $r, int $id, StockService $stock, AuditService $audit)
    {
        $d = $r->validate(['department_id' => 'required|integer']);
        $s = DonationShipment::with('lines')->findOrFail($id);
        if ($s->status !== 'PENDING') return response()->json(['message' => 'الشحنة ليست قيد الانتظار'], 422);
        $skipped = [];
        DB::transaction(function () use ($s, $d, $r, $stock, &$skipped) {
            foreach ($s->lines as $l) {
                if ($l->expiry_date < now()->toDateString()) { $skipped[] = $l->donation_item_id; continue; }
                $stock->receive($r->user(), Item::findOrFail($l->item_id), $d['department_id'], $l->quantity, $l->batch_number, $l->expiry_date, 'DONATION', $s->donation_id);
            }
            $s->update(['status' => 'CONFIRMED', 'confirmed_at' => now()]);
        });
        $audit->log('DONATION_CONFIRMED', 'donation:' . $id);
        return ['status' => 'CONFIRMED', 'expired_lines_skipped' => $skipped];
    }

    public function reject(int $id, AuditService $audit)
    {
        $s = DonationShipment::findOrFail($id);
        if ($s->status !== 'PENDING') return response()->json(['message' => 'الشحنة ليست قيد الانتظار'], 422);
        $s->update(['status' => 'REJECTED']); $audit->log('DONATION_REJECTED', 'donation:' . $id);
        return ['status' => 'REJECTED'];
    }
}
