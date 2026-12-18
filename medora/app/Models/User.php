<?php
namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

class User extends Authenticatable
{
    protected $table = 'users';
    protected $primaryKey = 'user_id';
    public $timestamps = false;
    protected $fillable = ['hospital_id','role_id','full_name','email','password_hash','is_active','failed_attempts','locked_until','last_login_at'];
    protected $hidden = ['password_hash'];
    protected $casts = ['is_active' => 'boolean', 'locked_until' => 'datetime', 'last_login_at' => 'datetime'];

    public function getAuthPassword() { return $this->password_hash; }
    public function role() { return $this->belongsTo(Role::class, 'role_id', 'role_id'); }
    public function hospital() { return $this->belongsTo(Hospital::class, 'hospital_id', 'hospital_id'); }
    public function permissionOverrides() { return $this->belongsToMany(Permission::class, 'user_permissions', 'user_id', 'permission_id')->withPivot('is_granted'); }
}
