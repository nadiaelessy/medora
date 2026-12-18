<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use App\Models\Concerns\BelongsToHospital;

class Department extends Model
{
    use BelongsToHospital;
    protected $table='departments';
    protected $primaryKey='department_id';
    public $timestamps=false;
    protected $fillable=['hospital_id','name','is_visible'];
    protected $casts=['is_visible'=>'boolean'];
}
