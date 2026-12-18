<?php
namespace App\Http\Controllers;

use App\Models\Hospital;
use App\Models\Role;
use App\Models\User;
use App\Services\AuditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

/** Platform administrator: hospitals, subscriptions and first hospital-admin accounts (FR-06, FR-07). */
class PlatformController extends Controller
{
    public function index() { return Hospital::orderBy('name')->get(); }

    public function store(Request $r, AuditService $audit)
    {
        $d = $r->validate([
            'name' => 'required|string|max:150', 'address' => 'nullable|string|max:255',
            'email_domain' => 'required|string|max:100|unique:hospitals,email_domain|regex:/^[a-z0-9.-]+\.[a-z]{2,}$/i',
            'subscription_ends_at' => 'nullable|date',
            'admin_name' => 'required|string|max:120', 'admin_email' => 'required|email|max:150|unique:users,email',
            'admin_password' => 'required|string|min:8',
        ]);
        $d['email_domain'] = strtolower($d['email_domain']);
        if (strtolower(substr(strrchr($d['admin_email'], '@'), 1)) !== $d['email_domain'])
            return response()->json(['message' => 'نطاق بريد المدير يجب أن يطابق نطاق المستشفى'], 422);
        $h = DB::transaction(function () use ($d) {
            $h = Hospital::create(['name' => $d['name'], 'address' => $d['address'] ?? null, 'email_domain' => $d['email_domain'], 'subscription_ends_at' => $d['subscription_ends_at'] ?? null]);
            User::create(['hospital_id' => $h->hospital_id, 'role_id' => Role::where('name', 'Hospital Administrator')->value('role_id'),
                'full_name' => $d['admin_name'], 'email' => strtolower($d['admin_email']), 'password_hash' => Hash::make($d['admin_password'])]);
            return $h;
        });
        $audit->log('HOSPITAL_CREATED', 'hospital:' . $h->hospital_id);
        return response()->json($h->fresh(), 201);
    }

    /** FR-06: edit hospital name / address / subscription end date. The e-mail domain is fixed once created (it routes logins). */
    public function update(Request $r, Hospital $hospital, AuditService $audit)
    {
        $d = $r->validate(['name' => 'sometimes|string|max:150', 'address' => 'nullable|string|max:255', 'subscription_ends_at' => 'sometimes|nullable|date']);
        $hospital->update($d);
        $audit->log(array_key_exists('subscription_ends_at', $d) ? 'HOSPITAL_SUBSCRIPTION_SET' : 'HOSPITAL_UPDATED', 'hospital:' . $hospital->hospital_id);
        return $hospital->fresh();
    }

    public function setStatus(Request $r, Hospital $hospital, AuditService $audit)
    {
        $d = $r->validate(['status' => 'required|in:ACTIVE,SUSPENDED']);
        $hospital->update($d);
        $audit->log('HOSPITAL_' . $d['status'], 'hospital:' . $hospital->hospital_id);
        return $hospital;
    }
}
