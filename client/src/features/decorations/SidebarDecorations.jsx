import WorkspaceEdges from './WorkspaceEdges'
import {ProfileCover} from './ProfileDecorationArt'
export default function SidebarDecorations({decoration,state,motion,horizontal=false}){
  if(!decoration||!state||(!state.workspace_edges&&!state.cover_backdrop&&!state.real_motion))return null
  return <div className="sidebar-decoration-layer" data-horizontal={horizontal} aria-hidden="true">
    {(state.cover_backdrop||state.real_motion&&['fire','water'].includes(decoration.motif))&&<ProfileCover decoration={decoration} motion={['fire','water'].includes(decoration.motif)?'off':motion} className="sidebar-decoration-cover"/>}
    {state.workspace_edges&&!['fire','water'].includes(decoration.motif)&&<WorkspaceEdges decoration={decoration} motion={motion} fallingStyle={state.falling_style} quiet includeFireworks={false}/>}
  </div>
}