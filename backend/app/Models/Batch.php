<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Batch extends Model
{
    protected $table='batches';
    protected $primaryKey='batch_id';
    public $timestamps=false;
    protected $fillable=['item_id','donation_id','batch_number','expiry_date','source_type','received_date'];
    public function item(){return $this->belongsTo(Item::class,'item_id','item_id');}
    public function stocks(){return $this->hasMany(DepartmentStock::class,'batch_id','batch_id');}
}
