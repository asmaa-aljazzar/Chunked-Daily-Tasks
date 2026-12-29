import WorkspaceEdges from './WorkspaceEdges'
import MotionScene from './MotionScene'
import {ProfileCover} from './ProfileDecorationArt'
export default function RoomDecorations({context,watch=false,backdropActive=false}){
  const {active:decoration,state,motion}=context||{}
  if(!decoration||!state||(!state.workspace_edges&&!state.real_motion&&!state.cover_backdrop))return null
  return <div className="room-decoration-overlay" data-watch={Boolean(watch)} aria-hidden="true">
    {state.cover_backdrop&&!backdropActive&&!watch&&<ProfileCover decoration={decoration} motion={motion} className="room-decoration-cover"/>}
    {state.workspace_edges&&!['fire','water'].includes(decoration.motif)&&<WorkspaceEdges decoration={decoration} motion={motion} fallingStyle={state.falling_style} quiet includeFireworks={!state.real_motion||watch}/>}
    {state.real_motion&&!watch&&<MotionScene motif={decoration.motif} decoration={decoration} motion={motion} fallingStyle={state.falling_style} quiet/>}
  </div>
}