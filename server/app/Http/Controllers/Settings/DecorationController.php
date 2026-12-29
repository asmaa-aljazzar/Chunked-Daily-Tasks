<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\Decoration;
use Illuminate\Http\Request;

class DecorationController extends Controller
{
    private function rules(bool $admin): array
    {
        return [
            'name' => 'required|string|min:2|max:60',
            'motif' => ['required', \Illuminate\Validation\Rule::in(Decoration::MOTIFS)],
            'frame' => ['required', \Illuminate\Validation\Rule::in(Decoration::FRAMES)],
            'primary_color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'secondary_color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/D'],
            'season' => $admin ? 'nullable|in:winter,spring,summer,autumn,birthday,newyear,custom' : 'prohibited',
            'starts_on' => $admin ? 'nullable|required_if:season,custom|date_format:Y-m-d' : 'prohibited',
            'ends_on' => $admin ? 'nullable|required_if:season,custom|date_format:Y-m-d|after_or_equal:starts_on' : 'prohibited',
            'theme_id' => $admin ? ['sometimes','nullable','integer', \Illuminate\Validation\Rule::exists('themes','id')->whereNull('user_id')] : 'prohibited',
            'is_active' => $admin ? 'sometimes|boolean' : 'prohibited',
            'access_tier'=>$admin?'sometimes|in:free,premium,individual':'prohibited',
            'price_minor'=>$admin?'nullable|required_if:access_tier,individual|integer|min:50|max:10000':'prohibited',
        ];
    }

    public function index(Request $request): array
    {
        $user = $request->user();
        $settings = $user->settings()->firstOrCreate([]);
        $premium = Decoration::canCustomize($user);
        $canCustomizeCards=$user->hasPremiumSubscription() || $user->role==="admin";
        $canAnimate = Decoration::canAnimateFrame($user);
        $sproutCatalog=\App\Support\SproutStyle::catalog($user);
        $presets = Decoration::query()->whereNull('user_id')->where('is_active', true)->orderBy('name')->get();
        $custom = $premium ? Decoration::query()->where('user_id', $user->id)->orderByDesc('id')->get() : collect();
        $choice = $settings->decoration_id ? $presets->concat($custom)->firstWhere('id', $settings->decoration_id) : null;
        $today = \App\Support\ActivityDays::today($user);
        $birthdayMode = Decoration::birthdayToday($settings, $today);
        $ownedKeys=Decoration::ownedKeys($user);
        $premiumCollections=$user->role==='admin'||$user->hasPremiumSubscription();
        $accessible=$presets->filter(fn($item)=>$item->cosmeticAccess($user,$ownedKeys,$premiumCollections)['unlocked']);
        $automatic = Decoration::automaticFor($accessible, $today, $birthdayMode);
        $presets->each(function ($item) use ($today,$birthdayMode,$user,$ownedKeys,$premiumCollections) {
            foreach($item->cosmeticAccess($user,$ownedKeys,$premiumCollections) as $key=>$value)$item->setAttribute($key,$value);
            $item->setAttribute('available_now', $item->visibleFor($user,$today,$birthdayMode,$ownedKeys));
            if($item->motif==='fireworks' && $item->season==='newyear') {
                $item->setAttribute('celebration_year', (int)$today->year + ($today->month===12 ? 1 : 0));
            }
        });
        $celebration=Decoration::birthdayCollection($accessible,$birthdayMode);
        $custom->each(function($item)use($user,$ownedKeys,$premiumCollections){foreach($item->cosmeticAccess($user,$ownedKeys,$premiumCollections) as $key=>$value)$item->setAttribute($key,$value);});
        $visiblePresets=$presets->filter(fn($item)=>$item->available_now)->values();
        $validChoice=$choice&&$choice->visibleFor($user,$today,$birthdayMode,$ownedKeys)&&$choice->cosmeticAccess($user,$ownedKeys,$premiumCollections)['unlocked']?$choice:null;
        $candidate=$celebration ? null : $automatic;
        $eventKey=$candidate?->eventKey($today);
        $responses=$settings->decoration_event_responses ?? [];
        $invitation=null;
        if($eventKey && !in_array($eventKey,$responses,true)){
            $theme=$candidate->theme_id ? \App\Models\Theme::query()->selectable($user)->whereKey($candidate->theme_id)->first(['id','name','light_colors','dark_colors']) : null;
            $invitation=['key'=>$eventKey,'decoration'=>$candidate,'theme'=>$theme];
        }

        return [
            'presets' => $visiblePresets, 'custom' => $custom, 'premium' => $premium,
            'birthday_mode'=>$birthdayMode,'cosmetic_checkout_ready'=>app(\App\Services\StripeGateway::class)->ready(),
            'mode' => $settings->decoration_mode ?? 'auto',
            'motion' => $settings->decoration_motion ?? 'subtle',
            'sprout_style' => \App\Support\SproutStyle::effective($settings->sprout_style,$sproutCatalog),
            'sprout_catalog' => $sproutCatalog,
            'sprout_checkout_ready' => app(\App\Services\StripeGateway::class)->ready(),
            'sprout_checkout_test' => str_starts_with((string)config('services.stripe.secret'),'sk_test_'),
            'falling_style' => $settings->decoration_falling_style ?? 'burst',
            'workspace_edges' => $settings->decoration_edges ?? true,
            'cover_backdrop' => $settings->decoration_cover_backdrop ?? false,
            'card_transparency_allowed' => $canCustomizeCards,
            'card_opacity' => $canCustomizeCards ? max(50,min(100,(int)($settings->workspace_card_opacity??100))) : 100,
            'profile_enabled' => $settings->decoration_profile_enabled ?? true,
            'event_invitation' => $invitation,
            'real_motion' => $settings->decoration_real_motion ?? false,
            'animated_frame_allowed' => $canAnimate,
            'frame_animated' => $canAnimate && (bool) $settings->decoration_frame_animated,
            'selected_id' => $choice?->id,
            'active' => $celebration ?? (($settings->decoration_mode ?? 'auto') === 'off' ? null
                : (($settings->decoration_mode ?? 'auto') === 'manual' ? $validChoice : $automatic)),
        ];
    }

    public function preference(Request $request): array
    {
        $data = $request->validate([
            'mode' => 'sometimes|in:auto,manual,off',
            'motion' => 'sometimes|in:off,subtle,full',
            'sprout_style' => 'sometimes|array:hat,face,outfit,seasonal',
            'sprout_style.hat' => ['sometimes',\Illuminate\Validation\Rule::in(\App\Support\SproutStyle::OPTIONS['hat'])],
            'sprout_style.face' => ['sometimes',\Illuminate\Validation\Rule::in(\App\Support\SproutStyle::OPTIONS['face'])],
            'sprout_style.outfit' => ['sometimes',\Illuminate\Validation\Rule::in(\App\Support\SproutStyle::OPTIONS['outfit'])],
            'sprout_style.seasonal' => 'sometimes|boolean',
            'falling_style' => 'sometimes|in:burst,continuous',
            'workspace_edges' => 'sometimes|boolean',
            'cover_backdrop' => 'sometimes|boolean',
            'card_opacity' => 'sometimes|integer|between:50,100',
            'profile_enabled' => 'sometimes|boolean',
            'dismiss_event' => 'sometimes|string|max:100',
            'real_motion' => 'sometimes|boolean',
            'frame_animated' => 'sometimes|boolean',
            'selected_id' => 'sometimes|nullable|integer',
        ]);
        $user = $request->user();
        $settings = $user->settings()->firstOrCreate([]);
        if (array_key_exists('selected_id', $data) && $data['selected_id'] !== null) {
            $decoration = Decoration::findOrFail($data['selected_id']);
            abort_unless(($decoration->user_id === null && $decoration->visibleFor($user,\App\Support\ActivityDays::today($user), Decoration::birthdayToday($settings, \App\Support\ActivityDays::today($user))))
                || ($decoration->user_id === $user->id && (Decoration::canCustomize($user))), 403);
            abort_unless($decoration->cosmeticAccess($user)['unlocked'],403,'This decoration is not unlocked.');
            $settings->decoration_id = $decoration->id;
        } elseif (array_key_exists('selected_id', $data)) $settings->decoration_id = null;
        if (isset($data['mode'])) $settings->decoration_mode = $data['mode'];
        if (array_key_exists('selected_id',$data)||isset($data['mode'])) {
            if(!isset($decoration)||$decoration->season!=='birthday')$settings->birthday_mode=false;
        }
        if (isset($data['motion'])) $settings->decoration_motion = $data['motion'];
        if (isset($data['sprout_style'])) {
            $style=$data['sprout_style'];
            $catalog=\App\Support\SproutStyle::catalog($user);
            foreach(\App\Support\SproutStyle::OPTIONS as $slot=>$options) {
                if(array_key_exists($slot,$style)) abort_unless($catalog[$slot][$style[$slot]]['unlocked']??false,403,'This pet accessory is not unlocked.');
            }
            if(array_key_exists('seasonal',$style)) $style['seasonal']=(bool)$style['seasonal'];
            $settings->sprout_style=\App\Support\SproutStyle::normalize([...($settings->sprout_style??[]),...$style]);
        }
        if (isset($data['falling_style'])) $settings->decoration_falling_style = $data['falling_style'];
        if (array_key_exists('workspace_edges', $data)) $settings->decoration_edges = $data['workspace_edges'];
        if (array_key_exists('cover_backdrop', $data)) $settings->decoration_cover_backdrop = $data['cover_backdrop'];
        if(isset($data['card_opacity'])) {
            abort_if($data['card_opacity']<100 && !$user->hasPremiumSubscription() && $user->role!=='admin',403,'Card transparency requires Premium.');
            $settings->workspace_card_opacity=$data['card_opacity'];
        }
        if (array_key_exists('profile_enabled', $data)) $settings->decoration_profile_enabled = $data['profile_enabled'];
        if (isset($data['dismiss_event'])) {
            $day=\App\Support\ActivityDays::today($user);
            $accessible=Decoration::whereNull('user_id')->where('is_active',true)->get()->filter(fn($item)=>$item->cosmeticAccess($user)['unlocked']);
            $event=Decoration::automaticFor($accessible,$day,Decoration::birthdayToday($settings,$day));
            abort_unless($event?->eventKey($day)===$data['dismiss_event'],422,'The event has ended or changed.');
            $settings->decoration_event_responses=array_slice(array_values(array_unique([...($settings->decoration_event_responses??[]),$data['dismiss_event']])),-30);
        }
        if (array_key_exists('real_motion', $data)) $settings->decoration_real_motion = $data['real_motion'];
        if (array_key_exists('frame_animated', $data)) {
            abort_if($data['frame_animated'] && !Decoration::canAnimateFrame($user), 403, 'Animated profile frames require an eligible Premium plan.');
            $settings->decoration_frame_animated = $data['frame_animated'];
        }
        $settings->save();
        return $this->index($request);
    }

    public function store(Request $request): array
    {
        $user = $request->user();
        abort_unless(Decoration::canCustomize($user), 403, 'Custom decorations require Premium.');
        abort_if(Decoration::where('user_id', $user->id)->count() >= 12, 422, 'You can save up to 12 decorations.');
        $decoration = Decoration::create([...$request->validate($this->rules(false)), 'user_id' => $user->id]);
        return ['decoration' => $decoration];
    }

    public function update(Request $request, Decoration $decoration): array
    {
        $user = $request->user();
        abort_unless($decoration->user_id === $user->id, 403);
        abort_unless(Decoration::canCustomize($user), 403, 'Custom decorations require Premium.');
        $decoration->update($request->validate($this->rules(false)));
        return ['decoration' => $decoration];
    }

    public function destroy(Request $request, Decoration $decoration): array
    {
        abort_unless($decoration->user_id === $request->user()->id, 403);
        $decoration->delete();
        return ['deleted' => true];
    }

    public function adminIndex(): array
    {
        return ['decorations' => Decoration::whereNull('user_id')->orderByDesc('id')->get(), 'themes'=>\App\Models\Theme::whereNull('user_id')->where('is_active',true)->orderBy('name')->get(['id','name'])];
    }

    public function adminStore(Request $request): array
    {
        $data = $request->validate($this->rules(true));
        if (($data['season'] ?? null) !== 'custom') { $data['starts_on'] = null; $data['ends_on'] = null; }
        if (($data['access_tier']??'free')!=='individual') $data['price_minor']=null;
        return ['decoration' => Decoration::create([...$data, 'user_id' => null])];
    }

    public function adminUpdate(Request $request, Decoration $decoration): array
    {
        abort_unless($decoration->user_id === null, 404);
        $data = $request->validate($this->rules(true));
        if (($data['season'] ?? null) !== 'custom') { $data['starts_on'] = null; $data['ends_on'] = null; }
        if (($data['access_tier']??$decoration->access_tier)!=='individual') $data['price_minor']=null;
        $decoration->update($data);
        return ['decoration' => $decoration];
    }
}
