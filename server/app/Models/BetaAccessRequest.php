<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BetaAccessRequest extends Model
{
    protected $fillable = ['name','email','note','status','max_uses','used_count','invite_hash','invite_expires_at','reviewed_by','reviewed_at','admitted_user_id','consumed_at'];
    protected $hidden = ['invite_hash'];
    protected function casts(): array
    {
        return ['max_uses'=>'integer','used_count'=>'integer','invite_expires_at'=>'datetime','reviewed_at'=>'datetime','consumed_at'=>'datetime'];
    }
}
