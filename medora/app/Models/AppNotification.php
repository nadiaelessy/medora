<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use App\Models\Concerns\BelongsToHospital;

class AppNotification extends Model
{
    use BelongsToHospital;
    protected $table='notifications';
    protected $primaryKey='notification_id';
    public $timestamps=false;
    protected $fillable=['hospital_id','user_id','type','message','is_read'];
    protected $casts=['is_read'=>'boolean'];
}
