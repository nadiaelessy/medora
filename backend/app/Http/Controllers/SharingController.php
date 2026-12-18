<?php
namespace App\Http\Controllers;

use App\Models\Hospital;
use App\Models\InterHospitalRequest;
use App\Models\Item;
use App\Models\RequestResponse;
use App\Models\User;
use App\Services\AccessControlService;
use App\Services\AlertService;
use App\Services\AuditService;
use Illuminate\Http\Request;

/** FR-29, FR-30: exchange requests between hospitals. Only the item name and quantity cross hospital boundaries. */
class SharingController extends Controller
{
    public function store(Request $r, AlertService $alerts, AccessControlService $acl, AuditService $audit)
    {
        $d = $r->validate(['item_id' => 'required|integer', 'quantity' => 'required|integer|min:1', 'urgency' => 'required|in:NORMAL,HIGH,CRITICAL']);
        $item = Item::findOrFail($d['item_id']); $me = $r->user();
        $req = InterHospitalRequest::create(['requesting_hospital_id' => $me->hospital_id, 'item_id' => $item->item_id, 'created_by' => $me->user_id, 'quantity' => $d['quantity'], 'urgency' => $d['urgency']]);
        $others = Hospital::where('status', 'ACTIVE')->where('hospital_id', '!=', $me->hospital_id)->pluck('hospital_id');
        foreach (User::whereIn('hospital_id', $others)->where('is_active', true)->get() as $u)
            if ($acl->has($u, 'EXCHANGE_RESPOND')) $alerts->notify($u->hospital_id, $u->user_id, 'EXCHANGE_REQUEST', "طلب تبادل ({$d['urgency']}): {$item->name} × {$d['quantity']} من {$me->hospital->name}");
        $audit->log('EXCHANGE_REQUESTED', 'request:' . $req->request_id);
        return response()->json($req, 201);
    }

    /** Own requests (with responses) and incoming open requests from other hospitals. */
    public function index(Request $r)
    {
        $hid = $r->user()->hospital_id;
        $own = InterHospitalRequest::where('requesting_hospital_id', $hid)->with('responses')->orderByDesc('request_id')->get();
        $incoming = InterHospitalRequest::where('requesting_hospital_id', '!=', $hid)->where('status', 'OPEN')->with('hospital:hospital_id,name')
            ->orderByDesc('request_id')->get()->map(fn ($q) => [
                'request_id' => $q->request_id, 'hospital' => $q->hospital->name, 'item' => \DB::table('items')->where('item_id', $q->item_id)->value('name'),
                'quantity' => $q->quantity, 'urgency' => $q->urgency, 'created_at' => $q->created_at]);
        return ['own' => $own, 'incoming' => $incoming];
    }

    public function respond(Request $r, int $id, AlertService $alerts, AuditService $audit)
    {
        $d = $r->validate(['decision' => 'required|in:ACCEPTED,DECLINED', 'quantity_offered' => 'required_if:decision,ACCEPTED|integer|min:0']);
        $me = $r->user(); $req = InterHospitalRequest::where('status', 'OPEN')->where('requesting_hospital_id', '!=', $me->hospital_id)->findOrFail($id);
        $resp = RequestResponse::create(['request_id' => $id, 'responding_hospital_id' => $me->hospital_id, 'responded_by' => $me->user_id,
            'decision' => $d['decision'], 'quantity_offered' => $d['decision'] === 'ACCEPTED' ? $d['quantity_offered'] : 0]);
        if ($d['decision'] === 'ACCEPTED') $req->update(['status' => 'ACCEPTED']);
        $alerts->notify($req->requesting_hospital_id, $req->created_by, 'EXCHANGE_ANSWER', "{$me->hospital->name}: " . ($d['decision'] === 'ACCEPTED' ? "وافق على تقديم {$resp->quantity_offered}" : 'اعتذر عن الطلب'));
        $audit->log('EXCHANGE_RESPONDED', 'request:' . $id);
        return response()->json($resp, 201);
    }
}
