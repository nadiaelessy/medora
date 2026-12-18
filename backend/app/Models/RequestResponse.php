<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class RequestResponse extends Model
{
    protected $table='request_responses';
    protected $primaryKey='response_id';
    public $timestamps=false;
    protected $fillable=['request_id','responding_hospital_id','responded_by','decision','quantity_offered'];
}
