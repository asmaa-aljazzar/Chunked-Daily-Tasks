<?php
namespace App\Support;

use App\Models\User;
use App\Services\PlanEntitlements;
use Illuminate\Support\Facades\DB;

final class SproutStyle
{
    public const OPTIONS = [
        'hat' => ['none', 'party', 'beret', 'explorer', 'crown', 'beanie', 'flower_crown'],
        'face' => ['none', 'round_glasses', 'sunglasses', 'star_glasses'],
        'outfit' => ['none', 'scarf', 'bowtie', 'sweater', 'autumn_scarf'],
    ];

    // Individual items are original accessories and may be owned without a subscription.
    // Checkout is intentionally not implemented yet. Only server-verified ownership
    // records can unlock them; the preference API cannot create ownership.
    private const PREMIUM = ['hat:beret','hat:crown','face:round_glasses','outfit:sweater'];
    private const INDIVIDUAL = ['hat:explorer'=>['JOD'=>1250,'USD'=>175],'face:star_glasses'=>['JOD'=>750,'USD'=>105],'outfit:bowtie'=>['JOD'=>1000,'USD'=>140]];

    public static function individualItem(string $key): ?array
    {
        $prices=self::INDIVIDUAL[$key]??null;
        if ($prices===null) return null;
        $currency=strtoupper((string)config('services.stripe.sprout_currency','USD'));
        if (!isset($prices[$currency])) $currency='USD';
        $price=$prices[$currency];
        $names=['hat:explorer'=>'Explorer hat','face:star_glasses'=>'Star glasses','outfit:bowtie'=>'Bow tie'];
        return ['name'=>$names[$key],'price_minor'=>$price,'stripe_amount'=>$currency==='JOD'?intdiv($price,10):$price,'currency'=>$currency,'jod_reference_minor'=>$currency==='USD'?$prices['JOD']:null];
    }

    public static function catalog(User $user): array
    {
        $premium=$user->role==='admin' || app(PlanEntitlements::class)->forUser($user)['decorations']['sprout_accessories'];
        $owned=DB::table('cosmetic_owned_items')->where('user_id',$user->id)->pluck('item_key')->all();
        $result=[];
        foreach(self::OPTIONS as $slot=>$options) {
            foreach($options as $item) {
                $key=$slot.':'.$item;
                $tier=in_array($key,self::PREMIUM,true)?'premium':(array_key_exists($key,self::INDIVIDUAL)?'individual':'free');
                $isOwned=$tier==='individual' && in_array($key,$owned,true);
                $itemPrice=self::individualItem($key);
                $result[$slot][$item]=['tier'=>$tier,'owned'=>$isOwned,'unlocked'=>$tier==='free'||($tier==='premium'&&$premium)||$isOwned,'price_minor'=>$itemPrice['price_minor']??null,'currency'=>$itemPrice['currency']??null,'jod_reference_minor'=>$itemPrice['jod_reference_minor']??null];
            }
        }
        return $result;
    }

    public static function effective(?array $style,array $catalog): array
    {
        $result=self::normalize($style);
        foreach(self::OPTIONS as $slot=>$options) {
            if(!($catalog[$slot][$result[$slot]]['unlocked']??false)) $result[$slot]='none';
        }
        return $result;
    }

    public static function normalize(?array $style): array
    {
        $style = $style ?? [];
        $result = [];
        foreach (self::OPTIONS as $slot => $options) {
            $result[$slot] = in_array($style[$slot] ?? null, $options, true) ? $style[$slot] : 'none';
        }
        $result['seasonal'] = is_bool($style['seasonal'] ?? null) ? $style['seasonal'] : true;
        return $result;
    }
}
