<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class Hospital extends Model
{
    protected $table='hospitals';
    protected $primaryKey='hospital_id';
    public $timestamps=false;
    protected $fillable=['name','address','email_domain','status'];
}
