<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use App\Models\Concerns\BelongsToHospital;

class DonationShipment extends Model
{
    use BelongsToHospital;
    protected $table='donation_shipments';
    protected $primaryKey='donation_id';
    public $timestamps=false;
    protected $fillable=['hospital_id','received_by','donor_organization','arrival_date','status','confirmed_at'];
    public function lines(){return $this->hasMany(DonationItem::class,'donation_id','donation_id');}
}
