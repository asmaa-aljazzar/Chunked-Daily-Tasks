<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class BootstrapAdmin extends Command
{
    protected $signature = 'chunked:bootstrap-admin {--email=} {--name=Chunked Admin}';
    protected $description = 'Create the first owner-admin account without any built-in credentials';

    public function handle(): int
    {
        $email=strtolower(trim((string)$this->option('email')));
        $name=trim((string)$this->option('name'));
        if (!filter_var($email,FILTER_VALIDATE_EMAIL)||strlen($email)>255||$name===''||strlen($name)>120) {
            $this->error('Supply a valid --email and --name.');
            return self::FAILURE;
        }
        if (User::where('email',$email)->where('role','admin')->exists()) {
            $this->info('This administrator already exists. No password or account was changed.');
            return self::SUCCESS;
        }
        if (User::query()->where('role','admin')->exists()||User::where('email',$email)->exists()) {
            $this->error('An administrator or this email already exists. No privilege changes were made.');
            return self::FAILURE;
        }
        $password=getenv('CHUNKED_BOOTSTRAP_ADMIN_PASSWORD')?:null;
        if (!$password && $this->input->isInteractive()) {
            $password=$this->secret('Choose a strong administrator password (12+ characters)');
            if ($password!==$this->secret('Confirm the password')) { $this->error('Passwords did not match.'); return self::FAILURE; }
        }
        if (!is_string($password)||strlen($password)<12) {
            $this->error('Use a strong password of at least 12 characters via the secret prompt or a temporary private environment variable.');
            return self::FAILURE;
        }
        DB::transaction(function () use ($email,$name,$password) {
            abort_if(User::where('role','admin')->exists()||User::where('email',$email)->exists(),409);
            $user=new User();
            $user->forceFill(['name'=>$name,'email'=>$email,'password'=>Hash::make($password),'role'=>'admin','email_verified_at'=>now()])->save();
        });
        $this->info('First administrator created. Remove the temporary password environment variable.');
        return self::SUCCESS;
    }
}
