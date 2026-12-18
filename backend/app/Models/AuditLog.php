<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class AuditLog extends Model
{
    protected $table='audit_logs';
    protected $primaryKey='log_id';
    public $timestamps=false;
    protected $fillable=['user_id','hospital_id','action','entity','ip_address'];
}
