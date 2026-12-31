import { useState } from 'react'
import UnsavedChangesDialog from '../components/common/UnsavedChangesDialog'

export default function useUnsavedGuard({ dirty, onSave, onDiscard }) {
  const [asking, setAsking] = useState(false)

  function requestClose() {
    if (dirty) setAsking(true)
    else onDiscard()
  }

  const dialog = asking ? (
    <UnsavedChangesDialog
      onKeep={() => setAsking(false)}
      onDiscard={() => { setAsking(false); onDiscard() }}
      onSave={async () => { setAsking(false); await onSave() }}
    />
  ) : null

  return { requestClose, dialog, overlayHandlers: {} }
}
