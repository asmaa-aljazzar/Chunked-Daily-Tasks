<?php

namespace App\Providers;

use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if ($this->app->environment('local') && $this->app->runningInConsole()) {
            // Laravel's reloadable dev server otherwise strips custom PHP scan dirs
            // before starting its child PHP process.
            \Illuminate\Foundation\Console\ServeCommand::$passthroughVariables[] = 'PHP_INI_SCAN_DIR';
        }
        ResetPassword::createUrlUsing(function (object $notifiable, string $token) {
            return rtrim(config('app.frontend_url'), '/').'/password-reset/'.rawurlencode($token).'?'.http_build_query(['email' => $notifiable->getEmailForPasswordReset()], '', '&', PHP_QUERY_RFC3986);
        });
    }
}
