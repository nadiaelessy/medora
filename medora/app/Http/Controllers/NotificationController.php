<?php
namespace App\Http\Controllers;

use App\Models\AppNotification;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    private function mine(Request $r) { return AppNotification::where(fn ($q) => $q->whereNull('user_id')->orWhere('user_id', $r->user()->user_id)); }
    public function index(Request $r) { return $this->mine($r)->orderByDesc('notification_id')->limit(100)->get(); }
    public function read(Request $r, int $id) { $this->mine($r)->findOrFail($id)->update(['is_read' => true]); return ['ok' => true]; }
    public function readAll(Request $r) { $this->mine($r)->update(['is_read' => true]); return ['ok' => true]; }
}
