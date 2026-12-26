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
  return (
    <StandardModal open={!!finding}>
      {finding && (
        <FindingModalContents
          {...finding}
          selected_finding_site={selected_finding_site}
          onSave={onSave}
          onChange={onChange}
          onClose={onClose}
        />
      )}
    </StandardModal>
  )
}
