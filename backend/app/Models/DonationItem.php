<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;

class DonationItem extends Model
{
    protected $table='donation_items';
    protected $primaryKey='donation_item_id';
    public $timestamps=false;
    protected $fillable=['donation_id','item_id','batch_number','quantity','expiry_date'];
}
