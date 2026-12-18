<?php
namespace App\Http\Controllers;

use App\Models\Hospital;
use App\Models\User;
use App\Services\AccessControlService;
use App\Services\AuditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    const MAX_ATTEMPTS = 5, LOCK_MINUTES = 15;

    /** Step 1: find the hospital from the email domain (FR-03). */
    public function hospital(Request $r)
    {
        $d = $r->validate(['email' => 'required|email']);
        $domain = strtolower(substr(strrchr($d['email'], '@'), 1));
        $h = Hospital::where('email_domain', $domain)->first();
        // platform admins have no hospital; answer generically to avoid user enumeration
        return response()->json(['hospital' => $h && $h->status === 'ACTIVE' ? ['name' => $h->name, 'subscription_expired' => $h->subscription_expired] : null]);
    }

    /** Step 2: log in (FR-01, FR-02, FR-04). */
    public function login(Request $r, AuditService $audit)
    {
        $d = $r->validate(['email' => 'required|email', 'password' => 'required|string']);
        $fail = fn () => response()->json(['message' => 'البريد الإلكتروني أو كلمة المرور غير صحيحة'], 422); // generic on purpose
        $u = User::where('email', strtolower($d['email']))->first();
        if (!$u) { $audit->log('LOGIN_FAILED', 'user', null, null); return $fail(); }
        if ($u->locked_until && $u->locked_until->isFuture()) { $audit->log('LOGIN_BLOCKED', 'user', $u->user_id, $u->hospital_id); return $fail(); }
        if (!Hash::check($d['password'], $u->password_hash) || !$u->is_active || ($u->hospital && $u->hospital->status !== 'ACTIVE')) {
            $n = $u->failed_attempts + 1;
            $u->update(['failed_attempts' => $n, 'locked_until' => $n >= self::MAX_ATTEMPTS ? now()->addMinutes(self::LOCK_MINUTES) : null]);
            $audit->log('LOGIN_FAILED', 'user', $u->user_id, $u->hospital_id);
            return $fail();
        }
        // Correct password but the hospital's subscription has ended: say so clearly (only after the password is verified).
        if ($u->hospital && $u->hospital->subscription_expired) {
            $audit->log('LOGIN_SUBSCRIPTION_EXPIRED', 'user', $u->user_id, $u->hospital_id);
            return response()->json(['message' => 'انتهى اشتراك مستشفاكم بتاريخ ' . $u->hospital->subscription_ends_at->format('Y-m-d') . '. يرجى التواصل مع إدارة منصة ميدورا لتجديد الاشتراك.', 'code' => 'SUBSCRIPTION_EXPIRED'], 403);
        }
        $u->update(['failed_attempts' => 0, 'locked_until' => null, 'last_login_at' => now()]);
        Auth::login($u); $r->session()->regenerate();
        $audit->log('LOGIN', 'user', $u->user_id, $u->hospital_id);
        return $this->me($r);
    }

    public function logout(Request $r, AuditService $audit)
    {
        $audit->log('LOGOUT', 'user');
        Auth::logout(); $r->session()->invalidate(); $r->session()->regenerateToken();
        return response()->json(['ok' => true]);
    }

    public function me(Request $r)
    {
        $u = $r->user()->load('role', 'hospital');
        $h = $u->hospital;
        return response()->json(['user' => ['id' => $u->user_id, 'name' => $u->full_name, 'email' => $u->email, 'role' => $u->role->name, 'hospital' => $h?->name,
            'subscription' => $h && $h->subscription_ends_at ? ['ends_at' => $h->subscription_ends_at->format('Y-m-d'), 'days_left' => $h->subscription_days_left] : null],
            'permissions' => app(AccessControlService::class)->codesFor($u)]);
    }
}
