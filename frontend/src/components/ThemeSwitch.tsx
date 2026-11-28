import { useId } from 'react'
import { Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined'
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined'
import SettingsBrightnessOutlinedIcon from '@mui/icons-material/SettingsBrightnessOutlined'

import type { ThemePreference } from '../theme/useColorMode'

const OPTIONS = [
  { value: 'light', label: 'Light', Icon: LightModeOutlinedIcon },
  { value: 'system', label: 'System', Icon: SettingsBrightnessOutlinedIcon },
  { value: 'dark', label: 'Dark', Icon: DarkModeOutlinedIcon },
] as const

interface Props {
  preference: ThemePreference
  onChange: (preference: ThemePreference) => void
}

/** Light, dark, or follow the OS: one control, all three choices in view. */
export function ThemeSwitch({ preference, onChange }: Props) {
  const labelId = useId()
  return (
    <Stack spacing={1}>
      <Typography id={labelId} variant="overline" sx={{ color: 'text.secondary' }}>
        Theme
      </Typography>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size="small"
        value={preference}
        onChange={(_, next: ThemePreference | null) => next && onChange(next)}
        aria-labelledby={labelId}
        sx={{
          '& .MuiToggleButton-root': {
            flexDirection: 'column',
            gap: 0.25,
            py: 0.75,
            textTransform: 'none',
            fontSize: '0.75rem',
            color: 'text.secondary',
            '&.Mui-selected': { color: 'text.primary', fontWeight: 800 },
          },
        }}
      >
        {OPTIONS.map(({ value, label, Icon }) => (
          <ToggleButton key={value} value={value}>
            <Icon sx={{ fontSize: 18 }} />
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
    </Stack>
  )
}
