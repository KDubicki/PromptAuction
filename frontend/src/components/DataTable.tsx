import { useState, type ReactNode } from 'react'
import {
  Box,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TableSortLabel,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'

type Direction = 'asc' | 'desc'

export interface Column<T> {
  key: string
  header: string
  align?: 'left' | 'right'
  /** Renders as mono tabular figures — use for anything numeric. */
  figure?: boolean
  render: (row: T) => ReactNode
  /** Makes the header sortable by this value. */
  sortValue?: (row: T) => number | string
  /** Direction of the first click: high-first suits counts, low-first suits ranks. Defaults to `desc`. */
  sortFirst?: Direction
}

interface Props<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T, index: number) => string
  emptyMessage?: string
  /** Key of the row to mark as selected. */
  selectedKey?: string | null
}

/**
 * A table that becomes a stack of labelled cards below `sm`. Horizontal
 * scrolling hides data on a phone; stacking keeps every field readable.
 */
export function DataTable<T>({ columns, rows: given, rowKey, emptyMessage = 'No records yet.', selectedKey = null }: Props<T>) {
  const theme = useTheme()
  const stacked = useMediaQuery(theme.breakpoints.down('sm'))
  const [sort, setSort] = useState<{ key: string; dir: Direction } | null>(null)

  const sortValue = columns.find((c) => c.key === sort?.key)?.sortValue
  const rows =
    sort && sortValue
      ? [...given].sort((a, b) => {
          const x = sortValue(a)
          const y = sortValue(b)
          const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))
          return sort.dir === 'asc' ? order : -order
        })
      : given

  const toggleSort = (column: Column<T>) => {
    const first = column.sortFirst ?? 'desc'
    setSort((current) =>
      current?.key === column.key
        ? { key: column.key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
        : { key: column.key, dir: first },
    )
  }

  if (rows.length === 0) {
    return (
      <Typography sx={{ color: 'text.secondary', px: { xs: 2, sm: 2.5 }, py: 3 }}>
        {emptyMessage}
      </Typography>
    )
  }

  if (stacked) {
    return (
      <Stack component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {rows.map((row, index) => (
          <Stack
            key={rowKey(row, index)}
            component="li"
            spacing={1}
            aria-selected={selectedKey !== null ? rowKey(row, index) === selectedKey : undefined}
            sx={{
              px: 2,
              py: 1.75,
              bgcolor: selectedKey !== null && rowKey(row, index) === selectedKey ? 'action.selected' : undefined,
              borderBottom: index < rows.length - 1 ? 1 : 0,
              borderColor: 'divider',
            }}
          >
            {columns.map((column) => (
              <Stack
                key={column.key}
                direction="row"
                sx={{ gap: 2, alignItems: 'baseline', justifyContent: 'space-between' }}
              >
                <Typography variant="overline" sx={{ color: 'text.secondary', flexShrink: 0 }}>
                  {column.header}
                </Typography>
                <Box
                  data-figure={column.figure ? '' : undefined}
                  sx={{
                    textAlign: 'right',
                    minWidth: 0,
                    fontFamily: column.figure ? (t) => t.typography.caption.fontFamily : undefined,
                    fontSize: '0.875rem',
                  }}
                >
                  {column.render(row)}
                </Box>
              </Stack>
            ))}
          </Stack>
        ))}
      </Stack>
    )
  }

  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {columns.map((column) => {
              const active = sort?.key === column.key
              return (
                <TableCell
                  key={column.key}
                  align={column.align ?? 'left'}
                  aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                >
                  {column.sortValue ? (
                    <TableSortLabel
                      active={active}
                      direction={active ? sort.dir : (column.sortFirst ?? 'desc')}
                      onClick={() => toggleSort(column)}
                    >
                      {column.header}
                    </TableSortLabel>
                  ) : (
                    column.header
                  )}
                </TableCell>
              )
            })}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow
              key={rowKey(row, index)}
              hover
              selected={selectedKey !== null && rowKey(row, index) === selectedKey}
              aria-selected={selectedKey !== null ? rowKey(row, index) === selectedKey : undefined}
            >
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  align={column.align ?? 'left'}
                  data-figure={column.figure ? '' : undefined}
                  sx={{
                    fontFamily: column.figure ? (t) => t.typography.caption.fontFamily : undefined,
                    whiteSpace: column.figure ? 'nowrap' : undefined,
                  }}
                >
                  {column.render(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}
