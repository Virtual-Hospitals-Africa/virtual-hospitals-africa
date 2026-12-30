import { FindingModalContents } from './ModalContents.tsx'
import { EnteredFinding, FindingModalMetadata, FindingSiteSnomedConcept } from '../../types.ts'
import { RemoveFindingSymbol } from './RemoveFindingSymbol.tsx'
import { StandardModal } from '../StandardModal.tsx'

type FindingModalProps = {
  finding: null | {
    metadata: FindingModalMetadata
    entered: EnteredFinding
    just_checked: boolean
  }
  selected_finding_site?: FindingSiteSnomedConcept
  onSave(finding: EnteredFinding | typeof RemoveFindingSymbol): void
  onChange?(finding: EnteredFinding): void
  onClose: () => void
}

export function FindingModal(
  { finding, selected_finding_site, onSave, onChange, onClose }: FindingModalProps,
) {
  function discard() {
    onSave(RemoveFindingSymbol)
    onClose()
  }

  return (
    // One only just checked is unchecked again
    <StandardModal open={!!finding} onClose={finding?.just_checked ? discard : onClose}>
      {finding && (
        <FindingModalContents
          {...finding}
          selected_finding_site={selected_finding_site}
          onSave={onSave}
          onChange={onChange}
          onDiscard={discard}
        />
      )}
    </StandardModal>
  )
}
