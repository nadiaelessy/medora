<?php
namespace App\Models\Concerns;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Auth;

/** Multi-tenant isolation (NFR-S4): every query is limited to the hospital of the logged-in user. */
trait BelongsToHospital
{
    protected static function bootBelongsToHospital(): void
    {
        static::addGlobalScope('hospital', function (Builder $q) {
            $u = Auth::user();
            if ($u && $u->hospital_id) {
                $q->where($q->getModel()->getTable() . '.hospital_id', $u->hospital_id);
            }
        });
        static::creating(function ($m) {
            $u = Auth::user();
            if ($u && $u->hospital_id && empty($m->hospital_id)) $m->hospital_id = $u->hospital_id;
        });
    }
}
