<?php

namespace App\Support;

use Illuminate\Support\Facades\Storage;

final class PrivateUploadStorage
{
    public static function disk()
    {
        $name=config('filesystems.private_upload_disk','local');
        abort_unless(in_array($name,['local','s3'],true),503,'Private upload storage is not configured.');
        return Storage::disk($name);
    }

    public static function response(string $path,array $headers=[])
    {
        $disk=self::disk();
        $headers=['Content-Disposition'=>'inline','Cache-Control'=>'private, no-store','X-Content-Type-Options'=>'nosniff',...$headers];
        // Preserve local byte-range support and stream remote objects through
        // the authenticated controller, never expose a public bucket URL.
        if(config('filesystems.private_upload_disk','local')==='local') {
            return response()->file($disk->path($path),$headers);
        }
        return $disk->response($path,basename($path),$headers,'inline');
    }
}
