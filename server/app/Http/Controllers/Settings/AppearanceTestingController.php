<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Decoration;
use App\Models\Theme;
use App\Support\AppearanceTesting;
use App\Support\SproutStyle;
use Illuminate\Http\Request;

final class AppearanceTestingController extends Controller
{
    public function update(Request $request)
    {
        $data = $request->validate(['enabled'=>['required','boolean']]);
        $enabled = AppearanceTesting::set($request->user(), $request, (bool)$data['enabled']);
        return response()->json(['beta_test_access'=>$enabled, 'usage'=>app(\App\Services\AiUsageService::class)->status($request->user())])->header('Cache-Control','private, no-store');
    }

    public function __invoke(Request $request)
    {
        $user=$request->user();
        abort_unless(AppearanceTesting::available($user),404);
        // Preview catalog only. It does not touch any purchase, plan, user's
        // settings, or global availability flags. All write endpoints retain
        // their normal entitlement/ownership enforcement.
        $ownedKeys=Theme::ownedThemeKeys($user);
        $planIds=$user->activePaidPlanIds();
        $themes=Theme::query()->whereNull('user_id')->orderBy('name')->get(Theme::PUBLIC_FIELDS)->map(fn($item)=>[...$item->toArray(),...$item->cosmeticAccess($user,$ownedKeys,$planIds),'unlocked'=>true,'testing_only'=>true])->values();
        $owned=Decoration::ownedKeys($user);$premium=$user->hasPremiumSubscription();
        $decorations=Decoration::query()->whereNull('user_id')->orWhere('user_id',$user->id)->orderBy('name')->get()->map(fn($item)=>[...$item->toArray(),...$item->cosmeticAccess($user,$owned,$premium),'available_now'=>true,'unlocked'=>true,'testing_only'=>true])->values();
        $sprout=SproutStyle::catalog($user);
        foreach($sprout as &$slots)foreach($slots as &$item){$item['unlocked']=true;$item['testing_only']=true;}
        unset($item,$slots);
        return response()->json(['beta_test_access'=>AppearanceTesting::enabled($user),'usage'=>app(\App\Services\AiUsageService::class)->status($user),'themes'=>$themes,'decorations'=>$decorations,'sprout_catalog'=>$sprout])->header('Cache-Control','private, no-store');
    }
}
