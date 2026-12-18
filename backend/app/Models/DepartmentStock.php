<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class DepartmentStock extends Model
{
    protected $table='department_stock';
    protected $primaryKey='stock_id';
    public $timestamps=false;
    protected $fillable=['department_id','batch_id','quantity'];
    public function batch(){return $this->belongsTo(Batch::class,'batch_id','batch_id');}
}
