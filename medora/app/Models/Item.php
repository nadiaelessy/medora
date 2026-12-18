<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use App\Models\Concerns\BelongsToHospital;

class Item extends Model
{
    use BelongsToHospital;
    protected $table='items';
    protected $primaryKey='item_id';
    public $timestamps=false;
    protected $fillable=['hospital_id','name','barcode','category','unit','min_threshold','is_emergency'];
    protected $casts=['is_emergency'=>'boolean'];
    public function batches(){return $this->hasMany(Batch::class,'item_id','item_id');}
}
