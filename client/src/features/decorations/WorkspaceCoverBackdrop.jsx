import { ProfileCover } from './ProfileDecorationArt'
export default function WorkspaceCoverBackdrop({decoration,motion}) {
  if(!decoration)return null
  return <div className="workspace-cover-backdrop" aria-hidden="true"><ProfileCover decoration={decoration} motion={motion}/></div>
}