<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use App\Models\Concerns\BelongsToHospital;

class StockMovement extends Model
{
    use BelongsToHospital;
    protected $table='stock_movements';
    protected $primaryKey='movement_id';
    public $timestamps=false;
    protected $fillable=['hospital_id','user_id','item_id','batch_id','source_department_id','destination_department_id','movement_type','quantity','client_uuid'];
    public function item(){return $this->belongsTo(Item::class,'item_id','item_id');}
    public function user(){return $this->belongsTo(User::class,'user_id','user_id');}
}
