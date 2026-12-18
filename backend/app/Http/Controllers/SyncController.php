<?php
namespace App\Http\Controllers;

use App\Services\SyncService;
use Illuminate\Http\Request;

class SyncController extends Controller
{
    /** Body: { operations: [{client_uuid,type,item_id,department_id,quantity}] } → per-operation acknowledgements. */
    public function store(Request $r, SyncService $sync)
    {
        $d = $r->validate(['operations' => 'required|array|max:500']);
        return ['acks' => $sync->apply($r->user(), $d['operations'])];
    }
}
