<?php
namespace App\Http\Controllers;

use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use App\Services\AccessControlService;
use App\Services\AuditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/** Staff accounts and permission exceptions of the logged-in hospital (FR-09, FR-10). */
class UserController extends Controller
{
    private function mine() { return User::where('hospital_id', auth()->user()->hospital_id); }

    public function index(AccessControlService $acl)
    {
        return $this->mine()->with('role')->orderBy('full_name')->get()->map(fn ($u) => [
            'id' => $u->user_id, 'name' => $u->full_name, 'email' => $u->email, 'role' => $u->role->name, 'active' => $u->is_active,
            'permissions' => $acl->codesFor($u)]);
    }

    public function store(Request $r, AuditService $audit)
    {
        $me = $r->user();
        $d = $r->validate(['full_name' => 'required|string|max:120', 'email' => 'required|email|max:150|unique:users,email',
            'password' => 'required|string|min:8', 'role' => 'required|in:Hospital Administrator,Inventory Manager,Pharmacist,Medical Staff']);
        if (strtolower(substr(strrchr($d['email'], '@'), 1)) !== $me->hospital->email_domain)
            return response()->json(['message' => 'نطاق البريد لا يطابق نطاق المستشفى'], 422);
        $u = User::create(['hospital_id' => $me->hospital_id, 'role_id' => Role::where('name', $d['role'])->value('role_id'),
            'full_name' => $d['full_name'], 'email' => strtolower($d['email']), 'password_hash' => Hash::make($d['password'])]);
        $audit->log('USER_CREATED', 'user:' . $u->user_id);
        return response()->json(['id' => $u->user_id], 201);
    }

    public function update(Request $r, int $id, AuditService $audit)
    {
        $u = $this->mine()->findOrFail($id);
        $d = $r->validate(['full_name' => 'sometimes|string|max:120', 'is_active' => 'sometimes|boolean',
            'role' => 'sometimes|in:Hospital Administrator,Inventory Manager,Pharmacist,Medical Staff', 'password' => 'sometimes|string|min:8']);
        if (isset($d['role'])) { $u->role_id = Role::where('name', $d['role'])->value('role_id'); }
        if (isset($d['password'])) { $u->password_hash = Hash::make($d['password']); }
        if (isset($d['full_name'])) $u->full_name = $d['full_name'];
        if (isset($d['is_active'])) {
            if ($u->user_id === $r->user()->user_id && !$d['is_active']) return response()->json(['message' => 'لا يمكنك تعطيل حسابك'], 422);
            $u->is_active = $d['is_active'];
        }
        $u->save(); $audit->log('USER_UPDATED', 'user:' . $u->user_id);
        return ['ok' => true];
    }

    /** Body: { grants: ["CODE", ...], revokes: ["CODE", ...] } — stored as exceptions to the role defaults. */
    public function permissions(Request $r, int $id, AuditService $audit)
    {
        $u = $this->mine()->findOrFail($id);
        $d = $r->validate(['grants' => 'array', 'grants.*' => 'string', 'revokes' => 'array', 'revokes.*' => 'string']);
        $u->permissionOverrides()->detach();
        foreach (['grants' => true, 'revokes' => false] as $k => $flag)
            foreach ($d[$k] ?? [] as $code) {
                $p = Permission::where('code', $code)->first();
                if ($p && $code !== 'HOSPITAL_MANAGE') $u->permissionOverrides()->attach($p->permission_id, ['is_granted' => $flag]);
            }
        $audit->log('PERMISSIONS_CHANGED', 'user:' . $u->user_id);
        return ['ok' => true];
    }
}
