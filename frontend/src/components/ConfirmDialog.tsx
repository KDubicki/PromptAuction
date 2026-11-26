import type { ReactNode } from 'react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'

interface Props {
  open: boolean
  title: string
  children: ReactNode
  /** Names the action exactly, e.g. "Delete player", never "OK". */
  confirmLabel: string
  /** Red confirm button for actions that can't be undone. */
  destructive?: boolean
  onConfirm: () => void
  onClose: () => void
}

/**
 * Asks before an action that costs something: data that can't come back, or
 * model calls that can't be unspent. Cancel holds focus, so Enter is never a
 * slip into the irreversible choice.
 */
export function ConfirmDialog({ open, title, children, confirmLabel, destructive = false, onConfirm, onClose }: Props) {
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="confirm-title">
      <DialogTitle id="confirm-title">{title}</DialogTitle>
      <DialogContent>
        <Typography component="div" sx={{ color: 'text.secondary', '& p': { m: 0 }, '& p + p': { mt: 1.5 } }}>
          {children}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={onClose} autoFocus>
          Cancel
        </Button>
        <Button
          variant="contained"
          color={destructive ? 'error' : 'primary'}
          onClick={() => {
            onConfirm()
            onClose()
          }}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
