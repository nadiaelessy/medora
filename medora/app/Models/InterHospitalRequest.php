<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class InterHospitalRequest extends Model
{
    protected $table='inter_hospital_requests';
    protected $primaryKey='request_id';
    public $timestamps=false;
    protected $fillable=['requesting_hospital_id','item_id','created_by','quantity','urgency','status'];
    public function responses(){return $this->hasMany(RequestResponse::class,'request_id','request_id');}
    public function hospital(){return $this->belongsTo(Hospital::class,'requesting_hospital_id','hospital_id');}
}
