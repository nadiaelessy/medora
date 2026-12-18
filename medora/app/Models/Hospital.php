<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

class Hospital extends Model
{
    protected $table='hospitals';
    protected $primaryKey='hospital_id';
    public $timestamps=false;
    protected $fillable=['name','address','email_domain','status','subscription_ends_at'];
    protected $casts=['subscription_ends_at'=>'date:Y-m-d'];
    protected $appends=['subscription_expired','subscription_days_left'];

    /** The subscription is valid through the whole end day; NULL means no expiry. */
    public function getSubscriptionExpiredAttribute(): bool
    {
        return $this->subscription_ends_at !== null && Carbon::today()->gt($this->subscription_ends_at);
    }
    /** Days left (0 = last day), null when there is no end date, negative once expired. */
    public function getSubscriptionDaysLeftAttribute(): ?int
    {
        return $this->subscription_ends_at === null ? null : (int) Carbon::today()->diffInDays($this->subscription_ends_at, false);
    }
}
