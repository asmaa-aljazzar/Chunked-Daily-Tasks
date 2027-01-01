import { CollectionFloatingMarks } from './WorkspaceEdges'
import { DecorationAmbient } from './DecorationProvider'
import './modalDecorationAccent.css'
import './decoratedAction.css'
export default function ModalDecorationAccent({ decoration, motion }) {
  return <span className="modal-decoration-accent" aria-hidden="true" data-motion={motion}>
    <DecorationAmbient decoration={decoration} motion={motion} preview/>
    <CollectionFloatingMarks decoration={decoration} motion={motion}/>
  </span>
}
