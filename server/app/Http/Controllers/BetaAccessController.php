<?php

namespace App\Http\Controllers;

use App\Models\BetaAccessRequest;
use App\Models\User;
use App\Support\BetaAdmission;
use App\Support\FocusRoomInvite;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class BetaAccessController extends Controller
{
    public function settings(): array { return ['invite_only'=>BetaAdmission::required()]; }

    public function requestAccess(Request $request)
    {
        abort_unless(BetaAdmission::required(),404);
        $data=$request->validate(['name'=>'required|string|max:120','email'=>'required|string|email|max:255','note'=>'nullable|string|max:500','sample_data'=>'accepted','room_invite'=>FocusRoomInvite::rules()]);
        $email=strtolower(trim($data['email']));
        // Do not reveal existing accounts, previous requests, or approval state.
        if (!User::query()->where('email',$email)->exists()) {
            BetaAccessRequest::query()->firstOrCreate(['email'=>$email],['name'=>trim($data['name']),'note'=>$data['note']??null,'status'=>'pending','focus_room_invite'=>FocusRoomInvite::token($data['room_invite']??null)]);
        }
        return response()->json(['message'=>'Your request has been received. If approved, the owner will share an invitation.'],202);
    }

    public function index(Request $request)
    {
        $data=$request->validate(['status'=>['nullable',Rule::in(['pending','approved','declined','used'])],'search'=>'nullable|string|max:100']);
        $query=BetaAccessRequest::query();
        if (!empty($data['status'])) $query->where('status',$data['status']);
        if (!empty($data['search'])) {
            $search=$data['search'];
            $query->where(fn($q)=>$q->where('name','like','%'.$search.'%')->orWhere('email','like','%'.$search.'%'));
        }
        return response()->json(['enabled'=>BetaAdmission::required(),'requests'=>$query->latest('id')->paginate(20)])->header('Cache-Control','private, no-store');
    }

    public function approve(Request $request, int $id)
    {
        abort_unless(BetaAdmission::required(),422,'Enable private beta before issuing invitations.');
        $input=$request->validate(['max_uses'=>'sometimes|integer|min:1|max:5']);
        return DB::transaction(function () use ($request,$id,$input) {
            $row=BetaAccessRequest::query()->lockForUpdate()->findOrFail($id);
            $maxUses=$input['max_uses']??$row->max_uses;
            abort_if($maxUses<=$row->used_count,409,'All permitted tester accounts have been created.');
            abort_if($row->used_count===0 && User::where('email',$row->email)->exists(),409,'An account with this email already exists.');
            $token=bin2hex(random_bytes(32));
            $row->update(['status'=>'approved','max_uses'=>$maxUses,'invite_hash'=>hash('sha256',$token),'invite_expires_at'=>now()->addDays(7),'reviewed_by'=>$request->user()->id,'reviewed_at'=>now()]);
            $url=rtrim(config('app.frontend_url'),'/').'/register#beta='.$token;
            if ($room=FocusRoomInvite::token($row->focus_room_invite)) $url.='&room='.$room;
            return response()->json(['request'=>$row,'invite_url'=>$url])->header('Cache-Control','no-store');
        });
    }

    public function decline(Request $request, int $id)
    {
        return DB::transaction(function () use ($request,$id) {
            $row=BetaAccessRequest::query()->lockForUpdate()->findOrFail($id);
            abort_if($row->status==='used',409,'This invitation has already been used.');
            $row->update(['status'=>'declined','invite_hash'=>null,'invite_expires_at'=>null,'reviewed_by'=>$request->user()->id,'reviewed_at'=>now()]);
            return ['request'=>$row];
        });
    }
}
