export type MenuItem = {
  readonly id: string
  readonly label: string
  readonly hint?: string
  readonly disabled?: boolean
  readonly danger?: boolean
  readonly separatorBefore?: boolean
  readonly onSelect?: () => void
  readonly children?: readonly MenuItem[]
}
